import type { AppState, CompanyStage, HedgeMonthlyRef, MarketAlertLevel, StockMeta } from "./types";
import { HEDGE_SYMBOLS } from "./types";

function migrateAlertLevel(raw: string | undefined | null): MarketAlertLevel {
  if (raw === "green" || raw === "yellow" || raw === "orange" || raw === "red") return raw;
  if (raw === "orange_red") return "orange";
  return "green";
}

function migrateCompanyStage(raw: string | undefined): CompanyStage {
  if (raw === "gold_mine" || raw === "wait_time") return raw;
  return "wait_time"; // great_find → wait_time
}

function migrateStockMeta(meta: Record<string, StockMeta>): Record<string, StockMeta> {
  const out: Record<string, StockMeta> = {};
  for (const [k, v] of Object.entries(meta)) {
    out[k] = { ...v, companyStage: migrateCompanyStage(v.companyStage) };
  }
  return out;
}

const KEY = "money-mark-tracker-v4";

const defaultPushover = {
  enabled: false,
  userKey: "",
  appToken: "",
  sentAlertIds: [],
};

const defaultState: AppState = {
  positions: [],
  lastCsvSyncAt: null,
  cashUsd: 0,
  cashCad: 0,
  marketAlert: "green",
  fearGreedValue: null,
  stockMeta: {},
  hedgeReferencePrice: {},
  hedgeMonthlyRef: {},
  pushover: defaultPushover,
  cadToUsd: 1,
  autoRefreshMinutes: 10,
  watchlist: [],
  version: 4,
};

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw) as Partial<AppState> & { cashUninvested?: number };
    const migratedUsd =
      typeof parsed.cashUsd === "number" ? parsed.cashUsd
      : typeof parsed.cashUninvested === "number" ? parsed.cashUninvested
      : 0;
    return {
      ...defaultState,
      ...parsed,
      cashUsd: migratedUsd,
      cashCad: typeof parsed.cashCad === "number" ? parsed.cashCad : 0,
      stockMeta: migrateStockMeta(parsed.stockMeta ?? {}),
      pushover: { ...defaultPushover, ...parsed.pushover },
      marketAlert: migrateAlertLevel(parsed.marketAlert),
      fearGreedValue:
        parsed.fearGreedValue !== undefined
          ? parsed.fearGreedValue
          : defaultState.fearGreedValue,
      cadToUsd:
        typeof parsed.cadToUsd === "number" && parsed.cadToUsd > 0
          ? parsed.cadToUsd
          : defaultState.cadToUsd,
      autoRefreshMinutes:
        typeof parsed.autoRefreshMinutes === "number"
          ? parsed.autoRefreshMinutes
          : defaultState.autoRefreshMinutes,
      hedgeMonthlyRef:
        parsed.hedgeMonthlyRef != null && typeof parsed.hedgeMonthlyRef === "object"
          ? parsed.hedgeMonthlyRef
          : defaultState.hedgeMonthlyRef,
      watchlist: Array.isArray(parsed.watchlist)
        ? parsed.watchlist
        : defaultState.watchlist,
    };
  } catch {
    return structuredClone(defaultState);
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function ensureStockMeta(
  stockMeta: Record<string, StockMeta>,
  symbol: string
): StockMeta {
  const u = symbol.toUpperCase();
  if (!stockMeta[u]) {
    const today = new Date().toISOString().slice(0, 10);
    stockMeta[u] = {
      symbol: u,
      companyStage: "wait_time",
      executionCylinders: 5,
      rr: {
        initialGreenPrice: 1,
        initialRedPrice: 100,
        lineCagrPercent: 8,
        baseDate: today,
      },
    };
  }
  return stockMeta[u];
}

/** After CSV sync, reset hedge reference for hedge symbols if first time */
export function initHedgeReferences(
  prices: Record<string, number>,
  hedgeReferencePrice: Record<string, number>
): Record<string, number> {
  const next = { ...hedgeReferencePrice };
  for (const sym of HEDGE_SYMBOLS) {
    const p = prices[sym];
    if (p != null && next[sym] == null) next[sym] = p;
  }
  return next;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Rolling monthly reference for hedges.
 * Sets the reference on first sight; resets it once 30 days have elapsed.
 */
export function updateHedgeMonthlyRef(
  prices: Record<string, number>,
  existing: Record<string, HedgeMonthlyRef>
): Record<string, HedgeMonthlyRef> {
  const next = { ...existing };
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  for (const sym of HEDGE_SYMBOLS) {
    const px = prices[sym];
    if (px == null || px <= 0) continue;

    const ref = next[sym];
    if (!ref) {
      next[sym] = { price: px, date: todayIso };
      continue;
    }

    const refDate = new Date(ref.date + "T12:00:00");
    if (now.getTime() - refDate.getTime() >= THIRTY_DAYS_MS) {
      next[sym] = { price: px, date: todayIso };
    }
  }
  return next;
}
