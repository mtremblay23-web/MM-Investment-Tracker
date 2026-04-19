import { useState, useMemo } from "react";
import type { PositionRow, StockMeta, CompanyStage } from "../types";
import { dynamicChannelPrices, rrScoreFromPrice } from "../rrCalculator";

type Props = {
  positions: PositionRow[];
  stockMeta: Record<string, StockMeta>;
  prices: Record<string, number>;
  totalPortfolioValue: number;
};

const STAGE_OPTIONS: { value: CompanyStage; label: string }[] = [
  { value: "gold_mine", label: "Gold Mine / Official Pick" },
  { value: "wait_time", label: "Unofficial Pick / Wait Time" },
];

export function PositionCalculator({
  positions,
  stockMeta,
  prices,
  totalPortfolioValue,
}: Props) {
  const [open, setOpen] = useState(false);
  const [symbol, setSymbol] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [scoreInput, setScoreInput] = useState("");
  const [stage, setStage] = useState<CompanyStage>("gold_mine");

  const meta = stockMeta[symbol.toUpperCase()];

  const resolvedPrice = useMemo(() => {
    if (priceInput !== "") return parseFloat(priceInput) || 0;
    return prices[symbol.toUpperCase()] ?? 0;
  }, [priceInput, prices, symbol]);

  const resolvedScore = useMemo(() => {
    if (scoreInput !== "") return parseFloat(scoreInput) || null;
    if (!meta || resolvedPrice <= 0) return null;
    const { green, red } = dynamicChannelPrices(
      meta.rr.initialGreenPrice,
      meta.rr.initialRedPrice,
      meta.rr.lineCagrPercent,
      meta.rr.baseDate,
    );
    return rrScoreFromPrice(resolvedPrice, green, red);
  }, [scoreInput, meta, resolvedPrice]);

  const resolvedStage: CompanyStage = meta ? meta.companyStage : stage;

  const maxPct =
    resolvedStage === "gold_mine"
      ? resolvedScore != null
        ? Math.min(resolvedScore, 10)
        : 10
      : 4;

  const maxDollar = (totalPortfolioValue * maxPct) / 100;
  const maxShares = resolvedPrice > 0 ? Math.floor(maxDollar / resolvedPrice) : 0;

  const currentHolding = positions.find(
    (p) => p.symbol.toUpperCase() === symbol.toUpperCase(),
  );

  return (
    <div className="rounded-xl border border-slate-700/60 bg-ink-900/50">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <h2 className="font-display text-lg font-semibold text-white">
          Position Calculator
        </h2>
        <span className="text-slate-400">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-700/60 px-4 pb-4 pt-3">
          {/* Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Symbol
              </label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. AAPL"
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-moss-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Price{prices[symbol] ? " (auto)" : ""}
              </label>
              <input
                type="number"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder={
                  prices[symbol] ? `$${prices[symbol].toFixed(2)}` : "0.00"
                }
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-moss-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                R/R Score{meta ? " (auto)" : ""}
              </label>
              <input
                type="number"
                value={scoreInput}
                onChange={(e) => setScoreInput(e.target.value)}
                placeholder={
                  resolvedScore != null ? resolvedScore.toFixed(2) : "1–10"
                }
                min="1"
                max="10"
                step="0.1"
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-moss-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Company Stage{meta ? " (from meta)" : ""}
              </label>
              <select
                value={resolvedStage}
                onChange={(e) => setStage(e.target.value as CompanyStage)}
                disabled={!!meta}
                className="w-full rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-white focus:border-moss-500 focus:outline-none disabled:opacity-60"
              >
                {STAGE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Results */}
          {resolvedPrice > 0 && (
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-700/60 bg-slate-800/50 p-3">
              <div>
                <div className="text-xs text-slate-400">Max %</div>
                <div className="text-lg font-semibold text-moss-400">
                  {maxPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Max $</div>
                <div className="text-lg font-semibold text-white">
                  ${maxDollar.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Max shares</div>
                <div className="text-lg font-semibold text-white">
                  {maxShares.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* Current holdings */}
          {currentHolding && (
            <div className="rounded-lg border border-slate-700/60 bg-slate-800/50 p-3 text-sm">
              <span className="text-slate-400">Current holdings:</span>{" "}
              <span className="font-medium text-white">
                {currentHolding.shares.toLocaleString()} shares
              </span>
              <span className="text-slate-500">
                {" "}@ ${currentHolding.avgCost.toFixed(2)} avg
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
