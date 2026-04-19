import { useCallback, useEffect, useState } from "react";
import { fetchQuote } from "../api/finnhub";
import { fetchYahooQuote } from "../api/yahooQuote";
import { fetchCadToUsd } from "../api/forex";
import type { QuoteTarget } from "../quoteSymbol";

const token = import.meta.env.VITE_FINNHUB_API_KEY ?? "";

const CAD_SUFFIXES = [".V", ".TO"];
const CAD_CURRENCIES = new Set(["CAD"]);

/**
 * Canadian CSV symbols → US OTC equivalents that Finnhub covers.
 * The OTC ticker trades in USD, so no price conversion needed —
 * but we still flag the position as CAD so book values convert.
 * Add more mappings here as needed.
 */
const CAD_OTC_MAP: Record<string, string> = {
  GSI: "GKPRF",
};

function isCadSymbol(apiSymbol: string): boolean {
  const u = apiSymbol.toUpperCase();
  return CAD_SUFFIXES.some((s) => u.endsWith(s));
}

export type PriceSource = "finnhub" | "yahoo" | "csv";

export interface AutoResolveInfo {
  portfolioSymbol: string;
  resolvedQuoteSymbol: string;
  currency: "CAD";
}

export function useLivePrices(
  targets: QuoteTarget[],
  csvPrices: Record<string, number>,
  onAutoResolve?: (info: AutoResolveInfo) => void
) {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [sources, setSources] = useState<Record<string, PriceSource>>({});
  const [cadToUsd, setCadToUsd] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const seen = new Set<string>();
    const uniq: QuoteTarget[] = [];
    for (const t of targets) {
      if (seen.has(t.portfolioSymbol)) continue;
      seen.add(t.portfolioSymbol);
      uniq.push(t);
    }
    if (uniq.length === 0) {
      setPrices({});
      setSources({});
      return;
    }
    if (!token) {
      setError(
        "Add a stock API key in Netlify (see SETUP.md) to load live prices."
      );
      setPrices({});
      setSources({});
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const rate = await fetchCadToUsd();
      setCadToUsd(rate);

      const next: Record<string, number> = {};
      const nextSrc: Record<string, PriceSource> = {};
      const delay = () => new Promise((r) => setTimeout(r, 350));

      for (const { portfolioSymbol, quoteSymbol } of uniq) {
        const api = quoteSymbol.trim() || portfolioSymbol;

        // 1. Try Finnhub with the configured/default symbol
        let px = await fetchQuote(api, token);
        await delay();
        if (px != null && px > 0) {
          next[portfolioSymbol] = isCadSymbol(api) ? px * rate : px;
          nextSrc[portfolioSymbol] = "finnhub";
          continue;
        }

        // 2. Try Finnhub with Canadian exchange suffixes (.V, .TO)
        if (!isCadSymbol(api)) {
          let found = false;
          for (const suffix of CAD_SUFFIXES) {
            const tryApi = portfolioSymbol + suffix;
            px = await fetchQuote(tryApi, token);
            await delay();
            if (px != null && px > 0) {
              next[portfolioSymbol] = px * rate;
              nextSrc[portfolioSymbol] = "finnhub";
              onAutoResolve?.({
                portfolioSymbol,
                resolvedQuoteSymbol: tryApi,
                currency: "CAD",
              });
              found = true;
              break;
            }
          }
          if (found) continue;
        }

        // 3. Try known US OTC equivalent (e.g. GSI → GKPRF)
        //    OTC price is already in USD — no price conversion.
        //    Flag as CAD so book values from CSV still convert.
        const otcSym = CAD_OTC_MAP[portfolioSymbol];
        if (otcSym) {
          px = await fetchQuote(otcSym, token);
          await delay();
          if (px != null && px > 0) {
            next[portfolioSymbol] = px; // already USD
            nextSrc[portfolioSymbol] = "finnhub";
            onAutoResolve?.({
              portfolioSymbol,
              resolvedQuoteSymbol: otcSym,
              currency: "CAD",
            });
            continue;
          }
        }

        // 4. Try Yahoo Finance via Netlify serverless proxy
        const yahooSymbols = isCadSymbol(api)
          ? [api]
          : [portfolioSymbol, `${portfolioSymbol}.V`, `${portfolioSymbol}.TO`];

        let yahooFound = false;
        for (const ySym of yahooSymbols) {
          const yResult = await fetchYahooQuote(ySym);
          if (yResult != null) {
            const isCad =
              isCadSymbol(ySym) || CAD_CURRENCIES.has(yResult.currency);
            next[portfolioSymbol] = isCad
              ? yResult.price * rate
              : yResult.price;
            nextSrc[portfolioSymbol] = "yahoo";
            if (isCad && !isCadSymbol(api)) {
              onAutoResolve?.({
                portfolioSymbol,
                resolvedQuoteSymbol: ySym,
                currency: "CAD",
              });
            }
            yahooFound = true;
            break;
          }
        }
        if (yahooFound) continue;

        // 5. Fall back to CSV price (broker-reported)
        const cp = csvPrices[portfolioSymbol];
        if (cp != null && cp > 0) {
          next[portfolioSymbol] = cp;
          nextSrc[portfolioSymbol] = "csv";
        }
      }

      setPrices(next);
      setSources(nextSrc);
    } catch {
      setError("Could not load prices. Check your connection and API key.");
    } finally {
      setLoading(false);
    }
  }, [targets, csvPrices, onAutoResolve]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    prices,
    sources,
    loading,
    error,
    refresh,
    hasToken: Boolean(token),
    cadToUsd,
  };
}
