/**
 * Laboratory Internship Management System
 * Single-file React app — wire up your Supabase URL + anon key below.
 * Roles stored as JWT custom claim:  { role: 'admin' | 'supervisor' | 'trainee' }
 */

import React, {
  useState,
  useEffect,
  useCallback,
  createContext,
  useContext,
} from 'react';

// ─── Supabase client (replace with your credentials) ─────────────────────────
const SUPA_URL = 'https://tluuwoybbhbciovqlgwl.supabase.co';
const SUPA_ANON = 'sb_publishable_8jtQUM9esw6sPKW813Y-4w_bvSz_crZ';

async function supa(path, opts = {}) {
  const token = sessionStorage.getItem('sb_token');
  const res = await fetch(`${SUPA_URL}/rest/v1${path}`, {
    headers: {
      apikey: SUPA_ANON,
      Authorization: `Bearer ${token || SUPA_ANON}`,
      'Content-Type': 'application/json',
      Prefer: opts.prefer || 'return=representation',
      ...opts.headers,
    },
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || err.hint || res.statusText);
  }
  return res.status === 204 ? null : res.json();
}

async function authSignIn(email, password) {
  const res = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPA_ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error_description || data.msg || 'Login failed');
  return data;
}

function parseJwt(token) {
  try {
    return JSON.parse(atob(token.split('.')[1]));
  } catch {
    return {};
  }
}

// ─── Design tokens ────────────────────────────────────────────────────────────
const T = {
  navy: '#0F2044',
  navyMid: '#1A3560',
  blue: '#3B82C4',
  blueLt: '#EBF2FB',
  bg: '#F0F4F9',
  white: '#FFFFFF',
  gray: '#94A3B8',
  grayLt: '#E2E8F0',
  text: '#1E293B',
  textSub: '#64748B',
  amber: '#F59E0B',
  amberLt: '#FEF3C7',
  green: '#10B981',
  greenLt: '#D1FAE5',
  red: '#EF4444',
  redLt: '#FEE2E2',
};

const ROLE_COLOR = { admin: T.blue, supervisor: T.green, trainee: T.amber };
const ROLE_LABEL = {
  admin: 'Administrator',
  supervisor: 'Section Supervisor',
  trainee: 'Trainee',
};

// ─── Auth context ─────────────────────────────────────────────────────────────
const AuthCtx = createContext(null);
function useAuth() {
  return useContext(AuthCtx);
}

// ═════════════════════════════════════════════════════════════════════════════
// REUSABLE UI PRIMITIVES
// ═════════════════════════════════════════════════════════════════════════════

function Badge({ color = T.blue, bg, children }) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: 99,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '0.05em',
        color,
        background: bg || color + '20',
        textTransform: 'uppercase',
      }}
    >
      {children}
    </span>
  );
}

