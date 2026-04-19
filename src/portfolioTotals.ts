import type { PositionRow, StockMeta } from "./types";
import { HEDGE_SYMBOLS, MONEY_MARKET_SYMBOLS } from "./types";

/** FX multiplier to convert a position's native values to USD. */
export function fxMultiplier(
  symbol: string,
  stockMeta: Record<string, StockMeta>,
  cadToUsd: number
): number {
  const cur = stockMeta[symbol]?.currency;
  if (cur === "CAD") return cadToUsd;
  return 1;
}

/**
 * USD value of a position.
 * `livePrice` is expected to already be in USD (converted by useLivePrices).
 * Book fallback (avgCost) is converted using `fx`.
 */
export function positionDollar(
  p: Pick<PositionRow, "shares" | "avgCost" | "marketValue">,
  livePrice?: number,
  fx = 1
): number {
  if (livePrice != null && livePrice > 0) return p.shares * livePrice;
  return p.shares * p.avgCost * fx;
}

/** Long equity book (excludes RWM/SH and USFR/BOXX). */
export function longHedgeTotals(
  positions: PositionRow[],
  prices: Record<string, number>,
  stockMeta: Record<string, StockMeta> = {},
  cadToUsd = 1
): { longValue: number; hedgeValue: number } {
  let longValue = 0;
  let hedgeValue = 0;
  for (const p of positions) {
    const fx = fxMultiplier(p.symbol, stockMeta, cadToUsd);
    const v = positionDollar(p, prices[p.symbol], fx);
    if (HEDGE_SYMBOLS.has(p.symbol)) hedgeValue += v;
    else if (!MONEY_MARKET_SYMBOLS.has(p.symbol)) longValue += v;
  }
  return { longValue, hedgeValue };
}

/** Hedge notionals as % of long book (0–∞). */
export function hedgePercentOfLong(
  longValue: number,
  hedgeValue: number
): number | null {
  if (longValue <= 0) return null;
  return (hedgeValue / longValue) * 100;
}
