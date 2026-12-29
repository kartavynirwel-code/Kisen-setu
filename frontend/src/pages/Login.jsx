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
          <h2>Explore KisanSetu</h2>
          <p className="muted">Try the bank dashboard with 36 fictional claims. Files, real accounts and messaging are disabled.</p>
          <button className="btn btn-primary btn-block" onClick={() => login('Demo','')}>Open demo dashboard</button>
          <div className="auth-help">
            <Icon name="shield" />
            <span>No password required. Changes reset on refresh.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
