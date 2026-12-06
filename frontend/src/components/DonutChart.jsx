/** Share of valid rows. Plain SVG attributes only (no inline styles), so it works under the strict CSP. */
export function DonutChart({ valid, total, size = 132 }) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const share = total > 0 ? valid / total : 0;
  const percent = Math.round(share * 100);
  return (
    <figure className="donut" aria-label={`${valid} of ${total} rows are valid`}>
      <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-hidden="true">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#f3d4cf" strokeWidth="12" />
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#2f7a5f" strokeWidth="12" strokeLinecap="round"
                strokeDasharray={`${share * circumference} ${circumference}`} transform="rotate(-90 60 60)" />
        <text x="60" y="58" textAnchor="middle" className="donut-number">{percent}%</text>
        <text x="60" y="76" textAnchor="middle" className="donut-caption">valid</text>
      </svg>
    </figure>
  );
}
