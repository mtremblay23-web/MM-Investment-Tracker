import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AppState, StockMeta, PushoverConfig, WatchlistItem } from "./types";
import { MONEY_MARKET_SYMBOLS } from "./types";
import { loadState, saveState, ensureStockMeta, initHedgeReferences, updateHedgeMonthlyRef } from "./storage";
import { loadCloudState, saveCloudState, saveCloudStateNow, getLastSyncError } from "./lib/cloudSync";
import { supabase } from "./lib/supabase";
import { parsePortfolioCsv } from "./csvParser";
import { dynamicChannelPrices, rrScoreFromPrice } from "./rrCalculator";
import { computeAlerts } from "./alertsEngine";
import { useLivePrices, type AutoResolveInfo } from "./hooks/useLivePrices";
import { PortfolioUpload } from "./components/PortfolioUpload";
import type { Slice } from "./components/AllocationChart";
import { HedgeLongSnapshot } from "./components/HedgeLongSnapshot";
import { MacroDashboard } from "./components/MacroDashboard";
import { AlertsPanel } from "./components/AlertsPanel";
import { StockTable } from "./components/StockTable";
import { longHedgeTotals, positionDollar, fxMultiplier } from "./portfolioTotals";
import { quoteSymbolForApi } from "./quoteSymbol";
import { NotificationSettings } from "./components/NotificationSettings";
import { Collapsible } from "./components/Collapsible";
import { PortfolioTotalBar } from "./components/PortfolioTotalBar";
import { PositionCalculator } from "./components/PositionCalculator";
import { sendPushoverAlert } from "./api/pushover";
import type { RrChannelConfig } from "./types";

const AllocationChart = lazy(() =>
  import("./components/AllocationChart").then((m) => ({ default: m.AllocationChart }))
);
const RrSetupWizard = lazy(() =>
  import("./components/RrSetupWizard").then((m) => ({ default: m.RrSetupWizard }))
);
const Watchlist = lazy(() =>
  import("./components/Watchlist").then((m) => ({ default: m.Watchlist }))
);

function LazyFallback() {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-slate-500">
      <svg className="mr-2 h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      Loading…
    </div>
  );
}

function allocationSlices(
  positions: AppState["positions"],
  cashUsd: number,
  cashCad: number,
  prices: Record<string, number>,
  stockMeta: Record<string, StockMeta>,
  cadToUsd: number
): Slice[] {
  const { longValue, hedgeValue } = longHedgeTotals(positions, prices, stockMeta, cadToUsd);
  let mm = 0;
  for (const p of positions) {
    if (MONEY_MARKET_SYMBOLS.has(p.symbol)) {
      const fx = fxMultiplier(p.symbol, stockMeta, cadToUsd);
      mm += positionDollar(p, prices[p.symbol], fx);
    }
  }
  const cashCadInUsd = cadToUsd > 0 ? cashCad * cadToUsd : 0;
  const totalCash = cashUsd + cashCadInUsd;
  return [
    { name: "Long positions", value: longValue },
    { name: "Hedges (RWM/SH)", value: hedgeValue },
    { name: "Money market (USFR/BOXX)", value: mm },
    { name: "Cash", value: totalCash },
  ];
}

type AppProps = { userId: string | null };

