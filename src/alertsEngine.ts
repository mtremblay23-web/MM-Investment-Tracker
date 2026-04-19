import type { AppState, PositionRow, StockMeta } from "./types";
import { HEDGE_SYMBOLS, MONEY_MARKET_SYMBOLS } from "./types";
import { rrScoreFromPrice, dynamicChannelPrices } from "./rrCalculator";
import { hedgePercentOfLong, longHedgeTotals } from "./portfolioTotals";

export type AlertSeverity = "info" | "warning" | "sell" | "buy";

export interface TrackerAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  symbol?: string;
}

function positionValue(p: PositionRow, livePrice?: number): number {
  if (p.marketValue != null && p.marketValue > 0) return p.marketValue;
  const px = livePrice ?? p.avgCost;
  return p.shares * px;
}

function totalPortfolioValue(
  positions: PositionRow[],
  cash: number,
  prices: Record<string, number>
): number {
  let t = cash;
  for (const p of positions) {
    t += positionValue(p, prices[p.symbol]);
  }
  return t || 1;
}

function metaScore(
  m: StockMeta,
  currentPrice: number | undefined
): number | null {
  if (currentPrice == null || currentPrice <= 0) return null;
  const { green, red } = dynamicChannelPrices(
    m.rr.initialGreenPrice,
    m.rr.initialRedPrice,
    m.rr.lineCagrPercent,
    m.rr.baseDate
  );
  return rrScoreFromPrice(currentPrice, green, red);
}

function isLong(sym: string): boolean {
  return !HEDGE_SYMBOLS.has(sym) && !MONEY_MARKET_SYMBOLS.has(sym);
}

const dangerousAlerts = new Set(["yellow", "orange", "red"]);

