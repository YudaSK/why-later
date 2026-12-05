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
 * Clean a When-Then action so the composed sentence
 * `When [trigger], I will [action]` never reads "I will I open the file…".
 *
 * - Strips a leading `i will ` (or a lone `i ` before a word),
 *   case-insensitively.
 * - After stripping, lowercases a leading English verb-cased letter
 *   (`Open` -> `open`) so the sentence flows as one line. A first word that
 *   is not simple verb-case (e.g. `FYP`, `YouTube`) is left untouched.
 * - Actions without an `I` / `I will` prefix are returned unchanged.
 */
export function formatActionAfterIWill(action: string): string {
  let text = (action ?? "").trim();
  if (!text) return text;

  let stripped = false;
  const withoutIWill = text.replace(/^i\s+will\s+/i, "");
  if (withoutIWill !== text) {
    text = withoutIWill;
    stripped = true;
  } else {
    const withoutI = text.replace(/^i\s+(?=\p{L})/iu, "");
    if (withoutI !== text) {
      text = withoutI;
      stripped = true;
    }
  }

  if (stripped) {
    // Verb-cased first letter ("Open the file") -> lowercase mid-sentence.
    text = text.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase());
  }
  return text;
}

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
