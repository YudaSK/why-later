import { getSupabaseClient } from "./supabase";
import type { EmotionId, RoomNudge, RoomSprint, RoomWin } from "./types";

/** The isolated, purely client-side Judge Demo sandbox route. */
export const DEMO_ROOM_CODE = "DEMO26";

/** Warm, zero-guilt supportive nudges (EN + Manglish) offered as 1-tap chips. */
export const PRESET_NUDGES: readonly string[] = [
  "5 mins only — I'm starting with you",
  "Put the phone down sekejap, jom start!",
  "Ugly first draft counts as a full win",
  "One tiny step je dulu, you got this",
];

const ROOM_CODE_PATTERN = /^[A-Z0-9]{4,8}$/;

/** Unambiguous code alphabet — no O/0/I/1 so codes are always readable aloud. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const RECENT_NUDGE_MS = 15 * 60 * 1000;
const CLOCK_SKEW_MS = 60 * 1000;

/**
 * Normalize a raw room code: strip spaces & hyphens, uppercase, and accept
 * only 4–8 A–Z/0–9 characters. Returns `null` for anything invalid.
 *
 * Example: `" jom-402 "` -> `"JOM402"`.
 */
export function normalizeRoomCode(raw: string): string | null {
  const cleaned = (raw ?? "").replace(/[\s-]+/g, "").toUpperCase();
  return ROOM_CODE_PATTERN.test(cleaned) ? cleaned : null;
}

function makeRandomCode(): string {
  let code = "";
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  }
  return code;
}

/** A random 6-character unambiguous room code (never the reserved DEMO26). */
export function generateRoomCode(): string {
  let code = makeRandomCode();
  while (code === DEMO_ROOM_CODE) {
    code = makeRandomCode();
  }
  return code;
}

/**
 * Remaining seconds of a sprint. `startedAt` is parsed with `Date.parse`;
 * invalid timestamps, non-positive durations, or an already-expired end time
 * all return `0` so a UI can drop the sprint from the live list safely.
 */
export function computeRemainingSeconds(
  startedAt: string,
  durationSec: number,
  nowMs: number = Date.now(),
): number {
  const startMs = Date.parse(startedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(durationSec)) return 0;
  if (durationSec <= 0) return 0;
  const endMs = startMs + durationSec * 1000;
  if (endMs <= nowMs) return 0;
  return Math.ceil((endMs - nowMs) / 1000);
}

/**
 * True when a nudge was created within the past 15 minutes. A slight future
 * clock skew (up to 60s) is still treated as recent; invalid timestamps and
 * anything older return `false`.
 */
export function isRecentNudge(
  createdAt: string,
  nowMs: number = Date.now(),
): boolean {
  const createdMs = Date.parse(createdAt);
  if (!Number.isFinite(createdMs)) return false;
  const ageMs = nowMs - createdMs;
  return ageMs >= -CLOCK_SKEW_MS && ageMs <= RECENT_NUDGE_MS;
}

/** `MM:SS` countdown label; negative or invalid input clamps to `00:00`. */
export function formatCountdown(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

// --- Supabase room operations (all fail soft, never throw) ----------------------

const NOT_CONFIGURED_ERROR =
  "Supabase is not configured yet — rooms need NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.";

function friendlyError(error: { message?: string } | null): string {
  const message = (error?.message ?? "").trim();
  return message === ""
    ? "Something did not go through. Nothing is lost — try again in a moment."
    : message;
}

export type CreateRoomResult =
  | { ok: true; code: string; name: string }
  | { ok: false; error: string };

/** Create a room with a fresh random code. */
export async function createRoom(name: string): Promise<CreateRoomResult> {
  const client = getSupabaseClient();
  const cleanName = name.trim();
  if (!client) return { ok: false, error: NOT_CONFIGURED_ERROR };
  if (!cleanName) return { ok: false, error: "Give the room a name first." };
  // Retry a couple of times on the (astronomically unlikely) code collision.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = generateRoomCode();
    const { error } = await client
      .from("rooms")
      .insert({ code, name: cleanName });
    if (!error) return { ok: true, code, name: cleanName };
    if (error.code !== "23505") return { ok: false, error: friendlyError(error) };
  }
  return {
    ok: false,
    error: "Could not create a room just now. Please try again.",
  };
}

export interface RoomSnapshot {
  roomName: string;
  sprints: RoomSprint[];
  wins: RoomWin[];
  nudges: RoomNudge[];
}

export type FetchRoomSnapshotResult =
  | ({ ok: true } & RoomSnapshot)
  | { ok: false; notFound?: boolean; error: string };

/** Load a room's name plus its sprints, wins, and nudges (newest first). */
export async function fetchRoomSnapshot(
  code: string,
): Promise<FetchRoomSnapshotResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED_ERROR };
  if (code === DEMO_ROOM_CODE) {
    return {
      ok: false,
      error: "The Judge Demo sandbox is simulated and not a real room.",
    };
  }
  try {
    const { data: room, error: roomError } = await client
      .from("rooms")
      .select("name")
      .eq("code", code)
      .maybeSingle();
    if (roomError) return { ok: false, error: friendlyError(roomError) };
    if (!room) {
      return {
        ok: false,
        notFound: true,
        error: "That room code does not match any room. Double-check the code with your friend.",
      };
    }
    const [sprintsRes, winsRes, nudgesRes] = await Promise.all([
      client
        .from("sprints")
        .select("*")
        .eq("room_code", code)
        .order("started_at", { ascending: false }),
      client
        .from("wins")
        .select("*")
        .eq("room_code", code)
        .order("created_at", { ascending: false }),
      client
        .from("nudges")
        .select("*")
        .eq("room_code", code)
        .order("created_at", { ascending: false }),
    ]);
    return {
      ok: true,
      roomName: room.name,
      sprints: (sprintsRes.data ?? []) as unknown as RoomSprint[],
      wins: (winsRes.data ?? []) as unknown as RoomWin[],
      nudges: (nudgesRes.data ?? []) as unknown as RoomNudge[],
    };
  } catch {
    return {
      ok: false,
      error: "Could not load the room just now. Nothing is lost — try again in a moment.",
    };
  }
}

