import type { AdaptiveProfile, SoloWinRecord, WhenThenRule } from "./types";

const KEYS = {
  profile: "whylater:profile",
  rules: "whylater:rules",
  soloWins: "whylater:solo-wins",
  nickname: "whylater:nickname",
  joinedRoom: "whylater:joined-room",
} as const;

const MAX_SOLO_WINS = 50;

/** SSR-safe: read a raw string from localStorage, or null when unavailable. */
function readRaw(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** SSR-safe: write a raw string to localStorage (no-op server-side or on failure). */
function writeRaw(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage full or blocked — fail silently; the app must never crash here.
  }
}

/** SSR-safe: remove a key from localStorage (no-op server-side or on failure). */
function removeRaw(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore — never crash the app over storage cleanup.
  }
}

/** JSON-parse-safe: parse stored JSON, returning null for missing/corrupted data. */
function readJson<T>(key: string): T | null {
  const raw = readRaw(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return (parsed ?? null) as T;
  } catch {
    // Corrupted JSON — treat as absent so the app can self-heal on next save.
    return null;
  }
}

// --- Adaptive profile -------------------------------------------------------

export function loadProfile(): AdaptiveProfile | null {
  return readJson<AdaptiveProfile>(KEYS.profile);
}

export function saveProfile(profile: AdaptiveProfile): void {
  writeRaw(KEYS.profile, JSON.stringify(profile));
}

export function clearProfile(): void {
  removeRaw(KEYS.profile);
}

// --- When-Then rules ---------------------------------------------------------

export function loadRules(): WhenThenRule[] {
  const parsed = readJson<unknown>(KEYS.rules);
  // Valid JSON that is not an array (e.g. `{}` or `123`) must not leak through
  // as a bogus "list" — treat it as absent so callers always get a real array.
  return Array.isArray(parsed) ? (parsed as WhenThenRule[]) : [];
}

export function saveRules(rules: WhenThenRule[]): void {
  writeRaw(KEYS.rules, JSON.stringify(rules));
}

// --- Solo win history ---------------------------------------------------------

export function loadSoloWins(): SoloWinRecord[] {
  const parsed = readJson<unknown>(KEYS.soloWins);
  return Array.isArray(parsed) ? (parsed as SoloWinRecord[]) : [];
}

/**
 * Append a solo win, keeping only the latest `MAX_SOLO_WINS` entries
 * (newest first) so the private history stays bounded.
 */
export function appendSoloWin(win: SoloWinRecord): SoloWinRecord[] {
  const wins = [win, ...loadSoloWins()].slice(0, MAX_SOLO_WINS);
  writeRaw(KEYS.soloWins, JSON.stringify(wins));
  return wins;
}

// --- Room identity -------------------------------------------------------------

export function loadNickname(): string | null {
  return readRaw(KEYS.nickname);
}

export function saveNickname(nickname: string): void {
  writeRaw(KEYS.nickname, nickname);
}

export interface JoinedRoom {
  code: string;
}

export function loadJoinedRoom(): JoinedRoom | null {
  return readJson<JoinedRoom>(KEYS.joinedRoom);
}

export function saveJoinedRoom(room: JoinedRoom): void {
  writeRaw(KEYS.joinedRoom, JSON.stringify(room));
}

/** Leave any joined room so solo rescues stop broadcasting to it. */
export function clearJoinedRoom(): void {
  removeRaw(KEYS.joinedRoom);
}