export function computeAlerts(
  state: AppState,
  prices: Record<string, number>
): TrackerAlert[] {
  const alerts: TrackerAlert[] = [];
  const cashCadInUsd =
    state.cadToUsd > 0 ? (state.cashCad ?? 0) * state.cadToUsd : 0;
  const totalCash = (state.cashUsd ?? 0) + cashCadInUsd;
  const total = totalPortfolioValue(state.positions, totalCash, prices);
  const alert = state.marketAlert;

  const { longValue: longVal, hedgeValue: hedgeVal } = longHedgeTotals(
    state.positions,
    prices,
    state.stockMeta,
    state.cadToUsd
  );

  let mmVal = 0;
  for (const p of state.positions) {
    if (MONEY_MARKET_SYMBOLS.has(p.symbol)) {
      mmVal += positionValue(p, prices[p.symbol]);
    }
  }

  const cashAndMmPct = total > 0 ? ((totalCash + mmVal) / total) * 100 : 0;

  // ═══════════════════════════════════════════════════════════
  // PER-POSITION ALERTS
  // ═══════════════════════════════════════════════════════════
  for (const p of state.positions) {
    const sym = p.symbol;
    const meta = state.stockMeta[sym];
    if (!meta) continue;
    const px = prices[sym];
    const val = positionValue(p, px);
    const pct = (val / total) * 100;
    const score = metaScore(meta, px);
    const long = isLong(sym);

    // ── Position-sizing alerts: ONLY for longs ──
    if (long) {
      if (meta.companyStage === "gold_mine") {
        // Gold Mine/Official Pick: max = R/R score % (ceiling 10%)
        const maxPct = score != null ? Math.min(score, 10) : 10;
        if (pct > maxPct) {
          alerts.push({
            id: `cap-gold-${sym}`,
            severity: "warning",
            title: `Position size — ${sym}`,
            detail: `Official Pick at ~${pct.toFixed(1)}% of portfolio. R/R score ${score?.toFixed(1) ?? "n/a"} allows up to ~${maxPct.toFixed(0)}%.`,
            symbol: sym,
          });
        }
      }

      if (meta.companyStage === "wait_time") {
        // Unofficial Pick/Wait Time: hard cap at 4%
        if (pct > 4) {
          alerts.push({
            id: `spec-cap-${sym}`,
            severity: "warning",
            title: `Unofficial Pick cap — ${sym}`,
            detail: `Unofficial Pick at ~${pct.toFixed(1)}% (max 4%).`,
            symbol: sym,
          });
        } else if (pct > 3) {
          alerts.push({
            id: `spec-soft-${sym}`,
            severity: "info",
            title: `Position size — ${sym}`,
            detail: `Unofficial Pick at ~${pct.toFixed(1)}%. Approaching 4% cap.`,
            symbol: sym,
          });
        }
      }
    }

    // ── Alert-level purge rules ──
    if (long && dangerousAlerts.has(alert) && meta.companyStage === "wait_time") {
      alerts.push({
        id: `purge-${sym}`,
        severity: "sell",
        title: `${capitalize(alert)} Alert purge — ${sym}`,
        detail:
          "Unofficial Pick: SELL under elevated alert protocol. No unofficial positions during yellow/orange/red.",
        symbol: sym,
      });
    }

    // Orange: sell almost everything except absolute favorites
    if (long && alert === "orange" && meta.companyStage === "gold_mine" && (score == null || score < 9)) {
      alerts.push({
        id: `orange-trim-${sym}`,
        severity: "sell",
        title: `Orange Alert trim — ${sym}`,
        detail: `Orange Alert: sell all but exceptional-value Official Picks (score ≥9). Current score: ${score?.toFixed(1) ?? "n/a"}.`,
        symbol: sym,
      });
    }

    // Red: liquidate ALL longs
    if (long && alert === "red") {
      alerts.push({
        id: `red-exit-${sym}`,
        severity: "sell",
        title: `Red Alert — liquidate ${sym}`,
        detail: "Red Alert: sell all long positions and go 100% short/hedge per methodology.",
        symbol: sym,
      });
    }

    // ── R/R 3-Point Rule & Red Line (skip money market) ──
    const isMM = MONEY_MARKET_SYMBOLS.has(sym);
    const entry =
      meta.manualEntryRrScore ?? meta.entryRrScore ?? score ?? undefined;
    if (!isMM && score != null && entry != null) {
      const up = entry - score; // positive = price moved toward Red

      if (up >= 3 && up < 6) {
        alerts.push({
          id: `profit1-${sym}`,
          severity: "warning",
          title: `3-Point Rule (1st trim) — ${sym}`,
          detail: `R/R fell ~${up.toFixed(1)} pts from entry ${entry.toFixed(1)}→${score.toFixed(1)}. Consider selling 20–25%.`,
          symbol: sym,
        });
      }
      if (up >= 6) {
        alerts.push({
          id: `profit2-${sym}`,
          severity: "warning",
          title: `3-Point Rule (2nd trim) — ${sym}`,
          detail: `R/R fell ~${up.toFixed(1)} pts from entry. Consider selling 45–50% of remaining.`,
          symbol: sym,
        });
      }
      if (score <= 1.01) {
        alerts.push({
          id: `redline-${sym}`,
          severity: "sell",
          title: `Red Line — ${sym}`,
          detail: "R/R score at Red (1). Sell 100% of remaining position per methodology.",
          symbol: sym,
        });
      }

      // ── Graduated accumulation (reverse 3-point rule) ──
      const down = score - entry; // positive = price moved toward Green
      if (down >= 3 && down < 6) {
        alerts.push({
          id: `accum1-${sym}`,
          severity: "buy",
          title: `Accumulation (moderate) — ${sym}`,
          detail: `R/R rose ~${down.toFixed(1)} pts toward Green (${entry.toFixed(1)}→${score.toFixed(1)}). Consider adding a small tranche.`,
          symbol: sym,
        });
      }
      if (down >= 6) {
        alerts.push({
          id: `accum2-${sym}`,
          severity: "buy",
          title: `Accumulation (aggressive) — ${sym}`,
          detail: `R/R rose ~${down.toFixed(1)} pts toward Green. Consider adding aggressively.`,
          symbol: sym,
        });
      }
      if (score >= 9.5) {
        alerts.push({
          id: `accum-max-${sym}`,
          severity: "buy",
          title: `Max buy zone — ${sym}`,
          detail: `R/R score ${score.toFixed(1)} — near Green Line (10). "Go ham" per methodology — max conviction buy.`,
          symbol: sym,
        });
      }
    }

    // ── House Money / Double Rule (skip money market) ──
    if (!isMM && px != null && p.avgCost > 0) {
      const gain = (px - p.avgCost) / p.avgCost;
      if (gain >= 1) {
        alerts.push({
          id: `house-${sym}`,
          severity: "warning",
          title: `House money / double — ${sym}`,
          detail: `~${(gain * 100).toFixed(0)}% gain. Consider selling 50% to recover initial capital and play with house money.`,
          symbol: sym,
        });
      }
    }

    // ── Parabolic spike override (skip money market) ──
    if (!isMM && px != null && p.avgCost > 0) {
      const gainPct = ((px - p.avgCost) / p.avgCost) * 100;
      if (gainPct >= 65) {
        alerts.push({
          id: `parabolic-${sym}`,
          severity: "sell",
          title: `Parabolic spike — ${sym}`,
          detail: `Up ~${gainPct.toFixed(0)}% from avg cost. Parabolic moves snap back — trim immediately to lock in gains.`,
          symbol: sym,
        });
      }
    }

    // ── Don't chase (price spiked 10-20%+ above Green channel entry) ──
    if (long && score != null && score >= 7 && score <= 8.5) {
      const entry2 = meta.manualEntryRrScore ?? meta.entryRrScore;
      if (entry2 == null && px != null && p.avgCost > 0) {
        const chaseGain = ((px - p.avgCost) / p.avgCost) * 100;
        if (chaseGain >= 10 && chaseGain <= 20) {
          alerts.push({
            id: `dont-chase-${sym}`,
            severity: "info",
            title: `Don't chase — ${sym}`,
            detail: `Up ~${chaseGain.toFixed(0)}% from entry. If just buying in, wait for a pullback closer to the buy zone rather than chasing.`,
            symbol: sym,
          });
        }
      }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // MACRO / PORTFOLIO-LEVEL ALERTS
  // ═══════════════════════════════════════════════════════════

  // ── Yellow Alert hedge check ──
  if (alert === "yellow") {
    const hedgePct = hedgePercentOfLong(longVal, hedgeVal);
    const pctStr =
      hedgePct != null ? `${hedgePct.toFixed(1)}% of long exposure` : "n/a";
    alerts.push({
      id: "hedge-remind",
      severity: "info",
      title: "Yellow Alert — hedge check",
      detail: `Long ~$${longVal.toFixed(0)} · Hedges ~$${hedgeVal.toFixed(0)} (${pctStr}). Fund RWM/SH with proceeds from selling unofficial picks.`,
    });
  }

  // ── Orange Alert hedge match ──
  if (alert === "orange") {
    alerts.push({
      id: "orange-hedge",
      severity: "warning",
      title: "Orange Alert — match hedges to longs",
      detail: `Long ~$${longVal.toFixed(0)} · Hedges ~$${hedgeVal.toFixed(0)}. Orange protocol: hedge at least dollar-for-dollar against remaining long positions.`,
    });
    if (hedgeVal < longVal * 0.9) {
      alerts.push({
        id: "orange-hedge-low",
        severity: "sell",
        title: "Orange Alert — hedge deficit",
        detail: `Hedges ($${hedgeVal.toFixed(0)}) are below longs ($${longVal.toFixed(0)}). Add ~$${(longVal - hedgeVal).toFixed(0)} more RWM/SH.`,
      });
    }
  }

  // ── Red Alert — go fully short ──
  if (alert === "red") {
    alerts.push({
      id: "red-protocol",
      severity: "sell",
      title: "Red Alert — full liquidation protocol",
      detail: "Liquidate ALL long positions. Go 100% short/hedge (RWM/SH). Generational crash imminent per methodology.",
    });
  }

  // ── Cash too low during elevated alerts ──
  if (dangerousAlerts.has(alert) && cashAndMmPct < 50) {
    alerts.push({
      id: "cash-low",
      severity: "warning",
      title: `Low cash — ${capitalize(alert)} Alert`,
      detail: `Cash + money market is ~${cashAndMmPct.toFixed(0)}% of portfolio. During ${alert} alerts, aim for 50%+ in cash/money market (BOXX/USFR).`,
    });
  }

  // ── Hedge monthly momentum alert (Yellow Alert only) ──
  if (alert === "yellow") {
    for (const p of state.positions) {
      if (!HEDGE_SYMBOLS.has(p.symbol)) continue;
      const px = prices[p.symbol];
      const ref = state.hedgeMonthlyRef?.[p.symbol];
      if (px == null || !ref || ref.price <= 0) continue;
      const chg = ((px - ref.price) / ref.price) * 100;
      if (chg >= 10) {
        alerts.push({
          id: `hedge-momentum-${p.symbol}`,
          severity: "info",
          title: `Hedge up 10%+ this month — ${p.symbol}`,
          detail: `${p.symbol} up ~${chg.toFixed(0)}% since ${ref.date}. Consider taking profits and redeploying toward deeply cheap (10-score) ideas.`,
          symbol: p.symbol,
        });
      }
    }
  }

  // ── Hedge reload signal (market back at Red Line during green) ──
  if (alert === "green") {
    for (const p of state.positions) {
      if (!HEDGE_SYMBOLS.has(p.symbol)) continue;
      alerts.push({
        id: `hedge-unload-${p.symbol}`,
        severity: "info",
        title: `Green Alert — no hedges needed — ${p.symbol}`,
        detail: "Market is in Green Alert. Hedges (RWM/SH) are unnecessary — sell and redeploy to longs.",
        symbol: p.symbol,
      });
    }
  }

  // ── Watchlist buy-zone alerts ──
  for (const w of state.watchlist) {
    const px = prices[w.symbol];
    if (px == null || px <= 0) continue;
    if (w.rr.initialGreenPrice <= 0 || w.rr.initialRedPrice <= 0) continue;
    const { green, red } = dynamicChannelPrices(
      w.rr.initialGreenPrice,
      w.rr.initialRedPrice,
      w.rr.lineCagrPercent,
      w.rr.baseDate
    );
    const score = rrScoreFromPrice(px, green, red);
    if (score != null && score >= 8) {
      alerts.push({
        id: `watch-buy-${w.symbol}`,
        severity: "buy",
        title: `Watchlist buy zone — ${w.symbol}`,
        detail: `R/R score ${score.toFixed(1)} (≥8 = near Green channel at $${green.toFixed(2)}). Consider opening a position.`,
        symbol: w.symbol,
      });
    }
  }

  // ── Fear & Greed extremes ──
  const fg = state.fearGreedValue;
  if (fg != null) {
    if (fg < 10) {
      alerts.push({
        id: "fg-fear",
        severity: "buy",
        title: "Fear & Greed — extreme fear",
        detail: `F&G at ${fg}. Under 10 (optimal 3–6): aggressive buy signal per methodology.`,
      });
    }
    if (fg > 75) {
      alerts.push({
        id: "fg-greed",
        severity: "warning",
        title: "Fear & Greed — extreme greed",
        detail: `F&G at ${fg}. Above 75: take profits and build cash per methodology.`,
      });
    }
  }

  return alerts;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
