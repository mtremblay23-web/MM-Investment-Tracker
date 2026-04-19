const BASE = "https://finnhub.io/api/v1";

export interface QuoteResult {
  c: number;
  d: number;
  dp: number;
  h: number;
  l: number;
  o: number;
  pc: number;
  t: number;
}

export async function fetchQuote(
  symbol: string,
  token: string
): Promise<number | null> {
  if (!token) return null;
  const u = `${BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(token)}`;
  const res = await fetch(u);
  if (!res.ok) return null;
  const data = (await res.json()) as QuoteResult;
  if (data.c > 0) return data.c;
  return null;
}

export interface Profile2 {
  marketCapitalization?: number;
  name?: string;
}

export async function fetchProfile2(
  symbol: string,
  token: string
): Promise<{ marketCapMillions: number | null; name: string | null }> {
  if (!token) return { marketCapMillions: null, name: null };
  const u = `${BASE}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(token)}`;
  const res = await fetch(u);
  if (!res.ok) return { marketCapMillions: null, name: null };
  const data = (await res.json()) as Profile2;
  const mcap = data.marketCapitalization;
  return {
    marketCapMillions:
      mcap != null && mcap > 0 ? mcap / 1e6 : null,
    name: data.name ?? null,
  };
}
