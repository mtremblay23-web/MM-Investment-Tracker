import { describe, it, expect } from "vitest";
import { computeAlerts, type TrackerAlert } from "./alertsEngine";
import { rrScoreFromPrice } from "./rrCalculator";
import type { AppState, StockMeta } from "./types";

const RR = {
  initialGreenPrice: 10,
  initialRedPrice: 100,
  lineCagrPercent: 0,
  baseDate: "2025-01-01",
};

function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    positions: [],
    lastCsvSyncAt: null,
    cashUsd: 0,
    cashCad: 0,
    marketAlert: "green",
    fearGreedValue: null,
    stockMeta: {},
    hedgeReferencePrice: {},
    hedgeMonthlyRef: {},
    pushover: { enabled: false, userKey: "", appToken: "", sentAlertIds: [] },
    cadToUsd: 1,
    autoRefreshMinutes: 15,
    watchlist: [],
    version: 1,
    ...overrides,
  };
}

function makeMeta(
  symbol: string,
  overrides: Partial<Omit<StockMeta, "symbol">> = {},
): StockMeta {
  return {
    symbol,
    companyStage: "gold_mine",
    executionCylinders: 3,
    rr: { ...RR },
    ...overrides,
  };
}

function ids(alerts: TrackerAlert[]): string[] {
  return alerts.map((a) => a.id);
}

