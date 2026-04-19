import type { TrackerAlert, AlertSeverity } from "../alertsEngine";

const SEVERITY_ORDER: Record<AlertSeverity, number> = {
  sell: 0,
  warning: 1,
  buy: 2,
  info: 3,
};

const compactStyles: Record<AlertSeverity, string> = {
  info: "border-slate-600 bg-slate-800/40",
  warning: "border-amber-600/60 bg-amber-950/30",
  sell: "border-red-600/60 bg-red-950/30",
  buy: "border-moss-600/60 bg-emerald-950/30",
};

const heroLeftBorder: Record<AlertSeverity, string> = {
  sell: "border-l-red-500",
  warning: "border-l-amber-500",
  buy: "border-l-moss-500",
  info: "border-l-slate-500",
};

type Props = { alerts: TrackerAlert[] };

export function AlertsPanel({ alerts }: Props) {
  if (alerts.length === 0) {
    return (
      <div className="rounded-xl border border-slate-700/60 bg-ink-900/50 p-4 text-sm text-slate-500">
        No active alerts. Upload positions and set macro inputs to populate the
        engine.
      </div>
    );
  }

  const sorted = [...alerts].sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  const [hero, ...rest] = sorted;

  return (
    <div className="space-y-2">
      <h2 className="font-display text-lg font-semibold text-white">
        Alerts &amp; rules engine
      </h2>

      {/* Top-priority alert displayed prominently */}
      <div
        className={`rounded-lg border border-l-4 ${heroLeftBorder[hero.severity]} ${compactStyles[hero.severity]} px-4 py-3`}
      >
        <div className="flex items-center gap-2">
          <span className="text-base font-bold text-white">{hero.title}</span>
          {hero.symbol && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-300">
              {hero.symbol}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-300">{hero.detail}</p>
      </div>

      {/* Remaining alerts in compact list */}
      {rest.length > 0 && (
        <ul className="space-y-2">
          {rest.map((a) => (
            <li
              key={a.id}
              className={`rounded-lg border px-3 py-2 text-sm ${compactStyles[a.severity]}`}
            >
              <span className="font-medium text-white">{a.title}</span>
              {a.symbol && (
                <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-300">
                  {a.symbol}
                </span>
              )}
              <p className="mt-1 text-slate-400">{a.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
