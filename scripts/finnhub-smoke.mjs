/**
 * One-off: read .env VITE_FINNHUB_API_KEY and ping Finnhub (does not print the key).
 * Run: node scripts/finnhub-smoke.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, "..", ".env");
let key = "";
try {
  const text = fs.readFileSync(envPath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^VITE_FINNHUB_API_KEY=(.*)$/);
    if (m) key = m[1].trim().replace(/^["']|["']$/g, "");
  }
} catch {
  console.log("FAIL: could not read .env");
  process.exit(1);
}

if (!key) {
  console.log("FAIL: VITE_FINNHUB_API_KEY is empty in .env");
  process.exit(1);
}

const url = `https://finnhub.io/api/v1/quote?symbol=AAPL&token=${encodeURIComponent(key)}`;
const res = await fetch(url);
const d = await res.json();
if (typeof d.c === "number" && d.c > 0) {
  console.log("OK: Finnhub accepted the key. Sample quote (AAPL):", d.c);
  process.exit(0);
}
console.log("FAIL: Finnhub response:", JSON.stringify(d));
process.exit(1);
