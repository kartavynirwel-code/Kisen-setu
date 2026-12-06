/** Horizontal bars. Widths are SVG attributes (no inline styles), so this works under the strict CSP. */
export function BarList({ items, label, tone = 'green', format = String }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="bars" aria-label={label}>
      {items.map((item) => (
        <li key={item.key ?? item.label}>
          <span className="bar-label">{item.label}</span>
          <svg className="bar-track" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
            <rect className="bar-bg" width="100" height="8" rx="2" />
            <rect className={`bar-fill bar-${item.tone || tone}`} width={(item.value / max) * 100} height="8" rx="2" />
          </svg>
          <span className="bar-value">{format(item.value)}</span>
        </li>
      ))}
    </ul>
  );
}

/** One bar split into parts, with a legend. parts: [{label, value, tone}] */
export function StackedBar({ parts, label }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  let offset = 0;
  return (
    <figure className="stacked" aria-label={label}>
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-hidden="true">
        <rect className="bar-bg" width="100" height="10" rx="3" />
        {total > 0 && parts.map((p) => {
          const width = (p.value / total) * 100;
          const rect = <rect key={p.label} className={`bar-fill bar-${p.tone}`} x={offset} width={width} height="10" />;
          offset += width;
          return rect;
        })}
      </svg>
      <ul className="legend">
        {parts.map((p) => (
          <li key={p.label}><span className={`dot bar-${p.tone}`} />{p.label} <b>{p.value}</b>
            {total > 0 && <span className="muted"> ({Math.round((p.value / total) * 100)}%)</span>}</li>
        ))}
      </ul>
    </figure>
  );
}
