import net from 'net';
import tls from 'tls';
import crypto from 'crypto';

export const config = {
  maxDuration: 60,
};

// ─── SmtpSocket ──────────────────────────────────────────────────────────────
class SmtpSocket {
  constructor() {
    this.socket = null;
    this.buffer = '';
    this.pendingResolve = null;
    this.pendingTimer = null;
  }

  _onData(data) {
    this.buffer += data.toString();
    this._checkBuffer();
  }

  _checkBuffer() {
    if (!this.pendingResolve) return;
    const parsed = this._parseResponse();
    if (parsed) {
      const resolve = this.pendingResolve;
      clearTimeout(this.pendingTimer);
      this.pendingResolve = null;
      this.pendingTimer = null;
      resolve(parsed);
    }
  }

  _parseResponse() {
    const lines = this.buffer.split('\r\n');
    let code = 0;
    let raw = '';
    let endIndex = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line && i === 0) continue;
      const match = line.match(/^(\d{3})([ \-])(.*)/);
      if (match) {
        code = parseInt(match[1]);
        raw += line + '\r\n';
        if (match[2] === ' ') {
          endIndex = i;
          break;
        }
      } else if (line.length > 0) {
        raw += line + '\r\n';
      }
    }

    if (endIndex === -1) return null;
    this.buffer = lines.slice(endIndex + 1).join('\r\n');
    return { code, raw };
  }

  async connect(host, port, useTLS, timeout = 8000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Connection timed out')), timeout);

      const afterConnect = () => {
        clearTimeout(timer);
        this.socket.on('data', (d) => this._onData(d));
        this.socket.on('error', (err) => {
          if (this.pendingResolve) {
            clearTimeout(this.pendingTimer);
            const r = this.pendingResolve;
            this.pendingResolve = null;
            r({ code: 0, raw: `Socket error: ${err.message}` });
          }
        });
        resolve();
      };

      if (useTLS) {
        this.socket = tls.connect(
          { host, port, rejectUnauthorized: false, servername: host },
          afterConnect
        );
      } else {
        this.socket = net.connect({ host, port }, afterConnect);
      }

      this.socket.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  read(timeout = 6000) {
    return new Promise((resolve) => {
      const existing = this._parseResponse();
      if (existing) return resolve(existing);

      this.pendingTimer = setTimeout(() => {
        this.pendingResolve = null;
        resolve({ code: 0, raw: 'Read timeout' });
      }, timeout);

      this.pendingResolve = resolve;
    });
  }

  write(data) {
    return new Promise((resolve, reject) => {
      if (!this.socket || this.socket.destroyed) return reject(new Error('Socket not connected'));
      this.socket.write(data, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  async upgradeToTLS(host) {
    return new Promise((resolve, reject) => {
      const oldSocket = this.socket;
      const tlsSocket = tls.connect(
        { socket: oldSocket, rejectUnauthorized: false, servername: host },
        () => {
          this.socket = tlsSocket;
          this.socket.on('data', (d) => this._onData(d));
          resolve();
        }
      );
      tlsSocket.on('error', reject);
    });
  }

  close() {
    if (this.socket) {
      try { this.socket.write('QUIT\r\n'); } catch (_) {}
      setTimeout(() => {
        try { this.socket.destroy(); } catch (_) {}
      }, 300);
    }
  }
}

// ─── trySMTPConnection ────────────────────────────────────────────────────────
async function trySMTPConnection(host, port, username, password, protocol, authMethod, testEmail, timeout = 8000) {
  const client = new SmtpSocket();
  const logs = [];
  const log = (msg) => logs.push(msg);

  try {
    const cleanHost = host.replace(/^https?:\/\//, '').trim();

    log(`Connecting to ${cleanHost}:${port} (${protocol.toUpperCase()}, ${authMethod})…`);
    await client.connect(cleanHost, port, protocol === 'ssl', timeout);

    let resp = await client.read();
    log(`Banner: ${resp.raw.trim()}`);
    if (resp.code < 200 || resp.code >= 300) {
      client.close();
      return { success: false, message: `Bad banner: ${resp.raw.trim()}`, logs };
    }

    await client.write('EHLO smtp-tester.vercel.app\r\n');
    resp = await client.read();
    log(`EHLO: ${resp.code}`);
    if (resp.code < 200 || resp.code >= 300) {
      client.close();
      return { success: false, message: `EHLO failed: ${resp.raw.trim()}`, logs };
    }

    const ehloRaw = resp.raw;

    // STARTTLS
    if (protocol === 'tcp' && ehloRaw.includes('STARTTLS')) {
      log('STARTTLS available, upgrading…');
      await client.write('STARTTLS\r\n');
      resp = await client.read();
      if (resp.code >= 200 && resp.code < 300) {
        await client.upgradeToTLS(cleanHost);
        await client.write('EHLO smtp-tester.vercel.app\r\n');
        resp = await client.read();
        log(`EHLO (post-TLS): ${resp.code}`);
        if (resp.code < 200 || resp.code >= 300) {
          client.close();
          return { success: false, message: `EHLO after STARTTLS failed: ${resp.raw.trim()}`, logs };
        }
      } else {
        log(`STARTTLS rejected (${resp.code}), continuing plain.`);
      }
    }

    // AUTH
    log(`Authenticating with ${authMethod}…`);
    switch (authMethod) {
      case 'PLAIN': {
        const str = Buffer.from(`\0${username}\0${password}`).toString('base64');
        await client.write(`AUTH PLAIN ${str}\r\n`);
        break;
      }
      case 'LOGIN': {
        await client.write('AUTH LOGIN\r\n');
        resp = await client.read();
        if (resp.code >= 300 && resp.code < 400) {
          await client.write(`${Buffer.from(username).toString('base64')}\r\n`);
          resp = await client.read();
          if (resp.code >= 300 && resp.code < 400) {
            await client.write(`${Buffer.from(password).toString('base64')}\r\n`);
          } else {
            client.close();
            return { success: false, message: `AUTH LOGIN username step failed: ${resp.raw.trim()}`, logs };
          }
        } else {
          client.close();
          return { success: false, message: `AUTH LOGIN init failed: ${resp.raw.trim()}`, logs };
        }
        break;
      }
      case 'CRAM-MD5': {
        await client.write('AUTH CRAM-MD5\r\n');
        resp = await client.read();
        if (resp.code >= 300 && resp.code < 400) {
          const firstLine = resp.raw.trim().split('\n')[0];
          const challenge = Buffer.from(firstLine.slice(4).trim(), 'base64').toString();
          const hmac = crypto.createHmac('md5', password).update(challenge).digest('hex');
          const cramStr = Buffer.from(`${username} ${hmac}`).toString('base64');
          await client.write(`${cramStr}\r\n`);
        } else {
          client.close();
          return { success: false, message: `AUTH CRAM-MD5 init failed: ${resp.raw.trim()}`, logs };
        }
        break;
      }
      default:
        client.close();
        return { success: false, message: `Unknown auth method: ${authMethod}`, logs };
    }

    const authResp = await client.read();
    log(`AUTH response: ${authResp.code} ${authResp.raw.trim()}`);
    if (authResp.code !== 235 && !(authResp.code >= 200 && authResp.code < 300) && authResp.code !== 503) {
      client.close();
      return { success: false, message: `Auth failed (${authMethod}): ${authResp.raw.trim()}`, logs };
    }

    let message = `Auth OK with ${authMethod}`;

    // MAIL FROM
    await client.write(`MAIL FROM:<${username}>\r\n`);
    const mailResp = await client.read();
    log(`MAIL FROM: ${mailResp.code}`);
    if (mailResp.code < 200 || mailResp.code >= 300) {
      client.close();
      return { success: false, message: `${message} — MAIL FROM failed: ${mailResp.raw.trim()}`, logs };
    }

    // RCPT TO
    await client.write(`RCPT TO:<${testEmail}>\r\n`);
    const rcptResp = await client.read();
    log(`RCPT TO: ${rcptResp.code}`);
    if (rcptResp.code < 200 || rcptResp.code >= 300) {
      client.close();
      return { success: false, message: `${message} — RCPT TO failed: ${rcptResp.raw.trim()}`, logs };
    }

    // DATA
    await client.write('DATA\r\n');
    const dataResp = await client.read();
    log(`DATA: ${dataResp.code}`);
    if (dataResp.code < 300 || dataResp.code >= 400) {
      client.close();
      return { success: false, message: `${message} — DATA failed: ${dataResp.raw.trim()}`, logs };
    }

    const now = new Date().toUTCString();
    const msgId = `<smtp-test-${Date.now()}@${cleanHost.replace(/[^a-z0-9.-]/gi, '')}>`;
    const body = [
      `Date: ${now}`,
      `From: <${username}>`,
      `To: <${testEmail}>`,
      `Message-ID: ${msgId}`,
      `Subject: SMTP Test`,
      `MIME-Version: 1.0`,
      `Content-Type: text/plain; charset=UTF-8`,
      ``,
      `This is a test email from SMTP Tester (Vercel).`,
      `.`,
      ``,
    ].join('\r\n');

    await client.write(body);
    const finalResp = await client.read();
    log(`Send result: ${finalResp.code}`);

    if (finalResp.code >= 200 && finalResp.code < 300) {
      message += ` — Email sent successfully!`;
      client.close();
      return { success: true, message, logs };
    } else {
      client.close();
      return { success: false, message: `${message} — Send failed: ${finalResp.raw.trim()}`, logs };
    }
  } catch (err) {
    client.close();
    return { success: false, message: `Error: ${err.message}`, logs };
  }
}

// ─── buildAttempts ────────────────────────────────────────────────────────────
function buildAttempts(forcedPort) {
  if (forcedPort) {
    const port = parseInt(forcedPort);
    const encs = port === 465
      ? [['ssl', 'ssl'], ['tcp', 'tls'], ['tcp', 'none']]
      : [['tcp', 'tls'], ['tcp', 'none'], ['ssl', 'ssl']];
    const auths = ['LOGIN', 'PLAIN', 'CRAM-MD5'];
    const attempts = [];
    for (const [proto, enc] of encs)
      for (const auth of auths)
        attempts.push({ port, protocol: proto, encryption: enc, authMethod: auth });
    return attempts;
  }

  return [
    { port: 587,  protocol: 'tcp', encryption: 'tls',  authMethod: 'LOGIN'   },
    { port: 587,  protocol: 'tcp', encryption: 'tls',  authMethod: 'PLAIN'   },
    { port: 465,  protocol: 'ssl', encryption: 'ssl',  authMethod: 'LOGIN'   },
    { port: 465,  protocol: 'ssl', encryption: 'ssl',  authMethod: 'PLAIN'   },
    { port: 2525, protocol: 'tcp', encryption: 'tls',  authMethod: 'LOGIN'   },
    { port: 2525, protocol: 'tcp', encryption: 'tls',  authMethod: 'PLAIN'   },
    { port: 587,  protocol: 'tcp', encryption: 'none', authMethod: 'LOGIN'   },
    { port: 25,   protocol: 'tcp', encryption: 'none', authMethod: 'LOGIN'   },
    { port: 25,   protocol: 'tcp', encryption: 'none', authMethod: 'PLAIN'   },
  ];
}

// ─── handler ──────────────────────────────────────────────────────────────────
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { host, username, password, test_email, forced_port } = req.body || {};

  if (!host || !username || !password || !test_email) {
    return res.status(400).json({ error: 'Të gjitha fushat janë të detyrueshme!' });
  }

  const attempts = buildAttempts(forced_port);
  const startedAt = Date.now();
  const MAX_MS = 55_000;
  let attemptsTested = 0;
  let allLogs = [];
  let lastMessage = '';

  for (const attempt of attempts) {
    if (Date.now() - startedAt >= MAX_MS) {
      return res.json({
        success: false,
        timed_out: true,
        attempts_tested: attemptsTested,
        message: 'Kufiri i kohës u arrit. Provo duke specifikuar port-in (p.sh. 587 ose 465).',
        logs: allLogs,
      });
    }

    attemptsTested++;
    const result = await trySMTPConnection(
      host, attempt.port, username, password,
      attempt.protocol, attempt.authMethod, test_email, 8000
    );

    allLogs = allLogs.concat(result.logs || []);
    if (!result.message?.includes('timed out')) lastMessage = result.message;

    if (result.success) {
      return res.json({
        success: true,
        port: attempt.port,
        encryption: attempt.encryption,
        auth_method: attempt.authMethod,
        attempts_tested: attemptsTested,
        message: result.message,
        logs: allLogs,
      });
    }
  }

  return res.json({
    success: false,
    attempts_tested: attemptsTested,
    message: lastMessage || 'Asnjë kombinim SMTP nuk funksionoi.',
    logs: allLogs,
  });
}
