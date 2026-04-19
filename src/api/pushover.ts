import type { TrackerAlert } from "../alertsEngine";

const PUSHOVER_URL = "https://api.pushover.net/1/messages.json";

export async function sendPushoverAlert(
  userKey: string,
  appToken: string,
  alert: TrackerAlert
): Promise<boolean> {
  if (!userKey || !appToken) return false;

  const priorityMap: Record<TrackerAlert["severity"], number> = {
    info: -1,
    buy: 0,
    warning: 0,
    sell: 1,
  };

  const body = new URLSearchParams({
    token: appToken,
    user: userKey,
    title: `Money Mark: ${alert.title}`,
    message: alert.detail,
    priority: String(priorityMap[alert.severity] ?? 0),
    sound: alert.severity === "sell" ? "siren" : "pushover",
  });

  try {
    const res = await fetch(PUSHOVER_URL, {
      method: "POST",
      body,
    });
    return res.ok;
  } catch {
    return false;
  }
}
