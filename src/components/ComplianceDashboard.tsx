import { useMemo } from "react";
import type { TrackerAlert } from "../alertsEngine";
import type { PositionRow, StockMeta } from "../types";
import { HEDGE_SYMBOLS, MONEY_MARKET_SYMBOLS } from "../types";
import { dynamicChannelPrices, rrScoreFromPrice } from "../rrCalculator";
import { fxMultiplier } from "../portfolioTotals";

type Props = {
  alerts: TrackerAlert[];
  positions: PositionRow[];
  stockMeta: Record<string, StockMeta>;
  prices: Record<string, number>;
  cadToUsd: number;
};

const SIZING_ALERT_PREFIXES = [
  "cap-gold-",
  "spec-cap-",
  "spec-soft-",
  "purge-",
  "orange-trim-",
  "red-exit-",
];

function hasSizingAlert(sym: string, alerts: TrackerAlert[]): boolean {
  return alerts.some(
    (a) =>
      a.symbol === sym &&
      SIZING_ALERT_PREFIXES.some((pfx) => a.id.startsWith(pfx)),
  );
}

function positionValue(
  p: PositionRow,
  livePrice: number | undefined,
  fx: number,
): number {
  if (livePrice != null && livePrice > 0) return p.shares * livePrice;
  return p.shares * p.avgCost * fx;
}

export function ComplianceDashboard({
  alerts,
  positions,
  stockMeta,
  prices,
  cadToUsd,
}: Props) {
  const { longItems, macroItems } = useMemo(() => {
    let total = 0;
    let mmVal = 0;
    let longVal = 0;
    let hedgeVal = 0;

    for (const p of positions) {
      const fx = fxMultiplier(p.symbol, stockMeta, cadToUsd);
      const v = positionValue(p, prices[p.symbol], fx);
      total += v;
      if (MONEY_MARKET_SYMBOLS.has(p.symbol)) mmVal += v;
      else if (HEDGE_SYMBOLS.has(p.symbol)) hedgeVal += v;
      else longVal += v;
    }
    if (total <= 0) total = 1;

    const longs = positions.filter(
      (p) => !HEDGE_SYMBOLS.has(p.symbol) && !MONEY_MARKET_SYMBOLS.has(p.symbol),
    );

    const items = longs.map((p) => {
      const meta = stockMeta[p.symbol];
      const fx = fxMultiplier(p.symbol, stockMeta, cadToUsd);
      const v = positionValue(p, prices[p.symbol], fx);
      const pct = (v / total) * 100;

      let maxPct: number;
      if (!meta) {
        maxPct = 4;
      } else if (meta.companyStage === "gold_mine") {
        const px = prices[p.symbol];
        let score: number | null = null;
        if (px != null && px > 0) {
          const { green, red } = dynamicChannelPrices(
            meta.rr.initialGreenPrice,
            meta.rr.initialRedPrice,
            meta.rr.lineCagrPercent,
            meta.rr.baseDate,
          );
          score = rrScoreFromPrice(px, green, red);
        }
        maxPct = score != null ? Math.min(score, 10) : 10;
      } else {
        maxPct = 4;
      }

      const compliant = !hasSizingAlert(p.symbol, alerts);

      return { symbol: p.symbol, pct, maxPct, compliant };
    });

    const macros: { label: string; compliant: boolean; detail: string }[] = [];

    const dangerousAlerts = new Set(["yellow", "orange", "red"]);
    const cashLowAlert = alerts.find((a) => a.id === "cash-low");
    if (cashLowAlert) {
      macros.push({
        label: "Cash + MM ≥ 50%",
        compliant: false,
        detail: cashLowAlert.detail,
      });
    } else if (
      dangerousAlerts.has(
        alerts.find((a) => a.id.startsWith("purge-"))?.id
          ? "yellow"
          : "",
      )
    ) {
      // no-op: only show if relevant
    }

    const hasDangerousAlert = alerts.some(
      (a) =>
        a.id === "cash-low" ||
        a.id.startsWith("purge-") ||
        a.id === "red-protocol" ||
        a.id === "orange-hedge" ||
        a.id === "orange-hedge-low",
    );

    if (!cashLowAlert && hasDangerousAlert) {
      macros.push({
        label: "Cash + MM ≥ 50%",
        compliant: true,
        detail: "Cash and money market holdings meet the 50% threshold.",
      });
    }

    const orangeHedgeAlert = alerts.find(
      (a) => a.id === "orange-hedge-low" || a.id === "orange-hedge",
    );
    if (orangeHedgeAlert) {
      const hedgesMatch = !alerts.some((a) => a.id === "orange-hedge-low");
      macros.push({
        label: "Hedges ≥ longs (orange)",
        compliant: hedgesMatch,
        detail: hedgesMatch
          ? "Hedge value matches or exceeds long exposure."
          : orangeHedgeAlert.detail,
      });
    }

    return { longItems: items, macroItems: macros, totalPortfolio: total };
  }, [alerts, positions, stockMeta, prices, cadToUsd]);

  const allItems = [
    ...longItems.map((i) => i.compliant),
    ...macroItems.map((i) => i.compliant),
  ];
  const compliantCount = allItems.filter(Boolean).length;
  const totalCount = allItems.length;
  const pct = totalCount > 0 ? (compliantCount / totalCount) * 100 : 100;

  const barColor =
    pct >= 100
      ? "bg-moss-500"
      : pct >= 50
        ? "bg-amber-500"
        : "bg-red-500";

  const barTextColor =
    pct >= 100
      ? "text-moss-400"
      : pct >= 50
        ? "text-amber-400"
        : "text-red-400";

  if (longItems.length === 0 && macroItems.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <h2 className="font-display text-lg font-semibold text-white">
        Compliance
      </h2>

      {/* Summary bar */}
      <div className="rounded-lg border border-slate-700/60 bg-ink-900/50 p-3">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className={barTextColor}>
            {compliantCount} of {totalCount} positions compliant
          </span>
          <span className={barTextColor}>{pct.toFixed(0)}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Position compliance rows */}
      <div className="space-y-1">
        {longItems.map((item) => (
          <div
            key={item.symbol}
            className="flex items-center justify-between rounded-lg border border-slate-700/60 bg-ink-900/50 px-3 py-2 text-sm"
          >
            <div className="flex items-center gap-2">
              {item.compliant ? (
                <span className="text-moss-400">✓</span>
              ) : (
                <span className="text-red-400">✗</span>
              )}
              <span className="font-medium text-white">{item.symbol}</span>
            </div>
            <span className="text-slate-400">
              {item.pct.toFixed(1)}% / {item.maxPct.toFixed(1)}% max
            </span>
          </div>
        ))}
      </div>

      {/* Macro compliance */}
      {macroItems.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Macro compliance
          </h3>
          {macroItems.map((m) => (
            <div
              key={m.label}
              className="flex items-center justify-between rounded-lg border border-slate-700/60 bg-ink-900/50 px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2">
                {m.compliant ? (
                  <span className="text-moss-400">✓</span>
                ) : (
                  <span className="text-red-400">✗</span>
                )}
                <span className="font-medium text-white">{m.label}</span>
              </div>
              <span className="max-w-xs truncate text-slate-400">
                {m.compliant ? "OK" : "Violation"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
