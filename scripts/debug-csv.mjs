/**
 * Drag your real CSV file onto this script (or pass the path as an argument).
 * It prints EXACTLY what the parser would see: every cell, the detected
 * headers, and where each stock's data starts.
 *
 * Usage:   node scripts/debug-csv.mjs "C:\path\to\your\file.csv"
 */
import fs from "node:fs";

const filePath = process.argv[2];
if (!filePath) {
  console.log("Usage: node scripts/debug-csv.mjs path/to/file.csv");
  process.exit(1);
}

const raw = fs.readFileSync(filePath, "utf8");
const lines = raw.split(/\r?\n/);
const nonEmpty = lines.filter((l) => l.trim().length > 0);

console.log("=== RAW FILE INFO ===");
console.log("Total lines (including blank):", lines.length);
console.log("Non-empty lines:", nonEmpty.length);
console.log();

console.log("=== FIRST 30 NON-EMPTY LINES ===");
nonEmpty.slice(0, 30).forEach((l, i) => {
  const cols = l.split(",");
  const tag = cols.length > 1 ? `  [${cols.length} cols]` : "";
  console.log(`  ${String(i + 1).padStart(3)}| ${l}${tag}`);
});
console.log();

const firstLineCols = lines[0]?.split(",").length ?? 0;
console.log("Columns in first line:", firstLineCols);

if (firstLineCols > 1) {
  console.log("\n>>> This looks like a MULTI-COLUMN CSV (comma-separated).");
  console.log(">>> The parser will use the normal column-based mode.");
  console.log(">>> Header row:", lines[0]);
} else {
  console.log("\n>>> This looks like a SINGLE-COLUMN file (one value per line).");
  console.log(">>> The parser reads groups of N cells starting from the top.");

  console.log("\n=== TRYING DIFFERENT STRIDES ===");
  for (const stride of [10, 11, 12, 13]) {
    const chunks = Math.floor((nonEmpty.length - stride) / stride);
    const leftover = (nonEmpty.length - stride) % stride;
    const firstDataCell = nonEmpty[stride] ?? "(none)";
    console.log(
      `  Stride ${stride}: ${chunks} stocks, ${leftover} leftover cells, first data cell = "${firstDataCell}"`
    );
  }

  console.log("\n=== HEADER CANDIDATES (first 13 cells) ===");
  nonEmpty.slice(0, 13).forEach((l, i) => {
    console.log(`  cell[${i}] = "${l.trim()}"`);
  });

  const tryStride = (n) => {
    console.log(`\n=== DATA WITH STRIDE ${n} ===`);
    const headers = nonEmpty.slice(0, n);
    const dataStart = n;
    const chunks = Math.floor((nonEmpty.length - dataStart) / n);
    for (let c = 0; c < Math.min(chunks, 5); c++) {
      const base = dataStart + c * n;
      console.log(`\n  --- Stock ${c + 1} (cells ${base}–${base + n - 1}) ---`);
      for (let j = 0; j < n; j++) {
        const hdr = headers[j]?.trim() ?? "?";
        const val = nonEmpty[base + j]?.trim() ?? "(missing)";
        console.log(`    [${j}] ${hdr.padEnd(20)} => ${val}`);
      }
    }
  };

  tryStride(11);
  tryStride(10);
}

console.log("\n=== DONE ===");
console.log("Copy-paste this output into chat so we can fix the parser.");
