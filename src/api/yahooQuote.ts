/**
 * Yahoo Finance quote via Netlify serverless function.
 * The function proxies the request server-side, avoiding CORS.
 *
 * Locally (without `netlify dev`) this will 404 → returns null,
 * and the caller falls through to CSV price.
 * On Netlify the function is auto-deployed and works immediately.
 */
export async function fetchYahooQuote(
  symbol: string
): Promise<{ price: number; currency: string } | null> {
  try {
    const url = `/.netlify/functions/yahoo-quote?symbol=${encodeURIComponent(symbol)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (typeof data.price === "number" && data.price > 0) {
      return {
        price: data.price,
        currency: typeof data.currency === "string" ? data.currency : "USD",
      };
    }
    return null;
  } catch {
    return null;
  }
}
