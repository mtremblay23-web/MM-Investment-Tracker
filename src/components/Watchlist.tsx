import { useState } from "react";
import type { WatchlistItem, RrChannelConfig } from "../types";
import { dynamicChannelPrices, rrScoreFromPrice } from "../rrCalculator";
import { RrSparkline } from "./RrSparkline";

type Props = {
  items: WatchlistItem[];
  prices: Record<string, number>;
  onAdd: (item: WatchlistItem) => void;
  onRemove: (symbol: string) => void;
  onUpdate: (symbol: string, patch: Partial<WatchlistItem>) => void;
};

const today = new Date().toISOString().slice(0, 10);

const emptyRr: RrChannelConfig = {
  initialGreenPrice: 0,
  initialRedPrice: 0,
  lineCagrPercent: 8,
  baseDate: today,
};

export function Watchlist({
  items,
  prices,
  onAdd,
  onRemove,
  onUpdate,
}: Props) {
  const [newSym, setNewSym] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  const handleAdd = () => {
    const sym = newSym.trim().toUpperCase();
    if (!sym || items.some((i) => i.symbol === sym)) return;
    onAdd({ symbol: sym, rr: { ...emptyRr } });
    setNewSym("");
    setEditing(sym);
  };

  return (
    <div>
      {items.length === 0 && (
        <p className="text-sm text-slate-500">
          No watchlist symbols. Add one below to monitor for buy-zone entries.
        </p>
      )}

      {items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-700 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-2 py-1.5">Symbol</th>
                <th className="px-2 py-1.5 text-right">Price</th>
                <th className="px-2 py-1.5 text-right">R/R</th>
                <th className="px-2 py-1.5">Channel</th>
                <th className="px-2 py-1.5 w-16" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const px = prices[item.symbol];
                const hasChannel =
                  item.rr.initialGreenPrice > 0 && item.rr.initialRedPrice > 0;

                let score: number | null = null;
                let green = 0;
                let red = 0;
                if (hasChannel) {
                  const ch = dynamicChannelPrices(
                    item.rr.initialGreenPrice,
                    item.rr.initialRedPrice,
                    item.rr.lineCagrPercent,
                    item.rr.baseDate
                  );
                  green = ch.green;
                  red = ch.red;
                  if (px != null && px > 0) {
                    score = rrScoreFromPrice(px, green, red);
                  }
                }

                const isEditing = editing === item.symbol;

                return (
                  <tr
                    key={item.symbol}
                    className="border-b border-slate-800/50"
                  >
                    <td className="px-2 py-1.5 font-mono font-medium text-white">
                      {item.symbol}
                      {item.quoteSymbol && (
                        <span className="ml-1 text-[10px] text-slate-500">
                          ({item.quoteSymbol})
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                      {px != null
                        ? `$${px.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        : "—"}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      {score != null ? (
                        <span
                          className={`font-mono ${
                            score >= 7
                              ? "text-emerald-400"
                              : score >= 4
                                ? "text-yellow-300"
                                : "text-red-400"
                          }`}
                        >
                          {score.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      {hasChannel ? (
                        <RrSparkline green={green} red={red} price={px} />
                      ) : (
                        <span className="text-[10px] text-amber-500">
                          set channel
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          className="text-xs text-sky-400 hover:underline"
                          onClick={() =>
                            setEditing(isEditing ? null : item.symbol)
                          }
                        >
                          {isEditing ? "Done" : "Edit"}
                        </button>
                        <button
                          type="button"
                          className="text-xs text-red-400/70 hover:text-red-400"
                          onClick={() => onRemove(item.symbol)}
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Inline edit row */}
      {editing != null && (
        <WatchlistEdit
          item={items.find((i) => i.symbol === editing)!}
          onUpdate={(patch) => onUpdate(editing, patch)}
        />
      )}

      {/* Add new */}
      <div className="mt-3 flex items-center gap-2">
        <input
          type="text"
          placeholder="Add symbol (e.g. AAPL)"
          value={newSym}
          onChange={(e) => setNewSym(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          className="w-36 rounded-lg border border-slate-600 bg-ink-950 px-2 py-1.5 font-mono text-sm text-white placeholder:text-slate-600 outline-none focus:border-moss-500"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!newSym.trim()}
          className="rounded-lg bg-moss-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-moss-500 disabled:opacity-40"
        >
          + Add
        </button>
      </div>
    </div>
  );
}

function WatchlistEdit({
  item,
  onUpdate,
}: {
  item: WatchlistItem;
  onUpdate: (patch: Partial<WatchlistItem>) => void;
}) {
  return (
    <div className="mt-2 rounded-lg border border-slate-700/60 bg-ink-950/60 p-3">
      <p className="text-xs font-medium text-slate-400 mb-2">
        Editing <strong className="text-white">{item.symbol}</strong>
      </p>
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
        <label className="block">
          <span className="text-slate-500">Green $</span>
          <input
            type="number"
            step="any"
            value={item.rr.initialGreenPrice || ""}
            onChange={(e) =>
              onUpdate({
                rr: { ...item.rr, initialGreenPrice: Number(e.target.value) },
              })
            }
            className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 text-sm text-white"
            placeholder="e.g. 5"
          />
        </label>
        <label className="block">
          <span className="text-slate-500">Red $</span>
          <input
            type="number"
            step="any"
            value={item.rr.initialRedPrice || ""}
            onChange={(e) =>
              onUpdate({
                rr: { ...item.rr, initialRedPrice: Number(e.target.value) },
              })
            }
            className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 text-sm text-white"
            placeholder="e.g. 50"
          />
        </label>
        <label className="block">
          <span className="text-slate-500">CAGR %</span>
          <input
            type="number"
            step="0.1"
            value={item.rr.lineCagrPercent}
            onChange={(e) =>
              onUpdate({
                rr: { ...item.rr, lineCagrPercent: Number(e.target.value) },
              })
            }
            className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 text-sm text-white"
          />
        </label>
        <label className="block">
          <span className="text-slate-500">Base date</span>
          <input
            type="date"
            value={item.rr.baseDate}
            onChange={(e) =>
              onUpdate({ rr: { ...item.rr, baseDate: e.target.value } })
            }
            className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 text-sm text-white"
          />
        </label>
        <label className="block">
          <span className="text-slate-500">API symbol</span>
          <input
            type="text"
            placeholder={item.symbol}
            value={item.quoteSymbol ?? ""}
            onChange={(e) =>
              onUpdate({
                quoteSymbol: e.target.value.trim() || null,
              })
            }
            className="mt-1 w-full rounded border border-slate-600 bg-ink-900 px-2 py-1 font-mono text-sm text-white"
          />
        </label>
      </div>
    </div>
  );
}