function Spinner() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          border: `3px solid ${T.grayLt}`,
          borderTopColor: T.blue,
          animation: 'spin 0.7s linear infinite',
        }}
      />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function Alert({ type = 'info', children, onDismiss }) {
  const map = {
    info: { bg: T.blueLt, border: T.blue, color: T.navy },
    error: { bg: T.redLt, border: T.red, color: '#7F1D1D' },
    success: { bg: T.greenLt, border: T.green, color: '#065F46' },
    warning: { bg: T.amberLt, border: T.amber, color: '#78350F' },
  };
  const s = map[type];
  return (
    <div
      style={{
        background: s.bg,
        border: `1px solid ${s.border}`,
        borderRadius: 8,
        padding: '10px 14px',
        color: s.color,
        fontSize: 13,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        marginBottom: 12,
      }}
    >
      <span style={{ flex: 1 }}>{children}</span>
      {onDismiss && (
        <button
          onClick={onDismiss}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: s.color,
            fontSize: 16,
            lineHeight: 1,
            padding: 0,
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

function Card({ children, style }) {
  return (
    <div
      style={{
        background: T.white,
        borderRadius: 12,
        boxShadow: '0 1px 4px rgba(15,32,68,.08)',
        padding: 24,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Input({ label, error, ...props }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && (
        <label
          style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 600,
            color: T.textSub,
            marginBottom: 4,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          {label}
        </label>
      )}
      <input
        {...props}
        style={{
          width: '100%',
          padding: '9px 12px',
          borderRadius: 8,
          fontSize: 14,
          border: `1.5px solid ${error ? T.red : T.grayLt}`,
          outline: 'none',
          background: T.white,
          color: T.text,
          boxSizing: 'border-box',
          transition: 'border .15s',
          ...props.style,
        }}
      />
      {error && (
        <p style={{ color: T.red, fontSize: 11, marginTop: 3 }}>{error}</p>
      )}
    </div>
  );
}

function Select({ label, error, children, ...props }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && (
        <label
          style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 600,
            color: T.textSub,
            marginBottom: 4,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          {label}
        </label>
      )}
      <select
        {...props}
        style={{
          width: '100%',
          padding: '9px 12px',
          borderRadius: 8,
          fontSize: 14,
          border: `1.5px solid ${error ? T.red : T.grayLt}`,
          background: T.white,
          color: T.text,
          boxSizing: 'border-box',
          ...props.style,
        }}
      >
        {children}
      </select>
      {error && (
        <p style={{ color: T.red, fontSize: 11, marginTop: 3 }}>{error}</p>
      )}
    </div>
  );
}

function Btn({
  children,
  variant = 'primary',
  loading,
  size = 'md',
  style,
  ...props
}) {
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    borderRadius: 8,
    fontWeight: 600,
    cursor: loading ? 'not-allowed' : 'pointer',
    border: 'none',
    transition: 'opacity .15s, transform .1s',
    fontSize: size === 'sm' ? 12 : 14,
    padding: size === 'sm' ? '5px 12px' : '9px 18px',
    opacity: props.disabled || loading ? 0.6 : 1,
  };
  const variants = {
    primary: { background: T.blue, color: T.white },
    danger: { background: T.red, color: T.white },
    ghost: {
      background: 'transparent',
      color: T.blue,
      border: `1.5px solid ${T.blue}`,
    },
    amber: { background: T.amber, color: T.white },
    navy: { background: T.navy, color: T.white },
  };
  return (
    <button
      {...props}
      style={{ ...base, ...variants[variant], ...style }}
      disabled={props.disabled || loading}
    >
      {loading ? '...' : children}
    </button>
  );
}

function Table({ columns, rows, emptyMsg = 'No records found.' }) {
  return (
    <div
      style={{
        overflowX: 'auto',
        borderRadius: 10,
        border: `1px solid ${T.grayLt}`,
      }}
    >
      <table
        style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}
      >
        <thead>
          <tr style={{ background: T.bg }}>
            {columns.map((c) => (
              <th
                key={c.key}
                style={{
                  padding: '10px 14px',
                  textAlign: 'left',
                  fontWeight: 700,
                  color: T.textSub,
                  fontSize: 11,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  whiteSpace: 'nowrap',
                }}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                style={{ padding: 32, textAlign: 'center', color: T.gray }}
              >
                {emptyMsg}
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <tr
                key={r.id || i}
                style={{
                  borderTop: `1px solid ${T.grayLt}`,
                  background: i % 2 === 0 ? T.white : '#FAFBFD',
                }}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    style={{
                      padding: '10px 14px',
                      color: T.text,
                      verticalAlign: 'middle',
                    }}
                  >
                    {c.render ? c.render(r) : r[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function Modal({ title, children, onClose, width = 480 }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,32,68,.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16,
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={{
          background: T.white,
          borderRadius: 14,
          width: '100%',
          maxWidth: width,
          boxShadow: '0 8px 40px rgba(0,0,0,.18)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 24px',
            borderBottom: `1px solid ${T.grayLt}`,
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 16, color: T.navy }}>
            {title}
          </span>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              fontSize: 22,
              cursor: 'pointer',
              color: T.gray,
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  );
}

function PageHeader({ title, subtitle, action }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        marginBottom: 24,
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: T.navy }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ margin: '4px 0 0', color: T.textSub, fontSize: 13 }}>
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// LOGIN PAGE
// ═════════════════════════════════════════════════════════════════════════════

function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email || !password) {
      setError('Please enter email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await authSignIn(email, password);
      sessionStorage.setItem('sb_token', data.access_token);
      const claims = parseJwt(data.access_token);
      const role =
        claims?.app_metadata?.role || claims?.user_metadata?.role || 'trainee';
      onLogin({ token: data.access_token, role, email, id: claims.sub });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: `linear-gradient(135deg, ${T.navy} 0%, ${T.navyMid} 60%, #1E4D8C 100%)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      {/* Lab beaker SVG watermark */}
      <svg
        style={{
          position: 'fixed',
          bottom: 0,
          right: 0,
          opacity: 0.04,
          width: 400,
        }}
        viewBox="0 0 200 200"
        fill="white"
      >
        <path d="M60 20 L60 100 L20 160 Q10 180 30 180 L170 180 Q190 180 180 160 L140 100 L140 20 Z" />
        <rect x="52" y="15" width="96" height="10" rx="5" />
        <circle cx="80" cy="130" r="8" opacity=".5" />
        <circle cx="110" cy="150" r="5" opacity=".4" />
        <circle cx="95" cy="118" r="4" opacity=".3" />
      </svg>

      <div style={{ width: '100%', maxWidth: 400, padding: 16 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: 'rgba(255,255,255,.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              border: '1.5px solid rgba(255,255,255,.2)',
            }}
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
            </svg>
          </div>
          <h1
            style={{ color: T.white, fontSize: 22, fontWeight: 800, margin: 0 }}
          >
            Lab IMS
          </h1>
          <p
            style={{
              color: 'rgba(255,255,255,.55)',
              margin: '6px 0 0',
              fontSize: 13,
            }}
          >
            Laboratory Internship Management System
          </p>
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,.06)',
            backdropFilter: 'blur(12px)',
            borderRadius: 16,
            padding: 28,
            border: '1px solid rgba(255,255,255,.12)',
          }}
        >
          {error && (
            <Alert type="error" onDismiss={() => setError('')}>
              {error}
            </Alert>
          )}

          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 600,
                color: 'rgba(255,255,255,.6)',
                marginBottom: 5,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              placeholder="you@hospital.org"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 8,
                border: '1.5px solid rgba(255,255,255,.15)',
                background: 'rgba(255,255,255,.08)',
                color: T.white,
                fontSize: 14,
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ marginBottom: 20 }}>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 600,
                color: 'rgba(255,255,255,.6)',
                marginBottom: 5,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 8,
                border: '1.5px solid rgba(255,255,255,.15)',
                background: 'rgba(255,255,255,.08)',
                color: T.white,
                fontSize: 14,
                boxSizing: 'border-box',
                outline: 'none',
              }}
            />
          </div>

          <Btn
            onClick={submit}
            loading={loading}
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '11px',
              fontSize: 15,
            }}
          >
            Sign In
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// SIDEBAR + SHELL
// ═════════════════════════════════════════════════════════════════════════════

const NAV = {
  admin: [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'trainees', label: 'Trainees', icon: '🧑‍🔬' },
    { id: 'evaluations', label: 'Evaluations', icon: '📋' },
    { id: 'references', label: 'Reference Data', icon: '🗂️' },
  ],
  supervisor: [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'evaluations', label: 'Evaluations', icon: '📋' },
    { id: 'trainees', label: 'My Trainees', icon: '🧑‍🔬' },
  ],
  trainee: [
    { id: 'dashboard', label: 'My Dashboard', icon: '📊' },
    { id: 'mystatus', label: 'My Status', icon: '📋' },
  ],
};

function Shell({ user, onLogout }) {
  const [page, setPage] = useState('dashboard');
  const navItems = NAV[user.role] || NAV.trainee;
  const roleColor = ROLE_COLOR[user.role] || T.blue;

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <DashboardPage user={user} />;
      case 'trainees':
        return <TraineesPage user={user} />;
      case 'evaluations':
        return <EvaluationsPage user={user} />;
      case 'references':
        return <ReferencesPage />;
      case 'mystatus':
        return <MyStatusPage user={user} />;
      default:
        return <DashboardPage user={user} />;
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        fontFamily: 'Inter, system-ui, sans-serif',
        background: T.bg,
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          width: 220,
          background: T.navy,
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        <div style={{ padding: '24px 20px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: roleColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 16,
              }}
            >
              🔬
            </div>
            <div>
              <div
                style={{
                  color: T.white,
                  fontWeight: 800,
                  fontSize: 14,
                  lineHeight: 1.2,
                }}
              >
                Lab IMS
              </div>
              <div
                style={{
                  color: 'rgba(255,255,255,.4)',
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                Management
              </div>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, padding: '0 10px' }}>
          {navItems.map((n) => (
            <button
              key={n.id}
              onClick={() => setPage(n.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 12px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
                marginBottom: 2,
                background: page === n.id ? `${roleColor}25` : 'transparent',
                color: page === n.id ? roleColor : 'rgba(255,255,255,.55)',
                fontWeight: page === n.id ? 700 : 400,
                fontSize: 13,
                transition: 'all .15s',
              }}
            >
              <span>{n.icon}</span>
              {n.label}
            </button>
          ))}
        </nav>

        <div
          style={{
            padding: '16px 20px',
            borderTop: '1px solid rgba(255,255,255,.08)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                background: roleColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: T.white,
                fontWeight: 800,
                fontSize: 12,
              }}
            >
              {user.email?.[0]?.toUpperCase() || 'U'}
            </div>
            <div>
              <div
                style={{
                  color: T.white,
                  fontSize: 12,
                  fontWeight: 600,
                  maxWidth: 130,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.email}
              </div>
              <div
                style={{
                  color: roleColor,
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                }}
              >
                {ROLE_LABEL[user.role]}
              </div>
            </div>
          </div>
          <button
            onClick={onLogout}
            style={{
              width: '100%',
              padding: '7px',
              borderRadius: 7,
              border: '1px solid rgba(255,255,255,.12)',
              background: 'transparent',
              color: 'rgba(255,255,255,.45)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main
        style={{
          flex: 1,
          padding: '28px 32px',
          minWidth: 0,
          overflowX: 'hidden',
        }}
      >
        {renderPage()}
      </main>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// DASHBOARD
// ═════════════════════════════════════════════════════════════════════════════

function StatCard({ label, value, color = T.blue, icon }) {
  return (
    <Card style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: 12,
          background: color + '18',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
        }}
      >
        {icon}
      </div>
      <div>
        <div
          style={{
            fontSize: 26,
            fontWeight: 800,
            color: T.navy,
            lineHeight: 1,
          }}
        >
          {value ?? '—'}
        </div>
        <div
          style={{
            fontSize: 12,
            color: T.textSub,
            marginTop: 3,
            fontWeight: 500,
          }}
        >
          {label}
        </div>
      </div>
    </Card>
  );
}

function DashboardPage({ user }) {
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [traineesAll, evals] = await Promise.all([
          supa('/trainees?select=id,type'),
          supa('/evaluations?select=id,is_locked'),
        ]);
        setStats({
          total: traineesAll.length,
          university: traineesAll.filter((t) => t.type === 'University').length,
          medBoard: traineesAll.filter((t) => t.type === 'Medical_Board')
            .length,
          evaluated: evals.length,
          locked: evals.filter((e) => e.is_locked).length,
        });
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <Spinner />;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back — ${ROLE_LABEL[user.role]}`}
      />
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: 16,
          marginBottom: 28,
        }}
      >
        <StatCard
          label="Total Trainees"
          value={stats.total}
          color={T.blue}
          icon="🧑‍🔬"
        />
        <StatCard
          label="University"
          value={stats.university}
          color={T.navy}
          icon="🎓"
        />
        <StatCard
          label="Medical Board"
          value={stats.medBoard}
          color={T.green}
          icon="🏥"
        />
        <StatCard
          label="Evaluations Issued"
          value={stats.evaluated}
          color={T.blue}
          icon="📋"
        />
        <StatCard
          label="Locked Evaluations"
          value={stats.locked}
          color={T.amber}
          icon="🔒"
        />
      </div>
      <Alert type="info">
        {user.role === 'admin' &&
          'Admin view: You have full access to all records, can unlock evaluations, and manage reference data.'}
        {user.role === 'supervisor' &&
          'Supervisor view: Submit evaluations for University trainees in your section. Evaluations lock on save.'}
        {user.role === 'trainee' &&
          'Trainee view: You can see your evaluation status (Evaluated / Pending) but not the scores or comments.'}
      </Alert>
    </>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// TRAINEES PAGE
// ═════════════════════════════════════════════════════════════════════════════

function TraineesPage({ user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // null | "add" | trainee-obj
  const [unis, setUnis] = useState([]);
  const [sections, setSections] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, u, s] = await Promise.all([
        supa(
          '/trainees?select=*,universities(name_en),trainee_sections(section_id,lab_sections(section_name_en))&order=created_at.desc'
        ),
        supa('/universities?select=id,name_en&order=name_en'),
        supa('/lab_sections?select=id,section_name_en&order=section_name_en'),
      ]);
      setRows(t);
      setUnis(u);
      setSections(s);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    { key: 'full_name', label: 'Name' },
    {
      key: 'national_id',
      label: 'National ID',
      render: (r) => (
        <code
          style={{
            fontFamily: 'monospace',
            background: T.bg,
            padding: '2px 6px',
            borderRadius: 4,
          }}
        >
          {r.national_id}
        </code>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      render: (r) => (
        <Badge color={r.type === 'University' ? T.blue : T.green}>
          {r.type.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'universities',
      label: 'University',
      render: (r) =>
        r.universities?.name_en || <span style={{ color: T.gray }}>N/A</span>,
    },
    { key: 'start_date', label: 'Start' },
    { key: 'end_date', label: 'End' },
    {
      key: 'sections',
      label: 'Sections',
      render: (r) =>
        r.trainee_sections
          ?.map((ts) => ts.lab_sections?.section_name_en)
          .join(', ') || <span style={{ color: T.gray }}>—</span>,
    },
    ...(user.role === 'admin'
      ? [
          {
            key: 'actions',
            label: '',
            render: (r) => (
              <div style={{ display: 'flex', gap: 6 }}>
                <Btn size="sm" variant="ghost" onClick={() => setModal(r)}>
                  Edit
                </Btn>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Trainees"
        subtitle={`${rows.length} total trainees`}
        action={
          user.role === 'admin' && (
            <Btn onClick={() => setModal('add')}>+ Add Trainee</Btn>
          )
        }
      />
      {error && <Alert type="error">{error}</Alert>}
      {loading ? <Spinner /> : <Table columns={columns} rows={rows} />}
      {modal && (
        <TraineeModal
          trainee={modal === 'add' ? null : modal}
          unis={unis}
          sections={sections}
          onClose={() => setModal(null)}
          onSaved={load}
        />
      )}
    </>
  );
}

function TraineeModal({ trainee, unis, sections, onClose, onSaved }) {
  const isEdit = !!trainee;
  const [form, setForm] = useState({
    full_name: trainee?.full_name || '',
    national_id: trainee?.national_id || '',
    nationality: trainee?.nationality || '',
    university_id: trainee?.university_id || '',
    phone: trainee?.phone || '',
    email: trainee?.email || '',
    start_date: trainee?.start_date || '',
    end_date: trainee?.end_date || '',
    type: trainee?.type || 'University',
    section_ids: trainee?.trainee_sections?.map((ts) => ts.section_id) || [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const toggleSection = (id) => {
    if (form.type === 'Medical_Board') {
      set('section_ids', [id]);
      return;
    }
    set(
      'section_ids',
      form.section_ids.includes(id)
        ? form.section_ids.filter((s) => s !== id)
        : [...form.section_ids, id]
    );
  };

  const save = async () => {
    if (
      !form.full_name ||
      !form.national_id ||
      !form.start_date ||
      !form.end_date
    ) {
      setError('Please fill all required fields.');
      return;
    }
    if (form.type === 'University' && !form.university_id) {
      setError('University trainees require a university.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const body = {
        full_name: form.full_name,
        national_id: form.national_id,
        nationality: form.nationality,
        phone: form.phone,
        email: form.email,
        start_date: form.start_date,
        end_date: form.end_date,
        type: form.type,
        university_id: form.type === 'University' ? form.university_id : null,
      };
      let tid = trainee?.id;
      if (isEdit) {
        await supa(`/trainees?id=eq.${tid}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      } else {
        const [created] = await supa('/trainees', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        tid = created.id;
      }
      // Sync section assignments
      await supa(`/trainee_sections?trainee_id=eq.${tid}`, {
        method: 'DELETE',
        prefer: '',
      });
      if (form.section_ids.length > 0) {
        await supa('/trainee_sections', {
          method: 'POST',
          body: JSON.stringify(
            form.section_ids.map((sid) => ({
              trainee_id: tid,
              section_id: sid,
            }))
          ),
        });
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit Trainee' : 'Add Trainee'}
      onClose={onClose}
      width={560}
    >
      {error && <Alert type="error">{error}</Alert>}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0 16px',
        }}
      >
        <Input
          label="Full Name *"
          value={form.full_name}
          onChange={(e) => set('full_name', e.target.value)}
        />
        <Input
          label="National ID *"
          value={form.national_id}
          onChange={(e) => set('national_id', e.target.value)}
        />
        <Input
          label="Nationality"
          value={form.nationality}
          onChange={(e) => set('nationality', e.target.value)}
        />
        <Input
          label="Phone"
          value={form.phone}
          onChange={(e) => set('phone', e.target.value)}
        />
        <Input
          label="Email"
          value={form.email}
          onChange={(e) => set('email', e.target.value)}
          style={{ gridColumn: 'span 2' }}
        />
        <Input
          label="Start Date *"
          type="date"
          value={form.start_date}
          onChange={(e) => set('start_date', e.target.value)}
        />
        <Input
          label="End Date *"
          type="date"
          value={form.end_date}
          onChange={(e) => set('end_date', e.target.value)}
        />
      </div>

      <Select
        label="Type *"
        value={form.type}
        onChange={(e) => {
          set('type', e.target.value);
          set('section_ids', []);
        }}
      >
        <option value="University">University</option>
        <option value="Medical_Board">Medical Board</option>
      </Select>

      {form.type === 'University' && (
        <Select
          label="University *"
          value={form.university_id}
          onChange={(e) => set('university_id', e.target.value)}
        >
          <option value="">— Select university —</option>
          {unis.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name_en}
            </option>
          ))}
        </Select>
      )}

      <div style={{ marginBottom: 14 }}>
        <label
          style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 600,
            color: T.textSub,
            marginBottom: 6,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          {form.type === 'Medical_Board'
            ? 'Assigned Section (single)'
            : 'Sections (rotation)'}
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {sections.map((s) => {
            const sel = form.section_ids.includes(s.id);
            return (
              <button
                key={s.id}
                onClick={() => toggleSection(s.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 20,
                  fontSize: 12,
                  cursor: 'pointer',
                  border: `1.5px solid ${sel ? T.blue : T.grayLt}`,
                  background: sel ? T.blueLt : T.white,
                  color: sel ? T.blue : T.text,
                  fontWeight: sel ? 700 : 400,
                }}
              >
                {s.section_name_en}
              </button>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 10,
          justifyContent: 'flex-end',
          marginTop: 20,
          borderTop: `1px solid ${T.grayLt}`,
          paddingTop: 16,
        }}
      >
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={save} loading={loading}>
          Save Trainee
        </Btn>
      </div>
    </Modal>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// EVALUATIONS PAGE  (Admin + Supervisor)
// ═════════════════════════════════════════════════════════════════════════════

function EvaluationsPage({ user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [sections, setSections] = useState([]);
  const [trainees, setTrainees] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [e, s, t] = await Promise.all([
        supa(
          '/evaluations?select=*,trainees(full_name,type),lab_sections(section_name_en)&order=created_at.desc'
        ),
        supa('/lab_sections?select=id,section_name_en&order=section_name_en'),
        supa(
          '/trainees?select=id,full_name,type&eq.type=University&order=full_name'
        ),
      ]);
      setRows(e);
      setSections(s);
      setTrainees(t.filter((x) => x.type === 'University')); // only University
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleLock = async (ev) => {
    try {
      await supa(`/evaluations?id=eq.${ev.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_locked: !ev.is_locked }),
        prefer: '',
      });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const columns = [
    { key: 'trainee', label: 'Trainee', render: (r) => r.trainees?.full_name },
    {
      key: 'section',
      label: 'Section',
      render: (r) => r.lab_sections?.section_name_en,
    },
    {
      key: 'score',
      label: 'Score',
      render: (r) => (
        <code
          style={{
            fontFamily: 'monospace',
            background: T.bg,
            padding: '2px 8px',
            borderRadius: 4,
            fontWeight: 700,
          }}
        >
          {r.score}
        </code>
      ),
    },
    {
      key: 'comments',
      label: 'Comments',
      render: (r) => (
        <span style={{ color: T.textSub, fontSize: 12 }}>
          {r.comments || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) =>
        r.is_locked ? (
          <Badge color={T.amber} bg={T.amberLt}>
            🔒 Locked
          </Badge>
        ) : (
          <Badge color={T.green} bg={T.greenLt}>
            Open
          </Badge>
        ),
    },
    {
      key: 'created_at',
      label: 'Date',
      render: (r) => new Date(r.created_at).toLocaleDateString(),
    },
    {
      key: 'actions',
      label: '',
      render: (r) => (
        <div style={{ display: 'flex', gap: 6 }}>
          {!r.is_locked && (
            <Btn size="sm" variant="ghost" onClick={() => setModal(r)}>
              Edit
            </Btn>
          )}
          {user.role === 'admin' && (
            <Btn
              size="sm"
              variant={r.is_locked ? 'amber' : 'ghost'}
              onClick={() => toggleLock(r)}
            >
              {r.is_locked ? 'Unlock' : 'Lock'}
            </Btn>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Evaluations"
        subtitle="University trainees only · Locked evaluations require Admin to modify"
        action={<Btn onClick={() => setModal('add')}>+ New Evaluation</Btn>}
      />
      {error && (
        <Alert type="error" onDismiss={() => setError('')}>
          {error}
        </Alert>
      )}
      {loading ? <Spinner /> : <Table columns={columns} rows={rows} />}
      {modal && (
        <EvaluationModal
          evaluation={modal === 'add' ? null : modal}
          trainees={trainees}
          sections={sections}
          onClose={() => setModal(null)}
          onSaved={load}
        />
      )}
    </>
  );
}

function EvaluationModal({ evaluation, trainees, sections, onClose, onSaved }) {
  const isEdit = !!evaluation;
  const [form, setForm] = useState({
    trainee_id: evaluation?.trainee_id || '',
    section_id: evaluation?.section_id || '',
    score: evaluation?.score || '',
    comments: evaluation?.comments || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.trainee_id || !form.section_id || form.score === '') {
      setError('Trainee, Section and Score are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const body = { ...form, score: parseFloat(form.score), is_locked: true };
      if (isEdit) {
        await supa(`/evaluations?id=eq.${evaluation.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      } else {
        await supa('/evaluations', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={isEdit ? 'Edit Evaluation' : 'Submit Evaluation'}
      onClose={onClose}
    >
      {error && <Alert type="error">{error}</Alert>}
      <Alert type="warning">
        Evaluation will be automatically <strong>locked</strong> upon saving.
        Only Admin can unlock.
      </Alert>

      <Select
        label="Trainee (University only) *"
        value={form.trainee_id}
        onChange={(e) => set('trainee_id', e.target.value)}
      >
        <option value="">— Select trainee —</option>
        {trainees.map((t) => (
          <option key={t.id} value={t.id}>
            {t.full_name}
          </option>
        ))}
      </Select>

      <Select
        label="Section *"
        value={form.section_id}
        onChange={(e) => set('section_id', e.target.value)}
      >
        <option value="">— Select section —</option>
        {sections.map((s) => (
          <option key={s.id} value={s.id}>
            {s.section_name_en}
          </option>
        ))}
      </Select>

      <Input
        label="Score (0–100) *"
        type="number"
        min="0"
        max="100"
        step="0.5"
        value={form.score}
        onChange={(e) => set('score', e.target.value)}
      />

      <div style={{ marginBottom: 14 }}>
        <label
          style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 600,
            color: T.textSub,
            marginBottom: 4,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
          }}
        >
          Comments
        </label>
        <textarea
          value={form.comments}
          onChange={(e) => set('comments', e.target.value)}
          rows={3}
          style={{
            width: '100%',
            padding: '9px 12px',
            borderRadius: 8,
            border: `1.5px solid ${T.grayLt}`,
            fontSize: 14,
            resize: 'vertical',
            boxSizing: 'border-box',
            fontFamily: 'inherit',
          }}
        />
      </div>

      <div
        style={{
          display: 'flex',
          gap: 10,
          justifyContent: 'flex-end',
          borderTop: `1px solid ${T.grayLt}`,
          paddingTop: 16,
        }}
      >
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={save} loading={loading}>
          Submit & Lock
        </Btn>
      </div>
    </Modal>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// TRAINEE — MY STATUS PAGE
// ═════════════════════════════════════════════════════════════════════════════

function MyStatusPage({ user }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // Use the safe view — no scores/comments exposed
        const data = await supa(
          `/v_evaluation_status_for_trainee?trainee_id=eq.${user.id}&select=*`
        );
        setRows(data);
      } catch {
        setRows([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [user.id]);

  const columns = [
    { key: 'section_name_en', label: 'Section' },
    {
      key: 'status',
      label: 'Evaluation Status',
      render: (r) =>
        r.status === 'Evaluated' ? (
          <Badge color={T.green} bg={T.greenLt}>
            ✅ Evaluated
          </Badge>
        ) : (
          <Badge color={T.amber} bg={T.amberLt}>
            ⏳ Pending
          </Badge>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="My Evaluation Status"
        subtitle="Scores and comments are managed internally — you can see status only."
      />
      <Alert type="info">
        Your evaluation scores and comments are confidential. Only the
        evaluation status is shown here.
      </Alert>
      {loading ? (
        <Spinner />
      ) : (
        <Table
          columns={columns}
          rows={rows}
          emptyMsg="No sections assigned yet."
        />
      )}
    </>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// REFERENCES PAGE (Admin only)
// ═════════════════════════════════════════════════════════════════════════════

function ReferencesPage() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
      <RefTable
        title="Universities"
        endpoint="universities"
        nameField="name_en"
        label="University Name"
      />
      <RefTable
        title="Lab Sections"
        endpoint="lab_sections"
        nameField="section_name_en"
        label="Section Name"
      />
    </div>
  );
}

function RefTable({ title, endpoint, nameField, label }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(
        await supa(`/${endpoint}?select=id,${nameField}&order=${nameField}`)
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [endpoint, nameField]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    if (!value.trim()) return;
    setSaving(true);
    setError('');
    try {
      await supa(`/${endpoint}`, {
        method: 'POST',
        body: JSON.stringify({ [nameField]: value.trim() }),
      });
      setValue('');
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    try {
      await supa(`/${endpoint}?id=eq.${id}`, { method: 'DELETE', prefer: '' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Card>
      <h3
        style={{
          margin: '0 0 16px',
          color: T.navy,
          fontSize: 15,
          fontWeight: 700,
        }}
      >
        {title}
      </h3>
      {error && (
        <Alert type="error" onDismiss={() => setError('')}>
          {error}
        </Alert>
      )}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder={`Add ${label}…`}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: 8,
            border: `1.5px solid ${T.grayLt}`,
            fontSize: 13,
            outline: 'none',
          }}
        />
        <Btn onClick={add} loading={saving} size="sm">
          Add
        </Btn>
      </div>
      {loading ? (
        <Spinner />
      ) : (
        <div style={{ maxHeight: 300, overflowY: 'auto' }}>
          {rows.map((r) => (
            <div
              key={r.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '7px 0',
                borderBottom: `1px solid ${T.grayLt}`,
              }}
            >
              <span style={{ fontSize: 13, color: T.text }}>
                {r[nameField]}
              </span>
              <button
                onClick={() => remove(r.id)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: T.red,
                  cursor: 'pointer',
                  fontSize: 16,
                }}
              >
                ×
              </button>
            </div>
          ))}
          {rows.length === 0 && (
            <p style={{ color: T.gray, fontSize: 13, textAlign: 'center' }}>
              No entries yet.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ROOT APP
// ═════════════════════════════════════════════════════════════════════════════

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = sessionStorage.getItem('sb_token');
    if (token) {
      const claims = parseJwt(token);
      const role =
        claims?.app_metadata?.role || claims?.user_metadata?.role || 'trainee';
      setUser({ token, role, email: claims.email, id: claims.sub });
    }
  }, []);

  const handleLogin = (u) => setUser(u);
  const handleLogout = () => {
    sessionStorage.removeItem('sb_token');
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={user}>
      {user ? (
        <Shell user={user} onLogout={handleLogout} />
      ) : (
        <LoginPage onLogin={handleLogin} />
      )}
    </AuthCtx.Provider>
  );
}
