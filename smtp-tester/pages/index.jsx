import { useState } from 'react';
import Head from 'next/head';

export default function Home() {
  const [form, setForm] = useState({
    host: '',
    username: '',
    password: '',
    test_email: '',
    forced_port: '',
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [showLogs, setShowLogs] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    setError(null);
    setShowLogs(false);

    try {
      const res = await fetch('/api/smtp-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        setResult(data);
      } else {
        setError(data.error || 'Ndodhi një gabim i papritur.');
      }
    } catch (err) {
      setError(`Kërkesa dështoi: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>SMTP Tester</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content="Test SMTP credentials online — check connectivity, auth and email delivery." />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </Head>

      <style jsx global>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', sans-serif;
          background: #0f1117;
          color: #e2e8f0;
          min-height: 100vh;
        }
        input, button { font-family: 'Inter', sans-serif; }
      `}</style>

      {/* ── Navbar ── */}
      <nav style={{
        background: '#161b27',
        borderBottom: '1px solid #2d3748',
        padding: '0 24px',
        height: '60px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
          <rect x="2" y="4" width="20" height="16" rx="3" stroke="#6366f1" strokeWidth="2"/>
          <path d="M2 8l10 6 10-6" stroke="#6366f1" strokeWidth="2" strokeLinejoin="round"/>
        </svg>
        <span style={{ fontWeight: 700, fontSize: '18px', color: '#fff', letterSpacing: '-0.3px' }}>
          SMTP<span style={{ color: '#6366f1' }}>Tester</span>
        </span>
        <span style={{
          marginLeft: '8px',
          background: '#1e293b',
          border: '1px solid #334155',
          color: '#94a3b8',
          fontSize: '11px',
          padding: '2px 8px',
          borderRadius: '99px',
          fontWeight: 500,
        }}>
          Vercel Ready
        </span>
      </nav>

      {/* ── Main ── */}
      <main style={{ maxWidth: '760px', margin: '0 auto', padding: '40px 20px 80px' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: '40px' }}>
          <h1 style={{ fontSize: '36px', fontWeight: 700, lineHeight: 1.2, color: '#fff' }}>
            Test SMTP Credentials
          </h1>
          <p style={{ color: '#94a3b8', marginTop: '12px', fontSize: '16px' }}>
            Verifiko lidhjen SMTP, autentikimin dhe dërgimin e email-it në sekonda.
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: '#161b27',
          border: '1px solid #2d3748',
          borderRadius: '16px',
          overflow: 'hidden',
        }}>
          {/* Card header */}
          <div style={{
            padding: '20px 28px',
            borderBottom: '1px solid #2d3748',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}>
            <div style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: loading ? '#f59e0b' : (result?.success ? '#22c55e' : (result ? '#ef4444' : '#6366f1')),
              boxShadow: `0 0 8px ${loading ? '#f59e0b' : (result?.success ? '#22c55e' : (result ? '#ef4444' : '#6366f1'))}`,
              transition: 'background 0.3s, box-shadow 0.3s',
            }} />
            <span style={{ fontWeight: 600, color: '#e2e8f0' }}>Konfigurim SMTP</span>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ padding: '28px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}>
              {/* SMTP Host */}
              <div style={{ gridColumn: '1 / -1' }}>
                <Label>SMTP Host</Label>
                <Input
                  name="host"
                  placeholder="smtp.gmail.com"
                  value={form.host}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Username */}
              <div>
                <Label>Username / Email</Label>
                <Input
                  name="username"
                  placeholder="user@example.com"
                  value={form.username}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Password */}
              <div>
                <Label>Password</Label>
                <Input
                  name="password"
                  type="password"
                  placeholder="••••••••••"
                  value={form.password}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Test email */}
              <div>
                <Label>Dërgo email testues te</Label>
                <Input
                  name="test_email"
                  type="email"
                  placeholder="recipient@example.com"
                  value={form.test_email}
                  onChange={handleChange}
                  required
                />
              </div>

              {/* Forced port */}
              <div>
                <Label>
                  Port{' '}
                  <span style={{ color: '#64748b', fontWeight: 400 }}>(opsional — lëre bosh për auto)</span>
                </Label>
                <Input
                  name="forced_port"
                  type="number"
                  placeholder="587"
                  value={form.forced_port}
                  onChange={handleChange}
                />
              </div>
            </div>

            {/* Note */}
            <div style={{
              marginTop: '18px',
              background: '#1e2535',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '10px 14px',
              display: 'flex',
              gap: '8px',
              alignItems: 'flex-start',
            }}>
              <span style={{ fontSize: '14px', color: '#f59e0b', marginTop: '1px' }}>⚠</span>
              <span style={{ fontSize: '13px', color: '#94a3b8', lineHeight: 1.5 }}>
                Vercel mund të bllokojë <strong style={{ color: '#cbd5e1' }}>port 25</strong>.
                Provoni <strong style={{ color: '#cbd5e1' }}>587</strong> ose{' '}
                <strong style={{ color: '#cbd5e1' }}>465</strong> për rezultate më të mira.
              </span>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: '22px',
                width: '100%',
                padding: '13px',
                background: loading ? '#4338ca' : '#6366f1',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                fontSize: '15px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                transition: 'background 0.2s',
              }}
            >
              {loading ? (
                <>
                  <Spinner />
                  Duke testuar SMTP…
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M5 12h14M14 6l6 6-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Testo SMTP
                </>
              )}
            </button>
          </form>
        </div>

        {/* ── Error ── */}
        {error && (
          <div style={{
            marginTop: '20px',
            background: '#1c1215',
            border: '1px solid #7f1d1d',
            borderRadius: '12px',
            padding: '16px 20px',
            color: '#fca5a5',
            fontSize: '14px',
          }}>
            <strong>Gabim:</strong> {error}
          </div>
        )}

        {/* ── Result ── */}
        {result && (
          <div style={{
            marginTop: '24px',
            background: '#161b27',
            border: `1px solid ${result.success ? '#14532d' : '#7f1d1d'}`,
            borderRadius: '16px',
            overflow: 'hidden',
          }}>
            {/* Result header */}
            <div style={{
              background: result.success ? '#052e16' : '#1c0a0a',
              borderBottom: `1px solid ${result.success ? '#14532d' : '#7f1d1d'}`,
              padding: '16px 24px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}>
              <span style={{ fontSize: '24px' }}>{result.success ? '✅' : '❌'}</span>
              <span style={{
                fontWeight: 700,
                fontSize: '17px',
                color: result.success ? '#4ade80' : '#f87171',
              }}>
                {result.success ? 'SMTP Valid — Email u dërgua!' : 'SMTP i pavlefshëm'}
              </span>
            </div>

            {/* Result body */}
            <div style={{ padding: '20px 24px' }}>
              {result.success && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '12px',
                  marginBottom: '16px',
                }}>
                  <StatCard label="Port" value={result.port} />
                  <StatCard label="Enkriptim" value={result.encryption?.toUpperCase()} />
                  <StatCard label="Auth" value={result.auth_method} />
                </div>
              )}

              <div style={{
                background: '#0f1117',
                borderRadius: '8px',
                padding: '12px 16px',
                fontSize: '13px',
                color: result.success ? '#86efac' : '#fca5a5',
                fontFamily: "'JetBrains Mono', monospace",
                lineHeight: 1.6,
              }}>
                {result.message}
              </div>

              {!result.success && result.attempts_tested && (
                <p style={{ marginTop: '10px', fontSize: '13px', color: '#64748b' }}>
                  Tentime të testuar:{' '}
                  <strong style={{ color: '#94a3b8' }}>{result.attempts_tested}</strong>
                </p>
              )}

              {/* Logs toggle */}
              {result.logs && result.logs.length > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <button
                    onClick={() => setShowLogs((v) => !v)}
                    style={{
                      background: 'none',
                      border: '1px solid #334155',
                      color: '#94a3b8',
                      borderRadius: '6px',
                      padding: '6px 14px',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <svg
                      width="12" height="12" viewBox="0 0 24 24" fill="none"
                      style={{ transform: showLogs ? 'rotate(90deg)' : 'rotate(0)', transition: 'transform 0.2s' }}
                    >
                      <path d="M9 6l6 6-6 6" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                    {showLogs ? 'Fshih' : 'Shiko'} log-et e detajuara ({result.logs.length})
                  </button>

                  {showLogs && (
                    <div style={{
                      marginTop: '10px',
                      background: '#0f1117',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      padding: '14px',
                      maxHeight: '260px',
                      overflowY: 'auto',
                    }}>
                      {result.logs.map((line, i) => (
                        <div key={i} style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: '12px',
                          color: '#64748b',
                          lineHeight: 1.7,
                        }}>
                          <span style={{ color: '#334155', userSelect: 'none' }}>{String(i + 1).padStart(2, '0')} </span>
                          <span style={{ color: '#94a3b8' }}>{line}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── How it works ── */}
        <div style={{ marginTop: '48px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, color: '#e2e8f0', marginBottom: '16px' }}>
            Si funksionon?
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
            {[
              { icon: '🔌', title: 'Lidhja', desc: 'Testohen portat 587, 465, 2525, 25 me STARTTLS dhe SSL.' },
              { icon: '🔑', title: 'Autentikimi', desc: 'Provohen metodat LOGIN, PLAIN dhe CRAM-MD5 automatikisht.' },
              { icon: '📨', title: 'Dërgimi', desc: 'Dërgohet email testues i vërtetë për të konfirmuar funksionimin e plotë.' },
            ].map((item) => (
              <div key={item.title} style={{
                background: '#161b27',
                border: '1px solid #2d3748',
                borderRadius: '12px',
                padding: '18px',
              }}>
                <div style={{ fontSize: '24px', marginBottom: '8px' }}>{item.icon}</div>
                <div style={{ fontWeight: 600, color: '#e2e8f0', marginBottom: '6px', fontSize: '14px' }}>{item.title}</div>
                <div style={{ color: '#64748b', fontSize: '13px', lineHeight: 1.5 }}>{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}

// ── Tiny reusable components ───────────────────────────────────────────────────
function Label({ children }) {
  return (
    <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#94a3b8', marginBottom: '6px' }}>
      {children}
    </label>
  );
}

function Input({ type = 'text', ...props }) {
  return (
    <input
      type={type}
      {...props}
      style={{
        width: '100%',
        background: '#0f1117',
        border: '1px solid #334155',
        borderRadius: '8px',
        padding: '10px 14px',
        color: '#e2e8f0',
        fontSize: '14px',
        outline: 'none',
        transition: 'border-color 0.15s',
      }}
      onFocus={(e) => { e.target.style.borderColor = '#6366f1'; }}
      onBlur={(e) => { e.target.style.borderColor = '#334155'; }}
    />
  );
}

function StatCard({ label, value }) {
  return (
    <div style={{
      background: '#0f1117',
      border: '1px solid #1e293b',
      borderRadius: '8px',
      padding: '12px',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </div>
      <div style={{ fontSize: '18px', fontWeight: 700, color: '#4ade80', fontFamily: "'JetBrains Mono', monospace" }}>
        {value}
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ animation: 'spin 0.8s linear infinite' }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.3)" strokeWidth="3"/>
      <path d="M12 2a10 10 0 0 1 10 10" stroke="#fff" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}
