import { Fragment, useState } from "react";
import type { PositionRow, StockMeta, CompanyStage } from "../types";
import { HEDGE_SYMBOLS, MONEY_MARKET_SYMBOLS } from "../types";
import { dynamicChannelPrices, rrScoreFromPrice } from "../rrCalculator";
import { fxMultiplier } from "../portfolioTotals";
import { DualGauge } from "./DualGauge";
import { RrSparkline } from "./RrSparkline";
import { quoteSymbolForApi } from "../quoteSymbol";
import type { PriceSource } from "../hooks/useLivePrices";

function isChannelDefault(meta: StockMeta): boolean {
  return (
    meta.rr.initialGreenPrice === 1 &&
    meta.rr.initialRedPrice === 100 &&
    meta.rr.lineCagrPercent === 8
  );
}

type Props = {
  positions: PositionRow[];
  stockMeta: Record<string, StockMeta>;
  prices: Record<string, number>;
  priceSources: Record<string, PriceSource>;
  totalCashUsd: number;
  cadToUsd: number;
  onChangeMeta: (symbol: string, patch: Partial<StockMeta>) => void;
  onRemovePosition: (symbol: string) => void;
};

function posVal(p: PositionRow, px: number | undefined, fx: number): number {
  if (px != null && px > 0) return p.shares * px;
  if (p.marketValue != null && p.marketValue > 0) return p.marketValue * fx;
  return p.shares * p.avgCost * fx;
}

const SOURCE_LABEL: Record<PriceSource, { text: string; cls: string }> = {
  finnhub: { text: "Live", cls: "text-moss-500" },
  yahoo: { text: "Yahoo", cls: "text-sky-500" },
  csv: { text: "CSV", cls: "text-amber-500" },
};

