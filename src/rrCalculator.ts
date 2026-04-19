/**
 * Daily-adjusted Green/Red channel prices using CAGR from base date.
 */
export function dynamicChannelPrices(
  initialGreen: number,
  initialRed: number,
  cagrPercent: number,
  baseDateIso: string,
  asOf: Date = new Date()
): { green: number; red: number } {
  const base = new Date(baseDateIso + "T12:00:00");
  if (Number.isNaN(base.getTime())) {
    return { green: initialGreen, red: initialRed };
  }
  const msPerDay = 86400000;
  const days = Math.max(0, (asOf.getTime() - base.getTime()) / msPerDay);
  const years = days / 365.25;
  const factor = Math.pow(1 + cagrPercent / 100, years);
  return {
    green: initialGreen * factor,
    red: initialRed * factor,
  };
}

/**
 * Live R/R score 1–10 per spec (log interpolation).
 * 10 = cheap (green), 1 = expensive (red).
 */
export function rrScoreFromPrice(
  currentPrice: number,
  dynamicGreen: number,
  dynamicRed: number
): number | null {
  if (
    currentPrice <= 0 ||
    dynamicGreen <= 0 ||
    dynamicRed <= 0 ||
    dynamicGreen >= dynamicRed
  ) {
    return null;
  }
  const lg = Math.log(dynamicGreen);
  const lr = Math.log(dynamicRed);
  const lc = Math.log(currentPrice);
  const denom = lr - lg;
  if (denom === 0) return null;
  let score = 10 - (9 * (lc - lg)) / denom;
  if (score > 10) score = 10;
  if (score < 1) score = 1;
  return Math.round(score * 100) / 100;
}
