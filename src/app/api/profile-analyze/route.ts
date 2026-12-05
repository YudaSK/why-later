import { analyzeProfile } from "@/lib/ilmu-ai";
import type { TonePreference } from "@/lib/types";

const TONES: readonly TonePreference[] = ["calm", "direct", "manglish"];

function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 });
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidShortAnswer(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= 1 &&
    value.trim().length <= 120
  );
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  if (!isPlainRecord(body)) {
    return badRequest("Request body must be a JSON object.");
  }
  const { trap, blocker, tone } = body;

  if (!isValidShortAnswer(trap)) {
    return badRequest("A trap is required (1–120 characters).");
  }
  if (!isValidShortAnswer(blocker)) {
    return badRequest("A blocker is required (1–120 characters).");
  }
  if (typeof tone !== "string" || !TONES.includes(tone as TonePreference)) {
    return badRequest("Tone must be calm, direct, or manglish.");
  }

  const result = await analyzeProfile({
    trap: trap.trim(),
    blocker: blocker.trim(),
    tone: tone as TonePreference,
  });
  return Response.json(result, { status: 200 });
}
