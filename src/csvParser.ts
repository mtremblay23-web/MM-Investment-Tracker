import type { PositionRow } from "./types";

export interface CsvParseResult {
  positions: PositionRow[];
  headersFound: string[];
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/*  Entry point — auto-detect single-column vs normal multi-column    */
/* ------------------------------------------------------------------ */

export function parsePortfolioCsv(text: string): CsvParseResult {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    return {
      positions: [],
      headersFound: [],
      warnings: ["File is empty or too short."],
    };
  }

  const firstRowCols = rows[0].filter((c) => c.trim().length > 0).length;
  if (firstRowCols <= 1) {
    return parseSingleColumn(rows);
  }
  return parseMultiColumn(rows);
}

/* ------------------------------------------------------------------ */
/*  Single-column format (your broker's export)                       */
/*                                                                    */
/*  Repeating 10-cell pattern — NO header row:                        */
/*    0  Symbol                                                       */
/*    1  Stock name (ignored)                                         */
/*    2  Quantity              ← imported                             */
/*    3  Current price         ← ignored (Finnhub used instead)       */
/*    4  Avg cost              ← imported                             */
/*    5  Market value          ← ignored (recalculated from Finnhub)  */
/*    6  Book cost             ← imported                             */
/*    7  Gain/Loss $           ← ignored                              */
/*    8  Gain/Loss %           ← ignored                              */
/*    9  % of portfolio        ← ignored                              */
/* ------------------------------------------------------------------ */

const STRIDE = 10;

function parseSingleColumn(rows: string[][]): CsvParseResult {
  const warnings: string[] = [];
  const cells = rows.map((r) => r[0]?.trim() ?? "").filter((c) => c.length > 0);

  if (cells.length < STRIDE) {
    warnings.push(`Only ${cells.length} non-empty cells — need at least ${STRIDE} for one position.`);
    return { positions: [], headersFound: [], warnings };
  }

  const chunks = Math.floor(cells.length / STRIDE);
  const leftover = cells.length % STRIDE;
  if (leftover > 0) {
    warnings.push(
      `${leftover} extra cell(s) at the end don't fit a full 10-cell group — they were ignored.`
    );
  }

  const positions: PositionRow[] = [];

  for (let c = 0; c < chunks; c++) {
    const base = c * STRIDE;

    const symRaw = cells[base + 0];
    const symbol = symRaw.toUpperCase().replace(/\s+/g, "");
    if (!symbol) continue;

    const shares = parseNum(cells[base + 2]);
    const csvPrice = parseNum(cells[base + 3]);
    const avgCost = parseNum(cells[base + 4]);
    const bookCost = parseNum(cells[base + 6]);

    if (shares == null || shares <= 0) {
      warnings.push(`Skipped ${symbol}: could not read share count from "${cells[base + 2]}".`);
      continue;
    }

    const finalAvg =
      avgCost != null && avgCost > 0
        ? avgCost
        : bookCost != null && bookCost > 0
          ? bookCost / shares
          : 0;

    positions.push({
      symbol,
      shares,
      avgCost: finalAvg,
      csvPrice: csvPrice != null && csvPrice > 0 ? csvPrice : undefined,
    });
  }

  if (positions.length === 0) {
    warnings.push("No valid positions found.");
  }

  return {
    positions,
    headersFound: ["(single-column 10-cell pattern)"],
    warnings,
  };
}

/* ------------------------------------------------------------------ */
/*  Normal multi-column CSV (Symbol, Shares, … in one header row)     */
/* ------------------------------------------------------------------ */

function norm(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[|/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[_-]+/g, " ")
    .trim();
}

const MC_SYM = new Set(["symbol", "ticker", "sym", "stock", "instrument", "name"]);
const MC_QTY = new Set(["shares", "quantity", "qty", "units", "position", "share count"]);
const MC_AVG = new Set(["avg cost", "average cost", "cost basis", "avg price", "average price"]);
const MC_PX = new Set(["price", "last price", "current price", "market price", "quote"]);
const MC_VAL = new Set(["market value", "value", "mkt value", "mkt val", "total value", "current value"]);
const MC_BOOK = new Set(["book cost", "total cost"]);

function parseMultiColumn(rows: string[][]): CsvParseResult {
  const warnings: string[] = [];
  const headerCells = rows[0].map(norm);
  let symIdx = -1;
  let sharesIdx = -1;
  let avgIdx = -1;
  let lastPriceIdx = -1;
  let valueIdx = -1;
  let bookCostIdx = -1;

  headerCells.forEach((h, i) => {
    if (MC_SYM.has(h)) symIdx = i;
    else if (MC_QTY.has(h)) sharesIdx = i;
    else if (MC_AVG.has(h)) avgIdx = i;
    else if (MC_VAL.has(h)) valueIdx = i;
    else if (MC_PX.has(h)) lastPriceIdx = i;
    else if (MC_BOOK.has(h)) bookCostIdx = i;
  });

  if (symIdx < 0) {
    warnings.push('No symbol column found. Use a header like "Symbol" or "Ticker".');
    return { positions: [], headersFound: headerCells, warnings };
  }

  const positions: PositionRow[] = [];

  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    if (line.every((c) => !c.trim())) continue;

    const symRaw = line[symIdx]?.trim();
    if (!symRaw) continue;
    const symbol = symRaw.toUpperCase().replace(/\s+/g, "");

    const getNum = (idx: number): number | undefined => {
      if (idx < 0) return undefined;
      return parseNum(line[idx] ?? "");
    };

    let shares = getNum(sharesIdx) ?? 0;
    let avgCost = getNum(avgIdx) ?? 0;
    const bookCost = getNum(bookCostIdx);
    const lastPrice = getNum(lastPriceIdx);
    let marketValue = getNum(valueIdx);

    if (shares > 0 && avgCost <= 0 && bookCost != null && bookCost > 0) {
      avgCost = bookCost / shares;
    }
    if (marketValue == null && shares > 0 && lastPrice != null && lastPrice > 0) {
      marketValue = shares * lastPrice;
    }
    if (shares <= 0 && marketValue != null && lastPrice != null && lastPrice > 0) {
      shares = marketValue / lastPrice;
    }
    if (shares <= 0 && marketValue != null && avgCost > 0) {
      shares = marketValue / avgCost;
    }
    if (shares <= 0) {
      warnings.push(`Skipped ${symbol}: could not determine share count.`);
      continue;
    }

    positions.push({
      symbol,
      shares,
      avgCost,
      marketValue: marketValue ?? undefined,
    });
  }

  if (positions.length === 0) {
    warnings.push("No valid position rows were imported.");
  }

  return { positions, headersFound: headerCells, warnings };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

function parseNum(raw: string): number | undefined {
  const s = raw.replace(/[$,]/g, "").replace(/%/g, "").trim();
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;

  const pushCell = () => {
    row.push(cur);
    cur = "";
  };
  const pushRow = () => {
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") pushCell();
      else if (c === "\r") continue;
      else if (c === "\n") {
        pushCell();
        pushRow();
      } else cur += c;
    }
  }
  pushCell();
  if (row.some((x) => x.length > 0)) pushRow();
  else if (rows.length === 0) rows.push(row);

  return rows;
}
