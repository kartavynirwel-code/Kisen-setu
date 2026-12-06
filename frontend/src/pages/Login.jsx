import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import { Icon } from '../components/Icons.jsx';
import { Logo } from '../components/Logo.jsx';
import { Spinner } from '../components/Spinner.jsx';

/** Decorative rolling fields and a low sun. Purely visual. */
function FieldArt() {
  return (
    <svg className="field-art" viewBox="0 0 800 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <circle cx="610" cy="92" r="44" fill="#f2c36b" opacity=".9" />
      <circle cx="610" cy="92" r="70" fill="#f2c36b" opacity=".12" />
      <path d="M0 150C120 112 220 118 330 142C450 168 560 120 800 132V220H0Z" fill="#ffffff" opacity=".07" />
      <path d="M0 176C140 140 260 168 380 176C520 186 640 150 800 168V220H0Z" fill="#ffffff" opacity=".09" />
      <path d="M0 200C160 180 300 204 440 196C580 188 700 190 800 198V220H0Z" fill="#e8a33d" opacity=".35" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
        <path key={i} d={`M${40 + i * 62} 214L${88 + i * 62} 188`} stroke="#ffffff" strokeOpacity=".16" strokeWidth="3" strokeLinecap="round" />
      ))}
    </svg>
  );
}

const FEATURES = [
  { icon: 'check', title: 'Catch errors before submission', text: 'Aadhaar, KYC, land record and bank details are checked row by row.' },
  { icon: 'lock', title: 'Sensitive data stays encrypted', text: 'Aadhaar and bank account numbers are encrypted at rest.' },
  { icon: 'message', title: 'Farmers can check by WhatsApp', text: 'Approved, pending or rejected, with the reason, without a middleman.' },
];

export function Login() {
  const { login, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <section className="brand-panel">
        <Logo size={46} inverse />
        <div className="brand-copy">
          <h1>Clean claims, <em>faster</em> subsidies for farmers.</h1>
          <p className="brand-lead">
            KisanSetu checks Kisan Credit Card claim data before it reaches the portal, so fewer claims are rejected and
            farmers always know where their claim stands.
          </p>
          <ul className="feature-list">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="feature-icon"><Icon name={f.icon} /></span>
                <div><strong>{f.title}</strong><span>{f.text}</span></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="brand-foot">Interest Subvention and Prompt Repayment Incentive claims under the KCC scheme</p>
        <FieldArt />
      </section>

      <section className="auth-side">
        <div className="auth-card">
          <h2>Welcome back</h2>
          <p className="muted">Log in to check and manage KCC claims.</p>
          <form onSubmit={onSubmit}>
            {notice && <div className="alert alert-info" role="status"><Icon name="alert" />{notice}</div>}
            <label className="field">
              <span>Username</span>
              <input className="input" name="username" autoComplete="username" required maxLength={100}
                     value={username} onChange={(e) => setUsername(e.target.value)} />
            </label>
            <div className="field">
              <label className="field-label" htmlFor="login-password">Password</label>
              <div className="input-wrap">
                <input id="login-password" className="input" name="password" type={showPassword ? 'text' : 'password'}
                       autoComplete="current-password" required maxLength={200}
                       value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="icon-button" onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  <Icon name={showPassword ? 'eyeOff' : 'eye'} />
                </button>
              </div>
            </div>
            {error && <div className="alert alert-error" role="alert"><Icon name="alert" />{error}</div>}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy && <Spinner />}{busy ? 'Logging in...' : 'Log in'}
            </button>
          </form>
          <div className="auth-help">
            <Icon name="shield" />
            <span>Accounts are created by your bank admin. If you need access, ask them to add you under Users.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