export default function App({ userId }: AppProps) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [pushTestStatus, setPushTestStatus] = useState<string | null>(null);
  const [lastRefreshAt, setLastRefreshAt] = useState<Date | null>(null);

  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "ok" | "error">("idle");
  const [syncError, setSyncError] = useState<string | null>(null);

  // Load from cloud on mount; if cloud is empty, push local data up
  useEffect(() => {
    if (!userId) return;
    setSyncStatus("syncing");
    loadCloudState(userId).then(async (cloud) => {
      if (cloud && cloud.positions?.length > 0) {
        setState(cloud);
        saveState(cloud);
        setSyncStatus("ok");
      } else {
        const local = loadState();
        if (local.positions.length > 0) {
          const ok = await saveCloudStateNow(userId, local);
          setSyncStatus(ok ? "ok" : "error");
        } else {
          setSyncStatus("ok");
        }
      }
      setCloudLoaded(true);
    });
  }, [userId]);

  const quoteTargets = useMemo(
    () => {
      const targets = state.positions.map((p) => ({
        portfolioSymbol: p.symbol,
        quoteSymbol: quoteSymbolForApi(
          p.symbol,
          state.stockMeta[p.symbol]?.quoteSymbol
        ),
      }));
      for (const w of state.watchlist) {
        if (targets.some((t) => t.portfolioSymbol === w.symbol)) continue;
        targets.push({
          portfolioSymbol: w.symbol,
          quoteSymbol: quoteSymbolForApi(w.symbol, w.quoteSymbol),
        });
      }
      return targets;
    },
    [state.positions, state.stockMeta, state.watchlist]
  );

  const handleAutoResolve = useCallback((info: AutoResolveInfo) => {
    setState((s) => {
      const prev = ensureStockMeta({ ...s.stockMeta }, info.portfolioSymbol);
      if (prev.quoteSymbol === info.resolvedQuoteSymbol) return s;
      return {
        ...s,
        stockMeta: {
          ...s.stockMeta,
          [info.portfolioSymbol]: {
            ...prev,
            quoteSymbol: info.resolvedQuoteSymbol,
            currency: info.currency,
          },
        },
      };
    });
  }, []);

  const csvPrices = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of state.positions) {
      if (p.csvPrice != null && p.csvPrice > 0) {
        const fx = fxMultiplier(p.symbol, state.stockMeta, state.cadToUsd);
        map[p.symbol] = p.csvPrice * fx;
      }
    }
    return map;
  }, [state.positions, state.stockMeta, state.cadToUsd]);

  const { prices, sources, loading, error, refresh, hasToken, cadToUsd } =
    useLivePrices(quoteTargets, csvPrices, handleAutoResolve);

  useEffect(() => {
    if (cadToUsd > 0 && cadToUsd !== state.cadToUsd) {
      setState((s) => ({ ...s, cadToUsd }));
    }
  }, [cadToUsd]);

  // Track when refresh completes
  const refreshWrapped = useCallback(async () => {
    await refresh();
    setLastRefreshAt(new Date());
  }, [refresh]);

  // Auto-refresh timer
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    const mins = state.autoRefreshMinutes;
    if (mins > 0 && hasToken) {
      timerRef.current = setInterval(() => {
        void refreshWrapped();
      }, mins * 60 * 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.autoRefreshMinutes, hasToken, refreshWrapped]);

  useEffect(() => {
    saveState(state);
    if (userId && cloudLoaded) {
      setSyncStatus("syncing");
      saveCloudState(userId, state);
      const t = setTimeout(() => setSyncStatus("ok"), 2500);
      return () => clearTimeout(t);
    }
  }, [state, userId, cloudLoaded]);

  const removePosition = useCallback((symbol: string) => {
    setState((s) => ({
      ...s,
      positions: s.positions.filter((p) => p.symbol !== symbol),
    }));
  }, []);

  const patchMeta = useCallback((symbol: string, patch: Partial<StockMeta>) => {
    setState((s) => {
      const prev = ensureStockMeta(s.stockMeta, symbol);
      const rr =
        patch.rr != null ? { ...prev.rr, ...patch.rr } : prev.rr;
      const nextMeta: StockMeta = { ...prev, ...patch, rr };
      return {
        ...s,
        stockMeta: { ...s.stockMeta, [symbol]: nextMeta },
      };
    });
  }, []);

  useEffect(() => {
    setState((s) => {
      let changed = false;
      const stockMeta = { ...s.stockMeta };
      for (const p of s.positions) {
        const hadMeta = Boolean(stockMeta[p.symbol]);
        const m = ensureStockMeta(stockMeta, p.symbol);
        if (!hadMeta) changed = true;
        const px = prices[p.symbol];
        if (m.entryRrScore == null && px != null && px > 0) {
          const { green, red } = dynamicChannelPrices(
            m.rr.initialGreenPrice,
            m.rr.initialRedPrice,
            m.rr.lineCagrPercent,
            m.rr.baseDate
          );
          const score = rrScoreFromPrice(px, green, red);
          if (score != null) {
            stockMeta[p.symbol] = { ...m, entryRrScore: score };
            changed = true;
          }
        }
      }
      if (!changed) return s;
      return { ...s, stockMeta };
    });
  }, [state.positions, prices]);

  useEffect(() => {
    setState((s) => {
      const nextRef = initHedgeReferences(prices, s.hedgeReferencePrice);
      const nextMonthly = updateHedgeMonthlyRef(prices, s.hedgeMonthlyRef);
      const refChanged = JSON.stringify(nextRef) !== JSON.stringify(s.hedgeReferencePrice);
      const monthlyChanged = JSON.stringify(nextMonthly) !== JSON.stringify(s.hedgeMonthlyRef);
      if (!refChanged && !monthlyChanged) return s;
      return {
        ...s,
        hedgeReferencePrice: nextRef,
        hedgeMonthlyRef: nextMonthly,
      };
    });
  }, [prices]);

  const handleCsv = (text: string) => {
    const result = parsePortfolioCsv(text);
    setUploadNote(
      result.warnings.length
        ? result.warnings.join(" ")
        : `Imported ${result.positions.length} positions.`
    );
    if (result.positions.length === 0) return;

    setState((s) => {
      const stockMeta = { ...s.stockMeta };
      for (const p of result.positions) {
        ensureStockMeta(stockMeta, p.symbol);
      }
      return {
        ...s,
        positions: result.positions,
        lastCsvSyncAt: new Date().toISOString(),
        stockMeta,
      };
    });
    setShowWizard(true);
  };

  const applyWizardChannels = useCallback(
    (updates: Record<string, Partial<RrChannelConfig>>) => {
      setState((s) => {
        const stockMeta = { ...s.stockMeta };
        for (const [sym, patch] of Object.entries(updates)) {
          const prev = ensureStockMeta(stockMeta, sym);
          stockMeta[sym] = {
            ...prev,
            rr: { ...prev.rr, ...patch },
            entryRrScore: undefined,
          };
        }
        return { ...s, stockMeta };
      });
      setShowWizard(false);
    },
    []
  );

  const patchPushover = useCallback((patch: Partial<PushoverConfig>) => {
    setState((s) => ({
      ...s,
      pushover: { ...s.pushover, ...patch },
    }));
  }, []);

  const addWatchItem = useCallback((item: WatchlistItem) => {
    setState((s) => ({
      ...s,
      watchlist: [...s.watchlist, item],
    }));
  }, []);

  const removeWatchItem = useCallback((symbol: string) => {
    setState((s) => ({
      ...s,
      watchlist: s.watchlist.filter((w) => w.symbol !== symbol),
    }));
  }, []);

  const updateWatchItem = useCallback(
    (symbol: string, patch: Partial<WatchlistItem>) => {
      setState((s) => ({
        ...s,
        watchlist: s.watchlist.map((w) =>
          w.symbol === symbol
            ? {
                ...w,
                ...patch,
                rr: patch.rr ? { ...w.rr, ...patch.rr } : w.rr,
              }
            : w
        ),
      }));
    },
    []
  );

  const slices = allocationSlices(
    state.positions,
    state.cashUsd,
    state.cashCad,
    prices,
    state.stockMeta,
    cadToUsd
  );
  const longHedge = useMemo(
    () => longHedgeTotals(state.positions, prices, state.stockMeta, cadToUsd),
    [state.positions, prices, state.stockMeta, cadToUsd]
  );
  const alerts = computeAlerts(state, prices);

  useEffect(() => {
    const po = state.pushover;
    if (!po.enabled || !po.userKey || !po.appToken) return;
    const unsent = alerts.filter((a) => !po.sentAlertIds.includes(a.id));
    if (unsent.length === 0) return;
    const newIds = unsent.map((a) => a.id);
    setState((s) => ({
      ...s,
      pushover: {
        ...s.pushover,
        sentAlertIds: [...s.pushover.sentAlertIds, ...newIds],
      },
    }));
    (async () => {
      for (const a of unsent) {
        await sendPushoverAlert(po.userKey, po.appToken, a);
        await new Promise((r) => setTimeout(r, 500));
      }
    })();
  }, [alerts, state.pushover.enabled, state.pushover.userKey, state.pushover.appToken]);

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 py-8">
      <header className="mb-8 border-b border-slate-800 pb-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-moss-500">
              Money Mark · v4.0
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold text-white md:text-4xl">
              Investment tracker
            </h1>
          </div>
          {userId && supabase != null && (
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setSyncStatus("syncing");
                    setSyncError(null);
                    const ok = await saveCloudStateNow(userId, state);
                    setSyncStatus(ok ? "ok" : "error");
                    if (!ok) setSyncError(getLastSyncError() ?? "Save failed — check Supabase table exists");
                  }}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-sky-400 hover:border-sky-500 hover:text-sky-300"
                >
                  Push to cloud
                </button>
                {syncStatus === "syncing" && (
                  <span className="text-[11px] text-slate-500 animate-pulse">Syncing…</span>
                )}
                {syncStatus === "ok" && (
                  <span className="text-[11px] text-emerald-600">Synced</span>
                )}
                {syncStatus === "error" && (
                  <span className="text-[11px] text-red-400">Sync error</span>
                )}
                <button
                  type="button"
                  onClick={() => void supabase!.auth.signOut()}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:border-slate-500 hover:text-white"
                >
                  Sign out
                </button>
              </div>
              {syncError && (
                <p className="text-[10px] text-red-400 max-w-xs text-right">{syncError}</p>
              )}
            </div>
          )}
        </div>
        <p className="mt-2 max-w-2xl text-slate-400">
          Your broker CSV updates positions. This page stores everything in
          your browser and runs the R/R channel, sizing rules, and macro
          alerts. Nothing is sent to us — only to the stock quote service if you
          add an API key on Netlify.
        </p>
        {state.lastCsvSyncAt && (
          <p className="mt-2 text-xs text-slate-500">
            Last CSV sync:{" "}
            {new Date(state.lastCsvSyncAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        )}
      </header>

      {/* ── Top row: Portfolio allocation + Macro / Fear & Greed ── */}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-700/80 bg-ink-900/60 p-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Portfolio allocation
          </h2>
          <Suspense fallback={<LazyFallback />}>
            <AllocationChart data={slices} />
          </Suspense>
          <PortfolioTotalBar slices={slices} cashUsd={state.cashUsd} cashCadNative={state.cashCad} cadToUsd={cadToUsd} />
          <HedgeLongSnapshot
            longValue={longHedge.longValue}
            hedgeValue={longHedge.hedgeValue}
          />
        </div>
        <MacroDashboard
          marketAlert={state.marketAlert}
          onMarketAlert={(marketAlert) =>
            setState((s) => ({ ...s, marketAlert }))
          }
          fearGreed={state.fearGreedValue}
          onFearGreed={(fearGreedValue) =>
            setState((s) => ({ ...s, fearGreedValue }))
          }
        />
      </div>

      {/* ── CSV upload + cash ── */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <PortfolioUpload onParsed={handleCsv} />
        <div className="rounded-xl border border-slate-700/80 bg-ink-900/80 p-4">
          <h2 className="font-display text-lg font-semibold text-white">
            Uninvested cash
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Cash sitting outside your CSV (checking, sweep, etc.).
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <label className="block">
              <span className="text-xs text-slate-500">USD $</span>
              <input
                type="number"
                min={0}
                step={100}
                value={state.cashUsd || ""}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setState((s) => ({
                    ...s,
                    cashUsd: Number.isFinite(n) ? Math.max(0, n) : 0,
                  }));
                }}
                className="mt-1 block w-36 rounded-lg border border-slate-600 bg-ink-950 px-3 py-2 text-white outline-none focus:border-moss-500"
                placeholder="0"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">CAD C$</span>
              <input
                type="number"
                min={0}
                step={100}
                value={state.cashCad || ""}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setState((s) => ({
                    ...s,
                    cashCad: Number.isFinite(n) ? Math.max(0, n) : 0,
                  }));
                }}
                className="mt-1 block w-36 rounded-lg border border-slate-600 bg-ink-950 px-3 py-2 text-white outline-none focus:border-moss-500"
                placeholder="0"
              />
            </label>
          </div>
        </div>
      </div>

      {uploadNote && (
        <p className="mt-3 text-sm text-amber-300/90">{uploadNote}</p>
      )}

      {/* ── Collapsible: R/R setup wizard ── */}
      {showWizard && (
        <div className="mt-6">
          <Collapsible title="Setup R/R channels" defaultOpen={false}>
            <Suspense fallback={<LazyFallback />}>
              <RrSetupWizard
                symbols={state.positions.map((p) => p.symbol)}
                existingMeta={state.stockMeta}
                onApply={applyWizardChannels}
                onDismiss={() => setShowWizard(false)}
              />
            </Suspense>
          </Collapsible>
        </div>
      )}

      {/* ── Collapsible: Push notifications ── */}
      <div className="mt-6">
        <Collapsible title="Push notifications (Pushover)" defaultOpen={false}>
          <NotificationSettings
            config={state.pushover}
            onChange={patchPushover}
            testStatus={pushTestStatus}
            onTestPush={async () => {
              setPushTestStatus(null);
              const ok = await sendPushoverAlert(
                state.pushover.userKey,
                state.pushover.appToken,
                {
                  id: "test",
                  severity: "info",
                  title: "Test notification",
                  detail:
                    "If you see this on your phone, Pushover is working with Money Mark.",
                }
              );
              setPushTestStatus(
                ok
                  ? "OK — check your phone!"
                  : "Failed — double-check User Key and API Token."
              );
            }}
          />
        </Collapsible>
      </div>

      {/* ── Live prices refresh ── */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void refreshWrapped()}
          className="rounded-lg bg-moss-600 px-4 py-2 text-sm font-medium text-white hover:bg-moss-500 disabled:opacity-50"
          disabled={loading || quoteTargets.length === 0}
        >
          {loading ? "Refreshing prices…" : "Refresh live prices"}
        </button>
        <label className="flex items-center gap-1.5 text-xs text-slate-400">
          Auto every
          <select
            value={state.autoRefreshMinutes}
            onChange={(e) =>
              setState((s) => ({
                ...s,
                autoRefreshMinutes: Number(e.target.value),
              }))
            }
            className="rounded border border-slate-600 bg-ink-950 px-1.5 py-1 text-xs text-white"
          >
            <option value={0}>Off</option>
            <option value={5}>5 min</option>
            <option value={10}>10 min</option>
            <option value={15}>15 min</option>
            <option value={30}>30 min</option>
          </select>
        </label>
        {lastRefreshAt && (
          <span className="text-[11px] text-slate-600">
            Last:{" "}
            {lastRefreshAt.toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        )}
        {!hasToken && (
          <span className="text-xs text-amber-400">
            Add VITE_FINNHUB_API_KEY in Netlify for live quotes.
          </span>
        )}
        {error && <span className="text-xs text-red-400">{error}</span>}
      </div>

      {/* ── Holdings table ── */}
      <div className="mt-8">
        <h2 className="font-display text-lg font-semibold text-white">
          Holdings &amp; R/R
        </h2>
        <div className="mt-3">
          <StockTable
            positions={state.positions}
            stockMeta={state.stockMeta}
            prices={prices}
            priceSources={sources}
            totalCashUsd={state.cashUsd + (cadToUsd > 0 ? state.cashCad * cadToUsd : 0)}
            cadToUsd={cadToUsd}
            onChangeMeta={patchMeta}
            onRemovePosition={removePosition}
          />
        </div>
      </div>

      {/* ── Watchlist ── */}
      <div className="mt-8">
        <Collapsible title="Watchlist" defaultOpen={state.watchlist.length > 0}>
          <Suspense fallback={<LazyFallback />}>
            <Watchlist
              items={state.watchlist}
              prices={prices}
              onAdd={addWatchItem}
              onRemove={removeWatchItem}
              onUpdate={updateWatchItem}
            />
          </Suspense>
        </Collapsible>
      </div>

      {/* ── Position sizing calculator ── */}
      <div className="mt-8">
        <Collapsible title="Position sizing calculator" defaultOpen={false}>
          <PositionCalculator
            positions={state.positions}
            stockMeta={state.stockMeta}
            prices={prices}
            totalPortfolioValue={slices.reduce((s, d) => s + d.value, 0)}
          />
        </Collapsible>
      </div>

      {/* ── Alerts ── */}
      <div className="mt-10">
        <AlertsPanel alerts={alerts} />
      </div>

      <footer className="mt-12 border-t border-slate-800 pt-6 text-center text-xs text-slate-600">
        Educational tracker — not financial advice. Data stays in this browser
        unless you configure a quote API.
      </footer>
    </div>
  );
}
