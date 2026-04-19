/**
 * Test: simulate single-column CSV with the real 10-cell pattern.
 * Run: node scripts/test-csv-parse.mjs
 */

const STRIDE = 10;

// No header row — just repeating 10-cell groups
const sampleFile = `RWM
PROSHR SHORT RUSS ETF-NEW
3,218.91
$16.02
$17.41
$51,566.86
$56,045.81
-$4,478.95
-7.99%
25.59%
BOXX
ALPHA 1-3MTH BOX ETF
441
$116.24
$113.34
$51,261.84
$49,983.50
$1,278.34
2.56%
25.44%
IZEA
IZEA WORLDWIDE INC-NEW
6,882
$3.65
$4.38
$25,119.30
$30,120.73
-$5,001.43
-16.60%
12.46%`;

const cells = sampleFile.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
console.log("Total non-empty cells:", cells.length);
console.log("Expected stocks:", Math.floor(cells.length / STRIDE));
console.log("Leftover cells:", cells.length % STRIDE);
console.log();

const chunks = Math.floor(cells.length / STRIDE);

for (let c = 0; c < chunks; c++) {
  const base = c * STRIDE;
  const symbol = cells[base + 0].toUpperCase().replace(/\s+/g, "");
  const name = cells[base + 1];
  const qty = cells[base + 2].replace(/[$,]/g, "");
  const avgCost = cells[base + 4].replace(/[$,]/g, "");
  const bookCost = cells[base + 6].replace(/[$,]/g, "");

  console.log(`${symbol}:`);
  console.log(`  Name:      ${name}`);
  console.log(`  Shares:    ${qty}`);
  console.log(`  Avg Cost:  ${avgCost}`);
  console.log(`  Book Cost: ${bookCost}`);
  console.log(`  (Price from CSV ignored — Finnhub used instead)`);
  console.log();
}

console.log("Done — if all three stocks show correct Symbol, Shares, Avg Cost, and Book Cost, the parser works.");
