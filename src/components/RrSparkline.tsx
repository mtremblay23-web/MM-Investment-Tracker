/**
 * Compact horizontal bar showing where the current price sits
 * between the R/R green (cheap) and red (expensive) channel lines.
 *
 *   Green ████████▏░░░░░░░░░ Red
 *                 ^ price here
 */

type Props = {
  green: number;
  red: number;
  price: number | null;
};

export function RrSparkline({ green, red, price }: Props) {
  if (green <= 0 || red <= 0 || green >= red) return null;

  const w = 72;
  const h = 14;
  const pad = 2;
  const barW = w - pad * 2;
  const barH = 6;
  const barY = (h - barH) / 2;

  let pct: number | null = null;
  if (price != null && price > 0) {
    pct = ((price - green) / (red - green)) * 100;
    pct = Math.max(0, Math.min(100, pct));
  }

  const gradId = "rr-grad";

  return (
    <svg width={w} height={h} className="inline-block align-middle">
      <defs>
        <linearGradient id={gradId}>
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="50%" stopColor="#facc15" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
      <rect
        x={pad}
        y={barY}
        width={barW}
        height={barH}
        rx={3}
        fill={`url(#${gradId})`}
        opacity={0.35}
      />
      {pct != null && (
        <>
          <rect
            x={pad}
            y={barY}
            width={(pct / 100) * barW}
            height={barH}
            rx={3}
            fill={`url(#${gradId})`}
          />
          <line
            x1={pad + (pct / 100) * barW}
            y1={0}
            x2={pad + (pct / 100) * barW}
            y2={h}
            stroke="white"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