export function StockTable({
  positions,
  stockMeta,
  prices,
  priceSources,
  totalCashUsd,
  cadToUsd,
  onChangeMeta,
  onRemovePosition,
}: Props) {
  const [open, setOpen] = useState<string | null>(null);

  if (positions.length === 0) {
    return (
      <p className="text-sm text-slate-500">No positions yet — import CSV.</p>
    );
  }

  const totalPortfolio =
    positions.reduce((s, p) => {
      const fx = fxMultiplier(p.symbol, stockMeta, cadToUsd);
      return s + posVal(p, prices[p.symbol], fx);
    }, 0) + totalCashUsd;

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700/80">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="border-b border-slate-700 bg-ink-900 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-3 py-2">Symbol</th>
            <th className="px-3 py-2">Type</th>
            <th className="px-3 py-2 text-right">Price</th>
            <th className="px-3 py-2 text-right">Avg Cost</th>
            <th className="px-3 py-2 text-right">Value</th>
            <th className="px-3 py-2 text-right">G/L %</th>
            <th className="px-3 py-2 text-right">% Port</th>
            <th className="px-3 py-2 text-right">R/R</th>
            <th className="px-3 py-2 text-center">Cyl</th>
            <th className="px-3 py-2 w-20" />
          </tr>
        </thead>
        <tbody>
          {positions.map((p) => {
            const sym = p.symbol;
            const meta = stockMeta[sym];
            const fx = fxMultiplier(sym, stockMeta, cadToUsd);
            const isCad = meta?.currency === "CAD";
            const px = prices[sym];
            const livePrice = px != null && px > 0 ? px : null;
            const val = posVal(p, px, fx);
            const bookCostUsd = p.shares * p.avgCost * fx;
            const gainLossPct =
              bookCostUsd > 0 ? ((val - bookCostUsd) / bookCostUsd) * 100 : null;
            const portPct = totalPortfolio > 0 ? (val / totalPortfolio) * 100 : 0;
            const avgCostUsd = p.avgCost * fx;

            let rr: number | null = null;
            let chGreen = 0;
            let chRed = 0;
            if (meta) {
              const ch = dynamicChannelPrices(
                meta.rr.initialGreenPrice,
                meta.rr.initialRedPrice,
                meta.rr.lineCagrPercent,
                meta.rr.baseDate
              );
              chGreen = ch.green;
              chRed = ch.red;
              if (livePrice) rr = rrScoreFromPrice(livePrice, chGreen, chRed);
            }
            const bucket = HEDGE_SYMBOLS.has(sym)
              ? "Hedge"
              : MONEY_MARKET_SYMBOLS.has(sym)
                ? "Money mkt"
                : "Long";
            const long = bucket === "Long";
            const isOpen = open === sym;

            return (
              <Fragment key={sym}>
                <tr className="border-b border-slate-800/80 hover:bg-ink-800/50">
                  <td className="px-3 py-2 font-mono font-medium text-white">
                    <span>{sym}</span>
                    {isCad && (
                      <span className="ml-1.5 rounded bg-amber-800/40 px-1 py-0.5 text-[9px] font-semibold text-amber-400">
                        CAD
                      </span>
                    )}
                    {meta?.quoteSymbol?.trim() && (
                      <span className="mt-0.5 block text-[10px] font-normal normal-case text-slate-500">
                        API: {quoteSymbolForApi(sym, meta.quoteSymbol)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-400">{bucket}</td>

                  <td className="px-3 py-2 text-right font-mono text-slate-200">
                    {livePrice != null ? (
                      <>
                        ${livePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        {priceSources[sym] && (
                          <span className={`mt-0.5 block text-[10px] font-sans ${SOURCE_LABEL[priceSources[sym]].cls}`}>
                            {SOURCE_LABEL[priceSources[sym]].text}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>

                  <td className="px-3 py-2 text-right font-mono text-slate-400">
                    {avgCostUsd > 0 ? (
                      <>
                        ${avgCostUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        {isCad && (
                          <span className="mt-0.5 block text-[10px] text-slate-600">
                            C${p.avgCost.toFixed(2)}
                          </span>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>

                  <td className="px-3 py-2 text-right text-slate-200">
                    ${val.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </td>

                  <td
                    className={`px-3 py-2 text-right font-mono ${
                      gainLossPct != null && gainLossPct >= 0
                        ? "text-moss-400"
                        : "text-red-400"
                    }`}
                  >
                    {gainLossPct != null
                      ? `${gainLossPct >= 0 ? "+" : ""}${gainLossPct.toFixed(1)}%`
                      : "—"}
                  </td>

                  <td className="px-3 py-2 text-right font-mono text-slate-300">
                    {portPct.toFixed(1)}%
                  </td>

                  <td className="px-3 py-2 text-right">
                    <span className="font-mono text-moss-400">
                      {rr != null ? rr.toFixed(2) : "—"}
                    </span>
                    {meta && isChannelDefault(meta) && (
                      <span className="mt-0.5 block text-[10px] text-amber-500/80">
                        placeholder
                      </span>
                    )}
                    {chGreen > 0 && chRed > 0 && (
                      <div className="mt-0.5">
                        <RrSparkline
                          green={chGreen}
                          red={chRed}
                          price={livePrice}
                        />
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2 text-center text-slate-300">
                    {long ? (meta?.executionCylinders ?? "—") : "—"}
                  </td>

                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="text-xs text-sky-400 hover:underline"
                        onClick={() => setOpen(isOpen ? null : sym)}
                      >
                        {isOpen ? "Hide" : "Edit"}
                      </button>
                      <button
                        type="button"
                        className="text-xs text-red-400/70 hover:text-red-400 hover:underline"
                        onClick={() => {
                          if (confirm(`Remove ${sym} from the tracker?`)) {
                            onRemovePosition(sym);
                            if (open === sym) setOpen(null);
                          }
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
                {isOpen && meta && (
                  <tr className="bg-ink-950/80">
                    <td colSpan={10} className="px-3 py-4">
                      {long ? (
                        <LongEditPanel
                          sym={sym}
                          meta={meta}
                          rr={rr}
                          onChangeMeta={onChangeMeta}
                        />
                      ) : (
                        <NonLongEditPanel
                          sym={sym}
                          meta={meta}
                          bucket={bucket}
                          onChangeMeta={onChangeMeta}
                        />
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LongEditPanel({
  sym,
  meta,
  rr,
  onChangeMeta,
}: {
  sym: string;
  meta: StockMeta;
  rr: number | null;
  onChangeMeta: (s: string, p: Partial<StockMeta>) => void;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="text-xs font-medium uppercase text-slate-500">
            10-cylinder overlay
          </p>
          <div className="mt-2">
            <DualGauge rrScore={rr} cylinders={meta.executionCylinders} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            High cylinders + high R/R (near 10) = strong ops, cheap price.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          <QuoteSymbolField sym={sym} meta={meta} onChangeMeta={onChangeMeta} />
          <label className="block">
            <span className="text-slate-500">Company stage</span>
            <select
              value={meta.companyStage}
              onChange={(e) =>
                onChangeMeta(sym, {
                  companyStage: e.target.value as CompanyStage,
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-600 bg-ink-900 px-2 py-1.5 text-sm text-white"
            >
              <option value="wait_time">Unofficial Pick / Wait Time</option>
              <option value="gold_mine">Gold Mine / Official Pick</option>
            </select>
          </label>
          <label className="block">
            <span className="text-slate-500">Execution cylinders (0–10)</span>
            <input
              type="range"
              min={0}
              max={10}
              value={meta.executionCylinders}
              onChange={(e) =>
                onChangeMeta(sym, {
                  executionCylinders: Number(e.target.value),
                })
              }
              className="mt-1 w-full accent-moss-500"
            />
          </label>
          <label className="block">
            <span className="text-slate-500">
              Entry R/R score (for 3-point rule); blank = auto
            </span>
            <input
              type="number"
              step={0.1}
              min={1}
              max={10}
              placeholder="Auto from first sync"
              value={meta.manualEntryRrScore ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                onChangeMeta(sym, {
                  manualEntryRrScore: v === "" ? null : Number(v),
                });
              }}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-ink-900 px-2 py-1.5 text-sm text-white"
            />
          </label>
        </div>
      </div>

      <div className="mt-4 border-t border-slate-800 pt-4">
        <p className="text-xs font-medium uppercase text-slate-500">
          R/R channel (auto daily CAGR)
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Field
            label="Initial green $"
            value={meta.rr.initialGreenPrice}
            onChange={(n) =>
              onChangeMeta(sym, { rr: { ...meta.rr, initialGreenPrice: n } })
            }
          />
          <Field
            label="Initial red $"
            value={meta.rr.initialRedPrice}
            onChange={(n) =>
              onChangeMeta(sym, { rr: { ...meta.rr, initialRedPrice: n } })
            }
          />
          <Field
            label="Line CAGR %"
            value={meta.rr.lineCagrPercent}
            onChange={(n) =>
              onChangeMeta(sym, { rr: { ...meta.rr, lineCagrPercent: n } })
            }
          />
          <label className="block text-xs">
            <span className="text-slate-500">Base date</span>
            <input
              type="date"
              value={meta.rr.baseDate}
              onChange={(e) =>
                onChangeMeta(sym, {
                  rr: { ...meta.rr, baseDate: e.target.value },
                })
              }
              className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 text-sm text-white"
            />
          </label>
        </div>
      </div>
    </>
  );
}

function NonLongEditPanel({
  sym,
  meta,
  bucket,
  onChangeMeta,
}: {
  sym: string;
  meta: StockMeta;
  bucket: string;
  onChangeMeta: (s: string, p: Partial<StockMeta>) => void;
}) {
  return (
    <div className="space-y-3 text-xs">
      <p className="text-sm text-slate-400">
        <strong>{sym}</strong> is classified as <strong>{bucket}</strong>.
        Company stage, cylinders do not apply.
      </p>
      <QuoteSymbolField sym={sym} meta={meta} onChangeMeta={onChangeMeta} />
      <label className="block">
        <span className="text-slate-500">
          Entry R/R score (for profit-taking rules); blank = auto
        </span>
        <input
          type="number"
          step={0.1}
          min={1}
          max={10}
          placeholder="Auto from first sync"
          value={meta.manualEntryRrScore ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            onChangeMeta(sym, {
              manualEntryRrScore: v === "" ? null : Number(v),
            });
          }}
          className="mt-1 w-full max-w-xs rounded-lg border border-slate-600 bg-ink-900 px-2 py-1.5 text-sm text-white"
        />
      </label>
    </div>
  );
}

function QuoteSymbolField({
  sym,
  meta,
  onChangeMeta,
}: {
  sym: string;
  meta: StockMeta;
  onChangeMeta: (s: string, p: Partial<StockMeta>) => void;
}) {
  return (
    <label className="block text-xs">
      <span className="text-slate-500">API quote symbol (Finnhub)</span>
      <input
        type="text"
        placeholder={`Default: ${sym}`}
        value={meta.quoteSymbol ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onChangeMeta(sym, { quoteSymbol: v === "" ? null : v });
        }}
        className="mt-1 w-full rounded-lg border border-slate-600 bg-ink-900 px-2 py-1.5 font-mono text-sm text-white placeholder:text-slate-600"
      />
      <span className="mt-1 block text-[11px] text-slate-600">
        Leave blank to use your holding ticker.
      </span>
    </label>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block text-xs">
      <span className="text-slate-500">{label}</span>
      <input
        type="number"
        step="any"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 text-sm text-white"
      />
    </label>
  );
}