export interface StartRoomSprintInput {
  roomCode: string;
  nickname: string;
  emotion: EmotionId;
  taskLabel: string;
  microStep: string;
  durationSec: number;
}

/**
 * Broadcast the start of a shared sprint. Returns the new sprint id, or
 * `null` (never throws) when Supabase is unconfigured, this is the demo
 * code, or the insert fails — the solo sprint continues regardless.
 */
export async function startRoomSprint(
  input: StartRoomSprintInput,
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || input.roomCode === DEMO_ROOM_CODE) return null;
  try {
    const { data, error } = await client
      .from("sprints")
      .insert({
        room_code: input.roomCode,
        nickname: input.nickname.trim() || "Friend",
        emotion: input.emotion,
        task_label: input.taskLabel,
        micro_step: input.microStep,
        duration_sec: Math.max(1, Math.round(input.durationSec)),
      })
      .select("id")
      .single();
    if (error || !data) return null;
    return String(data.id);
  } catch {
    return null;
  }
}

export interface CompleteRoomSprintInput {
  sprintId: string;
  roomCode: string;
  nickname: string;
  status: "completed" | "extended";
  addedSeconds?: number;
  concreteNote?: string;
  minutesSaved?: number;
}

/**
 * Mark a shared sprint completed or extended (best-effort, never throws).
 * On `extended`, the sprint is restarted as a fresh 10-minute block (new
 * `started_at`); on `completed` with a `concreteNote`, a win row is logged
 * too.
 */
export async function completeRoomSprint(
  input: CompleteRoomSprintInput,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client || input.roomCode === DEMO_ROOM_CODE || !input.sprintId) return;
  try {
    if (input.status === "extended") {
      const added = Math.max(
        0,
        Math.min(7200, Math.round(input.addedSeconds ?? 0)),
      );
      // A fresh 10:00 block: reset `started_at` to now instead of adding
      // onto the (already expired) original start, so every friend's live
      // countdown matches SprintTimer's fresh 10:00 timer.
      await client
        .from("sprints")
        .update({
          status: "extended",
          started_at: new Date().toISOString(),
          duration_sec: added > 0 ? added : 600,
        })
        .eq("id", input.sprintId);
      return;
    }
    await client
      .from("sprints")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", input.sprintId);
    const note = (input.concreteNote ?? "").trim();
    if (note) {
      const minutes = Number.isFinite(input.minutesSaved)
        ? Math.max(0, Math.min(600, Math.round(input.minutesSaved ?? 15)))
        : 15;
      await client.from("wins").insert({
        room_code: input.roomCode,
        nickname: input.nickname.trim() || "Friend",
        concrete_note: note,
        minutes_saved: minutes,
      });
    }
  } catch {
    // Room sync is always best-effort — the solo win already counted.
  }
}

export interface SendRoomNudgeInput {
  roomCode: string;
  fromNickname: string;
  toNickname?: string | null;
  message: string;
}

export type SendRoomNudgeResult = { ok: boolean; error?: string };

/** Send a supportive nudge into the room (never throws). */
export async function sendRoomNudge(
  input: SendRoomNudgeInput,
): Promise<SendRoomNudgeResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: NOT_CONFIGURED_ERROR };
  if (input.roomCode === DEMO_ROOM_CODE) {
    return { ok: false, error: "The demo sandbox is not a real room." };
  }
  const message = input.message.trim();
  if (!message) return { ok: false, error: "Write a little something first." };
  try {
    const { error } = await client.from("nudges").insert({
      room_code: input.roomCode,
      from_nickname: input.fromNickname.trim() || "Friend",
      to_nickname: input.toNickname?.trim() || null,
      message,
    });
    if (error) return { ok: false, error: friendlyError(error) };
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Could not send that just now. Try again in a moment.",
    };
  }
}

export interface RoomSubscriptionHandlers {
  onSprintChange: () => void;
  onWinInsert: (win: RoomWin) => void;
  onNudgeInsert: (nudge: RoomNudge) => void;
}

/**
 * Subscribe to Realtime changes for one room (sprints/wins/nudges filtered
 * by `room_code`). Returns a clean unsubscribe function; when Supabase is
 * unconfigured or this is the demo code, it is a harmless no-op.
 */
export function subscribeToRoom(
  code: string,
  handlers: RoomSubscriptionHandlers,
): () => void {
  const client = getSupabaseClient();
  if (!client || code === DEMO_ROOM_CODE) return () => {};
  const channel = client
    .channel(`room-${code}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "sprints",
        filter: `room_code=eq.${code}`,
      },
      () => handlers.onSprintChange(),
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "wins",
        filter: `room_code=eq.${code}`,
      },
      (payload: { new: Record<string, unknown> }) =>
        handlers.onWinInsert(payload.new as unknown as RoomWin),
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "nudges",
        filter: `room_code=eq.${code}`,
      },
      (payload: { new: Record<string, unknown> }) =>
        handlers.onNudgeInsert(payload.new as unknown as RoomNudge),
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}
