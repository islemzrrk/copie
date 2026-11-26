// Graphiques simples, sans bibliothèque : barres horizontales, colonnes et courbe.

export function Stat({ label, value, note }) {
  return (
    <div className="rounded border-2 border-line bg-sheet p-4">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 font-hand text-5xl font-bold leading-none text-pen">{value ?? '—'}</p>
      {note && <p className="mt-1 text-xs text-ink-soft">{note}</p>}
    </div>
  );
}

// items : [{ label, value, detail? }] ; max : valeur correspondant à une barre pleine
export function BarList({ items, suffix = ' %', max = 100 }) {
  return (
    <ul className="grid gap-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">{item.label}</span>
            <span className="shrink-0">
              {item.value === null ? '—' : `${item.value}${suffix}`}
              {item.detail && <span className="text-ink-soft"> · {item.detail}</span>}
            </span>
          </div>
          <div className="mt-1 h-3 rounded bg-line/40" aria-hidden="true">
            <div className="h-full rounded bg-ink" style={{ width: `${Math.min(100, ((item.value || 0) / Math.max(1, max)) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// items : [{ label, value }]
export function Columns({ items, height = 150, title }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <figure>
      <div role="img" aria-label={title}>
        <div className="flex items-end gap-1" style={{ height }} aria-hidden="true">
          {items.map((i) => (
            <div key={i.label} className="flex flex-1 flex-col items-center justify-end">
              <span className="text-[10px] leading-none text-ink-soft">{i.value || ''}</span>
              <div className="mt-0.5 w-full rounded-t bg-ink" style={{ height: i.value ? Math.max(4, Math.round((i.value / max) * (height - 16))) : 1 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-1" aria-hidden="true">
          {items.map((i) => <span key={i.label} className="flex-1 truncate text-center text-[10px] text-ink-soft">{i.label}</span>)}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{items.map((i) => <tr key={i.label}><th>{i.label}</th><td>{i.value}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

// points : [{ label, value (0 à 100), quiz? }]
export function LineChart({ points, title }) {
  const width = 320;
  const height = 130;
  const x = (i) => (points.length === 1 ? width / 2 : 24 + (i * (width - 36)) / (points.length - 1));
  const y = (v) => 10 + ((100 - v) / 100) * (height - 30);
  return (
    <figure>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={title}>
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1="24" x2={width - 6} y1={y(g)} y2={y(g)} stroke="var(--line)" strokeDasharray="3 4" />
            <text x="0" y={y(g) + 3} fontSize="9" fill="var(--ink-soft)">{g}</text>
          </g>
        ))}
        <polyline fill="none" stroke="var(--pen)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r="3.5" fill="var(--sheet)" stroke="var(--pen)" strokeWidth="2" />)}
        <text x="24" y={height - 2} fontSize="9" fill="var(--ink-soft)">{points[0]?.label}</text>
        <text x={width - 6} y={height - 2} fontSize="9" textAnchor="end" fill="var(--ink-soft)">{points[points.length - 1]?.label}</text>
      </svg>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{points.map((p, i) => <tr key={i}><th>{p.label} {p.quiz}</th><td>{p.value} %</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
