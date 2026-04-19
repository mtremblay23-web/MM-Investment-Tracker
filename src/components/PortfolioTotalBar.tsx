import type { Slice } from "./AllocationChart";

type Props = {
  slices: Slice[];
  cashUsd: number;
  cashCadNative: number;
  cadToUsd: number;
};

export function PortfolioTotalBar({
  slices,
  cashUsd,
  cashCadNative,
  cadToUsd,
}: Props) {
  const totalUsd = slices.reduce((s, d) => s + d.value, 0);
  if (totalUsd <= 0) return null;

  const usdToCad = cadToUsd > 0 ? 1 / cadToUsd : 0;
  const totalCad = totalUsd * usdToCad;
  const cashCadInUsd = cadToUsd > 0 ? cashCadNative * cadToUsd : 0;

  return (
    <div className="mt-4 rounded-lg border border-slate-700/80 bg-ink-950/60 p-3">
      {/* Line items */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        {slices
          .filter((s) => s.value > 0)
          .map((s) => {
            const isCash = s.name === "Cash";
            return (
              <div key={s.name} className="col-span-2">
                <div className="flex justify-between">
                  <dt className="text-slate-500">{s.name}</dt>
                  <dd className="font-mono text-slate-300">{fmtUsd(s.value)}</dd>
                </div>
                {isCash && (cashUsd > 0 || cashCadNative > 0) && (
                  <div className="ml-3 mt-0.5 space-y-0.5 text-[11px] text-slate-500">
                    {cashUsd > 0 && (
                      <div className="flex justify-between">
                        <span>USD</span>
                        <span className="font-mono">{fmtUsd(cashUsd)}</span>
                      </div>
                    )}
                    {cashCadNative > 0 && (
                      <div className="flex justify-between">
                        <span>CAD</span>
                        <span className="font-mono">
                          C{fmtUsd(cashCadNative)}
                          <span className="text-slate-600">
                            {" "}≈ {fmtUsd(cashCadInUsd)}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
      </dl>

      {/* Totals */}
      <div className="mt-2 border-t border-slate-700/60 pt-2 space-y-0.5">
        <div className="flex justify-between text-sm">
          <span className="font-medium text-white">Total (USD)</span>
          <span className="font-mono font-semibold text-emerald-400">
            {fmtUsd(totalUsd)}
          </span>
        </div>
        {usdToCad > 0 && (
          <div className="flex justify-between text-sm">
            <span className="font-medium text-white">Total (CAD)</span>
            <span className="font-mono font-semibold text-sky-400">
              C{fmtUsd(totalCad)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function fmtUsd(n: number): string {
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}
