export type MarketAlertLevel = "green" | "yellow" | "orange" | "red";

export type CompanyStage = "wait_time" | "gold_mine";

export interface PositionRow {
  symbol: string;
  shares: number;
  avgCost: number;
  /** Optional from CSV; otherwise shares * avgCost */
  marketValue?: number;
  /** Broker-reported current price from CSV — used as fallback when APIs can't find the symbol */
  csvPrice?: number;
}

export interface RrChannelConfig {
  initialGreenPrice: number;
  initialRedPrice: number;
  lineCagrPercent: number;
  baseDate: string;
}

export type PositionCurrency = "USD" | "CAD";

export interface StockMeta {
  symbol: string;
  quoteSymbol?: string | null;
  currency?: PositionCurrency;
  companyStage: CompanyStage;
  executionCylinders: number;
  rr: RrChannelConfig;
  /** R/R score at first sync after upload (for 3-point rule) */
  entryRrScore?: number;
  manualEntryRrScore?: number | null;
  /** @deprecated — kept for backwards compat during load, not used */
  capitalRaise?: string;
  cashMillions?: number | null;
  debtMillions?: number | null;
  marketCapMillions?: number | null;
}

export interface PushoverConfig {
  enabled: boolean;
  userKey: string;
  appToken: string;
  sentAlertIds: string[];
}

export interface WatchlistItem {
  symbol: string;
  quoteSymbol?: string | null;
  rr: RrChannelConfig;
  note?: string;
}

export interface HedgeMonthlyRef {
  price: number;
  date: string;
}

export interface AppState {
  positions: PositionRow[];
  lastCsvSyncAt: string | null;
  /** @deprecated — migrated to cashUsd + cashCad */
  cashUninvested?: number;
  cashUsd: number;
  cashCad: number;
  marketAlert: MarketAlertLevel;
  fearGreedValue: number | null;
  stockMeta: Record<string, StockMeta>;
  hedgeReferencePrice: Record<string, number>;
  hedgeMonthlyRef: Record<string, HedgeMonthlyRef>;
  pushover: PushoverConfig;
  cadToUsd: number;
  autoRefreshMinutes: number;
  watchlist: WatchlistItem[];
  version: number;
}

export const HEDGE_SYMBOLS = new Set(["RWM", "SH"]);
export const MONEY_MARKET_SYMBOLS = new Set(["USFR", "BOXX"]);
