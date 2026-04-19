import { useState } from "react";
import type { RrChannelConfig, StockMeta } from "../types";

type WizardRow = {
  symbol: string;
  greenPrice: string;
  redPrice: string;
  cagrPercent: string;
  baseDate: string;
};

type Props = {
  symbols: string[];
  existingMeta: Record<string, StockMeta>;
  onApply: (updates: Record<string, Partial<RrChannelConfig>>) => void;
  onDismiss: () => void;
};

const today = new Date().toISOString().slice(0, 10);

function isDefault(meta: StockMeta | undefined): boolean {
  if (!meta) return true;
  return (
    meta.rr.initialGreenPrice === 1 &&
    meta.rr.initialRedPrice === 100 &&
    meta.rr.lineCagrPercent === 8
  );
}

export function RrSetupWizard({
  symbols,
  existingMeta,
  onApply,
  onDismiss,
}: Props) {
  const needSetup = symbols.filter((s) => isDefault(existingMeta[s]));

  const [rows, setRows] = useState<WizardRow[]>(() =>
    needSetup.map((symbol) => ({
      symbol,
      greenPrice: "",
      redPrice: "",
      cagrPercent: "8",
      baseDate: today,
    }))
  );

  if (needSetup.length === 0) return null;

  const updateRow = (i: number, patch: Partial<WizardRow>) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const handleApply = () => {
    const updates: Record<string, Partial<RrChannelConfig>> = {};
    for (const r of rows) {
      const g = Number(r.greenPrice);
      const rd = Number(r.redPrice);
      if (!Number.isFinite(g) || g <= 0) continue;
      if (!Number.isFinite(rd) || rd <= 0) continue;
      if (g >= rd) continue;
      updates[r.symbol] = {
        initialGreenPrice: g,
        initialRedPrice: rd,
        lineCagrPercent: Number(r.cagrPercent) || 8,
        baseDate: r.baseDate || today,
      };
    }
    onApply(updates);
  };

  const filledCount = rows.filter((r) => {
    const g = Number(r.greenPrice);
    const rd = Number(r.redPrice);
    return g > 0 && rd > 0 && g < rd;
  }).length;

  return (
    <div className="rounded-xl border border-sky-700/60 bg-sky-950/30 p-4">
      <h2 className="font-display text-lg font-semibold text-white">
        Set up R/R channels
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        These positions still have <strong>placeholder</strong> channel values.
        Fill in each stock's <strong>Green line</strong> (cheap / buy),{" "}
        <strong>Red line</strong> (expensive / sell), and{" "}
        <strong>CAGR %</strong> (how both lines grow per year). Base date = the
        date those prices apply. You can always edit them later per stock.
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Skip any row you're not ready for — it keeps the default until you edit
        it.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-slate-700 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-2 py-1.5">Symbol</th>
              <th className="px-2 py-1.5">Green $ (bottom)</th>
              <th className="px-2 py-1.5">Red $ (top)</th>
              <th className="px-2 py-1.5">CAGR %</th>
              <th className="px-2 py-1.5">Base date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.symbol} className="border-b border-slate-800/50">
                <td className="px-2 py-1.5 font-mono font-medium text-white">
                  {r.symbol}
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="number"
                    step="any"
                    min={0}
                    placeholder="e.g. 2.50"
                    value={r.greenPrice}
                    onChange={(e) =>
                      updateRow(i, { greenPrice: e.target.value })
                    }
                    className="w-full rounded border border-slate-600 bg-ink-950 px-2 py-1 text-sm text-white placeholder:text-slate-600"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="number"
                    step="any"
                    min={0}
                    placeholder="e.g. 25.00"
                    value={r.redPrice}
                    onChange={(e) =>
                      updateRow(i, { redPrice: e.target.value })
                    }
                    className="w-full rounded border border-slate-600 bg-ink-950 px-2 py-1 text-sm text-white placeholder:text-slate-600"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="number"
                    step="0.1"
                    value={r.cagrPercent}
                    onChange={(e) =>
                      updateRow(i, { cagrPercent: e.target.value })
                    }
                    className="w-24 rounded border border-slate-600 bg-ink-950 px-2 py-1 text-sm text-white"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <input
                    type="date"
                    value={r.baseDate}
                    onChange={(e) =>
                      updateRow(i, { baseDate: e.target.value })
                    }
                    className="rounded border border-slate-600 bg-ink-950 px-2 py-1 text-sm text-white"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleApply}
          disabled={filledCount === 0}
          className="rounded-lg bg-moss-600 px-4 py-2 text-sm font-medium text-white hover:bg-moss-500 disabled:opacity-40"
        >
          Save {filledCount > 0 ? `(${filledCount} ready)` : "channels"}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-400 hover:text-white"
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}
