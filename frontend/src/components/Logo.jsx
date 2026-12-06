import { useId } from 'react';

/** KisanSetu mark: a bridge ("setu") with a sprout growing from its arch. */
export function LogoMark({ size = 40 }) {
  const gradient = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="KisanSetu logo">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a8c6c" />
          <stop offset="1" stopColor="#0f2e25" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill={`url(#${gradient})`} />
      <path d="M24 24V15" stroke="#f2c36b" strokeWidth="2.4" strokeLinecap="round"/>
      <path d="M24 17C24 11.5 27.5 9 33 9C33 14 30 17 24 17Z" fill="#e8a33d"/>
      <path d="M24 20C24 15.5 21 13.5 16 13.5C16 18 18.5 20 24 20Z" fill="#f2c36b"/>
      <path fillRule="evenodd" fill="#f7f5ee" d="M6 24H42V38H6ZM14 38V34.5C14 30 18.5 27.5 24 27.5C29.5 27.5 34 30 34 34.5V38Z"/>
      <path d="M7 43C12 41 15.5 45 21.5 43C27.5 41 31 45 41 43" fill="none" stroke="#e8a33d" strokeWidth="2" strokeLinecap="round" opacity=".9"/>
    </svg>
  );
}

export function Logo({ size = 40, inverse = false, tagline = false }) {
  return (
    <div className={`logo${inverse ? ' logo-inverse' : ''}`}>
      <LogoMark size={size} />
      <div className="logo-text">
        <span className="wordmark">Kisan<b>Setu</b></span>
        {tagline && <span className="logo-tagline">KCC claim data checker</span>}
      </div>
    </div>
  );
}
