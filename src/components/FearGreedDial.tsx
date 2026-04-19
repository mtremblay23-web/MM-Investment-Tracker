/**
 * Semi-circular gauge inspired by the CNN Fear & Greed Index dial.
 * Renders as an SVG arc from Extreme Fear (0) to Extreme Greed (100).
 */

type Props = {
  value: number | null;
};

const RADIUS = 80;
const STROKE = 14;
const CX = 100;
const CY = 95;
const START_ANGLE = Math.PI;       // left (180°)
const END_ANGLE = 0;               // right (0°)

/** Map 0-100 → angle on the arc (π → 0). */
function valueToAngle(v: number): number {
  const clamped = Math.max(0, Math.min(100, v));
  return START_ANGLE - (clamped / 100) * (START_ANGLE - END_ANGLE);
}

function polarToXY(angle: number, r: number): [number, number] {
  return [CX + r * Math.cos(angle), CY - r * Math.sin(angle)];
}

function arcPath(startA: number, endA: number, r: number): string {
  const [x1, y1] = polarToXY(startA, r);
  const [x2, y2] = polarToXY(endA, r);
  const large = startA - endA > Math.PI ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

const ZONES: { from: number; to: number; color: string }[] = [
  { from: 0, to: 25, color: "#ef4444" },    // extreme fear / fear
  { from: 25, to: 45, color: "#f97316" },   // fear → neutral
  { from: 45, to: 55, color: "#facc15" },   // neutral
  { from: 55, to: 75, color: "#4ade80" },   // greed
  { from: 75, to: 100, color: "#22c55e" },  // extreme greed
];

function fgLabel(v: number): string {
  if (v < 10) return "Extreme Fear";
  if (v <= 25) return "Fear";
  if (v <= 45) return "Neutral";
  if (v <= 55) return "Neutral";
  if (v <= 75) return "Greed";
  return "Extreme Greed";
}

function needleColor(v: number): string {
  if (v <= 25) return "#ef4444";
  if (v <= 45) return "#f97316";
  if (v <= 55) return "#facc15";
  if (v <= 75) return "#4ade80";
  return "#22c55e";
}

export function FearGreedDial({ value }: Props) {
  const v = value ?? 50;

  const needleAngle = valueToAngle(v);
  const [nx, ny] = polarToXY(needleAngle, RADIUS - STROKE / 2 - 6);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 115" className="w-full max-w-[240px]">
        {/* Colored arc zones */}
        {ZONES.map((z) => (
          <path
            key={z.from}
            d={arcPath(valueToAngle(z.from), valueToAngle(z.to), RADIUS)}
            fill="none"
            stroke={z.color}
            strokeWidth={STROKE}
            strokeLinecap="butt"
            opacity={0.35}
          />
        ))}

        {/* Active arc up to needle */}
        {value != null && (
          <path
            d={arcPath(START_ANGLE, needleAngle, RADIUS)}
            fill="none"
            stroke={needleColor(v)}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
        )}

        {/* Needle line */}
        {value != null && (
          <line
            x1={CX}
            y1={CY}
            x2={nx}
            y2={ny}
            stroke="white"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        )}

        {/* Center dot */}
        <circle cx={CX} cy={CY} r={4} fill="white" />

        {/* Score text */}
        <text
          x={CX}
          y={CY - 18}
          textAnchor="middle"
          fill="white"
          fontSize="28"
          fontWeight="bold"
          fontFamily="monospace"
        >
          {value != null ? value : "—"}
        </text>

        {/* End labels */}
        <text x={12} y={110} fill="#94a3b8" fontSize="9" textAnchor="middle">
          Fear
        </text>
        <text x={188} y={110} fill="#94a3b8" fontSize="9" textAnchor="middle">
          Greed
        </text>
      </svg>

      {value != null && (
        <p
          className="mt-1 text-sm font-semibold"
          style={{ color: needleColor(v) }}
        >
          {fgLabel(v)}
        </p>
      )}
    </div>
  );
}
