/** Side-by-side R/R score (1–10) vs execution cylinders (0–10) */

type Props = {
  rrScore: number | null;
  cylinders: number;
};

function Bar({
  value,
  max,
  label,
  leftLabel,
  rightLabel,
  accent,
}: {
  value: number;
  max: number;
  label: string;
  leftLabel: string;
  rightLabel: string;
  accent: string;
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="flex-1 min-w-[120px]">
      <div className="mb-1 flex justify-between text-xs text-slate-500">
        <span>{leftLabel}</span>
        <span className="font-medium text-slate-300">{label}</span>
        <span>{rightLabel}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all ${accent}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function DualGauge({ rrScore, cylinders }: Props) {
  const hasRr = rrScore != null;
  return (
    <div className="flex gap-4">
      {hasRr ? (
        <Bar
          value={rrScore}
          max={10}
          label={rrScore.toFixed(1)}
          leftLabel="Red 1"
          rightLabel="Green 10"
          accent="bg-gradient-to-r from-red-500 to-moss-500"
        />
      ) : (
        <div className="flex-1 min-w-[120px]">
          <div className="mb-1 flex justify-between text-xs text-slate-500">
            <span>Red 1</span>
            <span className="font-medium text-slate-500">No score</span>
            <span>Green 10</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full w-0" />
          </div>
          <p className="mt-1 text-[10px] text-slate-600">
            Set R/R channel or load a live price to see score.
          </p>
        </div>
      )}
      <Bar
        value={cylinders}
        max={10}
        label={String(cylinders)}
        leftLabel="0 cyl"
        rightLabel="10 cyl"
        accent="bg-gradient-to-r from-slate-500 to-sky-400"
      />
    </div>
  );
}
