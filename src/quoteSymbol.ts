/** Finnhub (or other API) symbol; blank = use portfolio/holding ticker as-is. */
export function quoteSymbolForApi(
  portfolioSymbol: string,
  quoteSymbol: string | null | undefined
): string {
  const q = quoteSymbol?.trim();
  return q && q.length > 0 ? q : portfolioSymbol;
}

export type QuoteTarget = {
  portfolioSymbol: string;
  quoteSymbol: string;
};
