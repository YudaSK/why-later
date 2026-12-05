/**
 * When-Then phone trigger helpers.
 *
 * Shared by the Triggers page components so the Rescue URL handed to iOS
 * Shortcuts / Android Modes & Routines is always built the same way:
 * `<origin>/?rescue=<app>` — never gated behind a survey or login.
 */

export interface HookAppPreset {
  /** Clean lowercase id used in the `?rescue=` query param. */
  id: string;
  /** Friendly chip label shown in the UI. */
  label: string;
}

/** Preset scroll apps a user can hook with a rescue trigger. */
export const HOOK_APPS: readonly HookAppPreset[] = [
  { id: "tiktok", label: "TikTok" },
  { id: "instagram", label: "Instagram" },
  { id: "shorts", label: "YouTube Shorts" },
  { id: "x", label: "X" },
  { id: "youtube", label: "YouTube" },
];

const DEFAULT_APP = "tiktok";

/**
 * Build the deep-link Rescue URL for a scroll app.
 *
 * - Trailing slashes are stripped from the origin.
 * - The app id is trimmed, lowercased, and URI-encoded.
 * - An empty/whitespace app falls back to `tiktok`.
 *
 * Example: `buildRescueUrl("https://why-later.vercel.app", "tiktok")`
 * -> `"https://why-later.vercel.app/?rescue=tiktok"`
 */
export function buildRescueUrl(origin: string, app: string): string {
  const cleanOrigin = (origin ?? "").trim().replace(/\/+$/, "");
  const cleanApp = (app ?? "").trim().toLowerCase();
  const safeApp = cleanApp === "" ? DEFAULT_APP : cleanApp;
  return `${cleanOrigin}/?rescue=${encodeURIComponent(safeApp)}`;
}
