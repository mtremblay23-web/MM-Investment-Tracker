import { useEffect, useState } from "react";
import type { MarketAlertLevel } from "../types";
import { fetchFearGreed, type FearGreedData } from "../api/fearGreed";
import { FearGreedDial } from "./FearGreedDial";

type Props = {
  marketAlert: MarketAlertLevel;
  onMarketAlert: (v: MarketAlertLevel) => void;
  fearGreed: number | null;
  onFearGreed: (v: number | null) => void;
};

const levels: {
  id: MarketAlertLevel;
  label: string;
  hint: string;
  activeClasses: string;
}[] = [
  {
    id: "green",
    label: "Green",
    hint: "Indices cheap vs valuation lines — full offense",
    activeClasses: "border-emerald-500 bg-emerald-600/20 text-emerald-400",
  },
  {
    id: "yellow",
    label: "Yellow",
    hint: "At top of channels — purge speculatives, fund hedges",
    activeClasses: "border-yellow-500 bg-yellow-600/20 text-yellow-300",
  },
  {
    id: "orange",
    label: "Orange",
    hint: "Sell all but best Gold Mines, match hedges dollar-for-dollar",
    activeClasses: "border-orange-500 bg-orange-600/20 text-orange-400",
  },
  {
    id: "red",
    label: "Red",
    hint: "Liquidate ALL longs, go 100% short/hedge — generational crash",
    activeClasses: "border-red-500 bg-red-600/20 text-red-400",
  },
];

export function MacroDashboard({
  marketAlert,
  onMarketAlert,
  fearGreed,
  onFearGreed,
}: Props) {
  const [fgAuto, setFgAuto] = useState<FearGreedData | null>(null);
  const [fgLoading, setFgLoading] = useState(false);
  const [fgError, setFgError] = useState<string | null>(null);

  const doFetchFg = async () => {
    setFgLoading(true);
    setFgError(null);
    const data = await fetchFearGreed();
    if (data) {
      setFgAuto(data);
      onFearGreed(data.score);
    } else {
      setFgError("Could not fetch — enter manually or try again.");
    }
    setFgLoading(false);
  };

  useEffect(() => {
    void doFetchFg();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayFg = fearGreed ?? fgAuto?.score ?? null;

  return (
    <div className="rounded-xl border border-slate-700/80 bg-ink-900/80 p-4">
      <h2 className="font-display text-lg font-semibold text-white">
        Macro dashboard
      </h2>

      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Market alert level
          </p>
          <div className="mt-2 flex flex-col gap-2">
            {levels.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onMarketAlert(l.id)}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                  marketAlert === l.id
                    ? l.activeClasses
                    : "border-slate-600 bg-ink-950 text-slate-300 hover:border-slate-500"
                }`}
              >
                <span className="font-medium">{l.label}</span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {l.hint}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            CNN Fear &amp; Greed Index
          </p>
          <div className="mt-2">
            <FearGreedDial value={displayFg} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={doFetchFg}
              disabled={fgLoading}
              className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs text-white hover:bg-slate-600 disabled:opacity-40"
            >
              {fgLoading ? "Fetching…" : "Refresh"}
            </button>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              placeholder="Manual"
              value={fearGreed ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "") onFearGreed(null);
                else {
                  const n = Number(v);
                  if (Number.isFinite(n))
                    onFearGreed(Math.min(100, Math.max(0, n)));
                }
              }}
              className="w-20 rounded-lg border border-slate-600 bg-ink-950 px-2 py-1.5 text-sm text-white outline-none focus:border-moss-500"
            />
            {fgAuto && (
              <span className="text-[10px] text-slate-600">auto-fetched</span>
            )}
          </div>
          {fgError && (
            <p className="mt-1 text-xs text-amber-400">{fgError}</p>
          )}
        </div>
      </div>
    </div>
  );
}
