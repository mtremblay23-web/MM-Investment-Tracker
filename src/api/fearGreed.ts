/**
 * CNN Fear & Greed index — fetched via Netlify serverless proxy
 * to avoid CORS issues on mobile browsers (iOS Chrome / Safari).
 */

export interface FearGreedData {
  score: number;
  label: string;
  timestamp: string;
}

export async function fetchFearGreed(): Promise<FearGreedData | null> {
  try {
    const res = await fetch("/.netlify/functions/fear-greed");
    if (!res.ok) return null;
    const json = await res.json();
    if (typeof json.score !== "number") return null;
    return {
      score: json.score,
      label: typeof json.label === "string" ? json.label : "",
      timestamp:
        typeof json.timestamp === "string"
          ? json.timestamp
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
