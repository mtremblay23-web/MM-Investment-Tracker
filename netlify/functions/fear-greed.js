/**
 * Netlify serverless function — proxies CNN Fear & Greed data.
 * Bypasses CORS restrictions on mobile browsers (iOS Chrome/Safari).
 *
 * Usage: /.netlify/functions/fear-greed
 */
exports.handler = async () => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const url =
      "https://production.dataviz.cnn.io/index/fearandgreed/graphdata";
    const res = await fetch(url, {
      headers: { "User-Agent": "MoneyMark/4.0" },
    });

    if (!res.ok) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ score: null, label: null, timestamp: null }),
      };
    }

    const json = await res.json();
    const fg = json?.fear_and_greed;
    const score =
      typeof fg?.score === "number" ? Math.round(fg.score) : null;
    const label = typeof fg?.rating === "string" ? fg.rating : null;
    const timestamp =
      typeof fg?.timestamp === "string" ? fg.timestamp : null;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ score, label, timestamp }),
    };
  } catch (err) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        score: null,
        label: null,
        timestamp: null,
        error: err.message,
      }),
    };
  }
};
