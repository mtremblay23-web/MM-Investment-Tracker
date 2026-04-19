const FOREX_URL = "https://open.er-api.com/v6/latest/CAD";

let cached: { rate: number; at: number } | null = null;
const TTL = 60 * 60 * 1000; // 1 hour

/**
 * Returns the multiplier to convert CAD → USD.
 * Falls back to a reasonable estimate if the API is unreachable.
 */
export async function fetchCadToUsd(): Promise<number> {
  if (cached && Date.now() - cached.at < TTL) return cached.rate;
  try {
    const res = await fetch(FOREX_URL);
    if (!res.ok) return cached?.rate ?? 0.73;
    const json = await res.json();
    const rate = json?.rates?.USD;
    if (typeof rate === "number" && rate > 0) {
      cached = { rate, at: Date.now() };
      return rate;
    }
  } catch {
    /* network issues — use cache or fallback */
  }
  return cached?.rate ?? 0.73;
}