describe("computeAlerts", () => {
  // green=10, red=100, cagr=0 → price 36 gives score ≈ 4.99
  const P5 = 36;

  describe("Gold Mine position sizing", () => {
    it("fires cap-gold- when position exceeds score-based cap", () => {
      const state = makeState({
        positions: [{ symbol: "GM1", shares: 100, avgCost: P5 }],
        stockMeta: { GM1: makeMeta("GM1") },
        cashUsd: 46400, // total=50000, position≈7.2%
      });
      const alerts = computeAlerts(state, { GM1: P5 });
      expect(ids(alerts)).toContain("cap-gold-GM1");
    });

    it("no sizing alert when position is within limit", () => {
      const state = makeState({
        positions: [{ symbol: "GM1", shares: 100, avgCost: P5 }],
        stockMeta: { GM1: makeMeta("GM1") },
        cashUsd: 86400, // total=90000, position=4%
      });
      const alerts = computeAlerts(state, { GM1: P5 });
      expect(ids(alerts)).not.toContain("cap-gold-GM1");
    });
  });

  describe("Unofficial Pick (wait_time) sizing", () => {
    it("fires spec-cap- when position exceeds 4%", () => {
      const state = makeState({
        positions: [{ symbol: "WT1", shares: 100, avgCost: P5 }],
        stockMeta: { WT1: makeMeta("WT1", { companyStage: "wait_time" }) },
        cashUsd: 68400, // total=72000, position=5%
      });
      const alerts = computeAlerts(state, { WT1: P5 });
      expect(ids(alerts)).toContain("spec-cap-WT1");
    });

    it("no sizing alert at exactly 3%", () => {
      const state = makeState({
        positions: [{ symbol: "WT1", shares: 100, avgCost: P5 }],
        stockMeta: { WT1: makeMeta("WT1", { companyStage: "wait_time" }) },
        cashUsd: 116400, // total=120000, position=3%
      });
      const alerts = computeAlerts(state, { WT1: P5 });
      expect(ids(alerts)).not.toContain("spec-cap-WT1");
      expect(ids(alerts)).not.toContain("spec-soft-WT1");
    });
  });

  describe("yellow alert purge", () => {
    it("fires purge- for wait_time stock", () => {
      const state = makeState({
        marketAlert: "yellow",
        positions: [{ symbol: "WT1", shares: 100, avgCost: P5 }],
        stockMeta: { WT1: makeMeta("WT1", { companyStage: "wait_time" }) },
        cashUsd: 46400,
      });
      const alerts = computeAlerts(state, { WT1: P5 });
      expect(ids(alerts)).toContain("purge-WT1");
    });

    it("does not purge gold_mine stock", () => {
      const state = makeState({
        marketAlert: "yellow",
        positions: [{ symbol: "GM1", shares: 100, avgCost: P5 }],
        stockMeta: { GM1: makeMeta("GM1") },
        cashUsd: 86400,
      });
      const alerts = computeAlerts(state, { GM1: P5 });
      expect(ids(alerts).filter((id) => id.startsWith("purge-"))).toHaveLength(
        0,
      );
    });
  });

  describe("red alert", () => {
    it("fires red-exit- for every long, not for hedges or money market", () => {
      const state = makeState({
        marketAlert: "red",
        positions: [
          { symbol: "A1", shares: 100, avgCost: 30 },
          { symbol: "A2", shares: 50, avgCost: 25 },
          { symbol: "RWM", shares: 200, avgCost: 20 },
          { symbol: "USFR", shares: 500, avgCost: 50 },
        ],
        stockMeta: {
          A1: makeMeta("A1"),
          A2: makeMeta("A2"),
          RWM: makeMeta("RWM"),
          USFR: makeMeta("USFR"),
        },
        cashUsd: 10000,
      });
      const alerts = computeAlerts(state, {
        A1: 30,
        A2: 25,
        RWM: 20,
        USFR: 50,
      });
      const all = ids(alerts);
      expect(all).toContain("red-exit-A1");
      expect(all).toContain("red-exit-A2");
      expect(all).not.toContain("red-exit-RWM");
      expect(all).not.toContain("red-exit-USFR");
    });
  });

  describe("red line", () => {
    it("fires redline- at R/R score ≤ 1.01", () => {
      const state = makeState({
        positions: [{ symbol: "GM1", shares: 10, avgCost: 100 }],
        stockMeta: { GM1: makeMeta("GM1", { entryRrScore: 5 }) },
        cashUsd: 99000,
      });
      expect(rrScoreFromPrice(100, 10, 100)).toBeLessThanOrEqual(1.01);
      const alerts = computeAlerts(state, { GM1: 100 });
      expect(ids(alerts)).toContain("redline-GM1");
    });
  });

  describe("3-point rule", () => {
    it("fires profit1- on 3–6 point R/R drop (first trim)", () => {
      const price = 41; // score ≈ 4.49 → drop from entry 8 ≈ 3.51
      const score = rrScoreFromPrice(price, 10, 100)!;
      expect(8 - score).toBeGreaterThanOrEqual(3);
      expect(8 - score).toBeLessThan(6);

      const state = makeState({
        positions: [{ symbol: "GM1", shares: 10, avgCost: price }],
        stockMeta: { GM1: makeMeta("GM1", { entryRrScore: 8 }) },
        cashUsd: 99590,
      });
      const alerts = computeAlerts(state, { GM1: price });
      const all = ids(alerts);
      expect(all).toContain("profit1-GM1");
      expect(all).not.toContain("profit2-GM1");
    });

    it("fires profit2- on 6+ point R/R drop (second trim)", () => {
      const price = 77; // score ≈ 2.02 → drop from entry 9 ≈ 6.98
      const score = rrScoreFromPrice(price, 10, 100)!;
      expect(9 - score).toBeGreaterThanOrEqual(6);

      const state = makeState({
        positions: [{ symbol: "GM1", shares: 10, avgCost: price }],
        stockMeta: { GM1: makeMeta("GM1", { entryRrScore: 9 }) },
        cashUsd: 99230,
      });
      const alerts = computeAlerts(state, { GM1: price });
      expect(ids(alerts)).toContain("profit2-GM1");
    });
  });

  describe("accumulation (reverse 3-point)", () => {
    it("fires accum1- on moderate rise (3–6 pts toward Green)", () => {
      const price = 19; // score ≈ 7.49 → rise from entry 4 ≈ 3.49
      const score = rrScoreFromPrice(price, 10, 100)!;
      expect(score - 4).toBeGreaterThanOrEqual(3);
      expect(score - 4).toBeLessThan(6);

      const state = makeState({
        positions: [{ symbol: "GM1", shares: 10, avgCost: price }],
        stockMeta: { GM1: makeMeta("GM1", { entryRrScore: 4 }) },
        cashUsd: 99810,
      });
      const alerts = computeAlerts(state, { GM1: price });
      const all = ids(alerts);
      expect(all).toContain("accum1-GM1");
      expect(all).not.toContain("accum2-GM1");
    });

    it("fires accum2- and accum-max- on aggressive rise to ≥9.5", () => {
      const price = 11; // score ≈ 9.63 → rise from entry 3 ≈ 6.63
      const score = rrScoreFromPrice(price, 10, 100)!;
      expect(score - 3).toBeGreaterThanOrEqual(6);
      expect(score).toBeGreaterThanOrEqual(9.5);

      const state = makeState({
        positions: [{ symbol: "GM1", shares: 10, avgCost: price }],
        stockMeta: { GM1: makeMeta("GM1", { entryRrScore: 3 }) },
        cashUsd: 99890,
      });
      const alerts = computeAlerts(state, { GM1: price });
      const all = ids(alerts);
      expect(all).toContain("accum2-GM1");
      expect(all).toContain("accum-max-GM1");
    });
  });

  describe("house money / double rule", () => {
    it("fires house- at 100%+ gain", () => {
      const state = makeState({
        positions: [{ symbol: "GM1", shares: 100, avgCost: 10 }],
        stockMeta: { GM1: makeMeta("GM1") },
        cashUsd: 97900,
      });
      const alerts = computeAlerts(state, { GM1: 21 });
      expect(ids(alerts)).toContain("house-GM1");
    });
  });

  describe("parabolic spike", () => {
    it("fires parabolic- at 65%+ gain", () => {
      const state = makeState({
        positions: [{ symbol: "GM1", shares: 100, avgCost: 10 }],
        stockMeta: { GM1: makeMeta("GM1") },
        cashUsd: 98300,
      });
      const alerts = computeAlerts(state, { GM1: 17 });
      expect(ids(alerts)).toContain("parabolic-GM1");
    });
  });

  describe("cash too low", () => {
    it("fires cash-low when cash+MM < 50% during yellow", () => {
      const state = makeState({
        marketAlert: "yellow",
        positions: [{ symbol: "GM1", shares: 100, avgCost: 50 }],
        stockMeta: { GM1: makeMeta("GM1") },
        cashUsd: 1000, // total=6000, cash=16.7%
      });
      const alerts = computeAlerts(state, { GM1: 50 });
      expect(ids(alerts)).toContain("cash-low");
    });
  });

  describe("Fear & Greed extremes", () => {
    it("fires fg-fear at extreme fear", () => {
      const state = makeState({ fearGreedValue: 5 });
      const alerts = computeAlerts(state, {});
      expect(ids(alerts)).toContain("fg-fear");
    });

    it("fires fg-greed at extreme greed", () => {
      const state = makeState({ fearGreedValue: 80 });
      const alerts = computeAlerts(state, {});
      expect(ids(alerts)).toContain("fg-greed");
    });
  });

  describe("money market exclusions", () => {
    it("does not fire redline for USFR even at score 1", () => {
      const state = makeState({
        positions: [{ symbol: "USFR", shares: 10, avgCost: 100 }],
        stockMeta: { USFR: makeMeta("USFR", { entryRrScore: 5 }) },
        cashUsd: 99000,
      });
      const alerts = computeAlerts(state, { USFR: 100 });
      expect(ids(alerts).filter((id) => id.startsWith("redline-"))).toHaveLength(0);
    });
  });

  describe("hedge monthly momentum (yellow alert)", () => {
    it("fires hedge-momentum- when hedge up 10%+ in current month window during yellow", () => {
      const refDate = new Date();
      refDate.setDate(refDate.getDate() - 15); // 15 days ago
      const state = makeState({
        marketAlert: "yellow",
        positions: [{ symbol: "RWM", shares: 100, avgCost: 20 }],
        stockMeta: { RWM: makeMeta("RWM") },
        hedgeMonthlyRef: {
          RWM: { price: 20, date: refDate.toISOString().slice(0, 10) },
        },
        cashUsd: 50000,
      });
      const alerts = computeAlerts(state, { RWM: 23 }); // +15%
      expect(ids(alerts)).toContain("hedge-momentum-RWM");
    });

    it("does not fire hedge-momentum- during green alert", () => {
      const state = makeState({
        marketAlert: "green",
        positions: [{ symbol: "RWM", shares: 100, avgCost: 20 }],
        stockMeta: { RWM: makeMeta("RWM") },
        hedgeMonthlyRef: {
          RWM: { price: 20, date: "2025-01-01" },
        },
        cashUsd: 50000,
      });
      const alerts = computeAlerts(state, { RWM: 23 });
      expect(ids(alerts)).not.toContain("hedge-momentum-RWM");
    });

    it("does not fire when hedge gain is below 10%", () => {
      const state = makeState({
        marketAlert: "yellow",
        positions: [{ symbol: "RWM", shares: 100, avgCost: 20 }],
        stockMeta: { RWM: makeMeta("RWM") },
        hedgeMonthlyRef: {
          RWM: { price: 20, date: new Date().toISOString().slice(0, 10) },
        },
        cashUsd: 50000,
      });
      const alerts = computeAlerts(state, { RWM: 21.5 }); // +7.5%
      expect(ids(alerts)).not.toContain("hedge-momentum-RWM");
    });
  });

  describe("orange alert hedge deficit", () => {
    it("fires orange-hedge-low when hedges are far below longs", () => {
      const state = makeState({
        marketAlert: "orange",
        positions: [
          { symbol: "GM1", shares: 1000, avgCost: 50 },
          { symbol: "RWM", shares: 10, avgCost: 50 },
        ],
        stockMeta: {
          GM1: makeMeta("GM1"),
          RWM: makeMeta("RWM"),
        },
        cashUsd: 10000,
      });
      const alerts = computeAlerts(state, { GM1: 50, RWM: 50 });
      expect(ids(alerts)).toContain("orange-hedge-low");
    });
  });
});
