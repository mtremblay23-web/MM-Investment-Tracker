import { hedgePercentOfLong } from "../portfolioTotals";

type Props = {
  longValue: number;
  hedgeValue: number;
};

export function HedgeLongSnapshot({ longValue, hedgeValue }: Props) {
  const pct = hedgePercentOfLong(longValue, hedgeValue);
  const longPerHedge =
    hedgeValue > 0 ? longValue / hedgeValue : null;

  return (
    <div className="mt-4 rounded-lg border border-slate-700/90 bg-ink-950/70 p-4">
      <h3 className="text-sm font-semibold text-white">
        Hedge vs long (RWM / SH vs equity longs)
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        Long = all holdings except hedges and money-market ETFs (USFR/BOXX).
        Hedge % = hedge dollars ÷ long dollars.
      </p>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex justify-between gap-2 border-b border-slate-800/80 pb-2 sm:border-0 sm:pb-0">
          <dt className="text-slate-500">Long book</dt>
          <dd className="font-mono text-slate-200">
            {formatUsd(longValue)}
          </dd>
        </div>
        <div className="flex justify-between gap-2 border-b border-slate-800/80 pb-2 sm:border-0 sm:pb-0">
          <dt className="text-slate-500">Hedges (RWM + SH)</dt>
          <dd className="font-mono text-rose-300/90">
            {formatUsd(hedgeValue)}
          </dd>
        </div>
      </dl>

      <div className="mt-4 space-y-2 border-t border-slate-800 pt-3 text-sm">
        {longValue <= 0 && hedgeValue <= 0 && (
          <p className="text-slate-500">
            Import positions to see hedge vs long.
          </p>
        )}
        {longValue <= 0 && hedgeValue > 0 && (
          <p className="text-amber-400/90">
            Long book is $0 — hedge % vs longs is not defined. Add equity
            positions or check your CSV.
          </p>
        )}
        {longValue > 0 && (
          <>
            <p className="text-white">
              <span className="text-slate-400">Hedge position (vs longs):</span>{" "}
              <span className="font-mono text-lg font-semibold text-moss-400">
                {pct != null ? `${pct.toFixed(1)}%` : "—"}
              </span>
              <span className="ml-2 text-xs text-slate-500">
                of long exposure
              </span>
            </p>
            {hedgeValue <= 0 ? (
              <p className="text-xs text-slate-500">
                No RWM/SH in the file — hedge is 0% of longs.
              </p>
            ) : (
              <p className="text-slate-400">
                <span className="text-slate-500">Long : hedge ratio:</span>{" "}
                <span className="font-mono text-slate-200">
                  {longPerHedge != null
                    ? `${formatCompact(longValue)} : ${formatCompact(hedgeValue)}`
                    : "—"}
                </span>
                {longPerHedge != null && longPerHedge > 0 && (
                  <span className="ml-2 text-xs text-slate-500">
                    (~{longPerHedge.toFixed(2)}× long per $1 hedge)
                  </span>
                )}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function formatUsd(n: number): string {
  if (n === 0) return "$0";
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function formatCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toFixed(0);
}
