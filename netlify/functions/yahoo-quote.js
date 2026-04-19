/**
 * Netlify serverless function — proxies Yahoo Finance quotes.
 * Runs server-side so there are no CORS issues.
 *
 * Usage: /.netlify/functions/yahoo-quote?symbol=GSI.V
 * Returns: { price: 1.20, currency: "CAD" } or { price: null }
 */
exports.handler = async (event) => {
  const symbol = event.queryStringParameters?.symbol;

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  if (!symbol) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: "Missing ?symbol= parameter", price: null }),
    };
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=1d&range=1d`;

    const res = await fetch(url, {
      headers: { "User-Agent": "MoneyMark/4.0" },
    });

    if (!res.ok) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ price: null, currency: null }),
      };
    }

    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    const price = meta?.regularMarketPrice ?? null;
    const currency = meta?.currency ?? null;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ price, currency }),
    };
  } catch (err) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ price: null, currency: null, error: String(err) }),
    };
  }
};
