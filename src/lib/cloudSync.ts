import { supabase } from "./supabase";
import type { AppState } from "../types";

const TABLE = "app_state";
const DEBOUNCE_MS = 2000;

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let lastSaveOk = true;

export function getLastSaveOk(): boolean {
  return lastSaveOk;
}

export type SaveResult =
  | { ok: true }
  | { ok: false; reason: "error"; message: string }
  | { ok: false; reason: "conflict"; cloudState: AppState };

export async function loadCloudState(
  userId: string
): Promise<AppState | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .select("state")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.warn("Cloud load failed:", error.message);
    return null;
  }
  if (!data) return null;
  return data.state as AppState;
}

export async function saveCloudStateNow(
  userId: string,
  state: AppState
): Promise<boolean> {
  const result = await saveCloudStateWithConflict(userId, state);
  return result.ok;
}

export async function saveCloudStateWithConflict(
  userId: string,
  state: AppState
): Promise<SaveResult> {
  if (!supabase) return { ok: false, reason: "error", message: "No supabase client" };

  try {
    const cloud = await loadCloudState(userId);
    if (cloud && cloud.version > state.version) {
      return { ok: false, reason: "conflict", cloudState: cloud };
    }

    const nextState = { ...state, version: state.version + 1 };
    const payload = {
      user_id: userId,
      state: nextState,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from(TABLE).upsert(payload, {
      onConflict: "user_id",
    });

    lastSaveOk = !error;
    if (error) {
      lastError = error.message;
      console.warn("Cloud sync save failed:", error.message);
      return { ok: false, reason: "error", message: error.message };
    }

    lastError = null;
    return { ok: true };
  } catch (e: any) {
    lastSaveOk = false;
    lastError = e?.message ?? "Unknown error";
    return { ok: false, reason: "error", message: lastError! };
  }
}

export function resolveConflict(
  _userId: string,
  localState: AppState,
  cloudState: AppState
): AppState {
  return cloudState.version >= localState.version ? cloudState : localState;
}

let lastError: string | null = null;
export function getLastSyncError(): string | null {
  return lastError;
}

export function saveCloudState(userId: string, state: AppState): void {
  if (!supabase) return;
  if (saveTimer) clearTimeout(saveTimer);

  saveTimer = setTimeout(async () => {
    await saveCloudStateNow(userId, state);
  }, DEBOUNCE_MS);
}
