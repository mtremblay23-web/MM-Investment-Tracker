import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Dev-only middleware that mimics the Netlify serverless function
 * /.netlify/functions/yahoo-quote so Yahoo Finance quotes work
 * locally without needing `netlify dev`.
 */
function yahooQuoteProxy(): Plugin {
  return {
    name: "yahoo-quote-proxy",
    configureServer(server) {
      server.middlewares.use(
        "/.netlify/functions/yahoo-quote",
        async (req: any, res: any) => {
          const parsed = new URL(req.url ?? "/", "http://localhost");
          const symbol = parsed.searchParams.get("symbol");
          res.setHeader("Content-Type", "application/json");

          if (!symbol) {
            res.statusCode = 400;
            res.end(JSON.stringify({ price: null }));
            return;
          }

          try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
              symbol
            )}?interval=1d&range=1d`;
            const resp = await fetch(url, {
              headers: { "User-Agent": "MoneyMark/4.0" },
            });
            if (!resp.ok) {
              res.end(JSON.stringify({ price: null, currency: null }));
              return;
            }
            const data = await resp.json();
            const meta = data?.chart?.result?.[0]?.meta;
            res.end(
              JSON.stringify({
                price: meta?.regularMarketPrice ?? null,
                currency: meta?.currency ?? null,
              })
            );
          } catch {
            res.end(JSON.stringify({ price: null, currency: null }));
          }
        }
      );
    },
  };
}

function fearGreedProxy(): Plugin {
  return {
    name: "fear-greed-proxy",
    configureServer(server) {
      server.middlewares.use(
        "/.netlify/functions/fear-greed",
        async (_req: any, res: any) => {
          res.setHeader("Content-Type", "application/json");
          try {
            const resp = await fetch(
              "https://production.dataviz.cnn.io/index/fearandgreed/graphdata",
              { headers: { "User-Agent": "MoneyMark/4.0" } }
            );
            if (!resp.ok) {
              res.end(JSON.stringify({ score: null, label: null, timestamp: null }));
              return;
            }
            const json = await resp.json();
            const fg = json?.fear_and_greed;
            res.end(
              JSON.stringify({
                score: typeof fg?.score === "number" ? Math.round(fg.score) : null,
                label: typeof fg?.rating === "string" ? fg.rating : null,
                timestamp: typeof fg?.timestamp === "string" ? fg.timestamp : null,
              })
            );
          } catch {
            res.end(JSON.stringify({ score: null, label: null, timestamp: null }));
          }
        }
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), yahooQuoteProxy(), fearGreedProxy()],
});
