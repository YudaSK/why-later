import { generateMicroStep } from "@/lib/ilmu-ai";
import type { AdaptiveProfile, EmotionId, TonePreference } from "@/lib/types";

const EMOTION_IDS: readonly EmotionId[] = [
  "overwhelmed",
  "blank",
  "bored",
  "anxious",
  "exhausted",
];
const TONES: readonly TonePreference[] = ["calm", "direct", "manglish"];

function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 });
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Safely validate an optional `profile` (AdaptiveProfile) from the request.
 * Malformed profiles are ignored (null) rather than rejected, so a broken
 * client payload never blocks a rescue.
 */
function sanitizeProfile(value: unknown): AdaptiveProfile | null {
  if (!isPlainRecord(value)) return null;
  const { archetype, insight, scrollBreakerSeconds, defaultEmotion, tone } =
    value;
  const { microStepStyle, starterIntention } = value;
  if (typeof archetype !== "string" || archetype.trim() === "") return null;
  if (typeof insight !== "string" || insight.trim() === "") return null;
  if (scrollBreakerSeconds !== 5 && scrollBreakerSeconds !== 10) return null;
  if (!EMOTION_IDS.includes(defaultEmotion as EmotionId)) return null;
  if (!TONES.includes(tone as TonePreference)) return null;
  if (typeof microStepStyle !== "string" || microStepStyle.trim() === "") {
    return null;
  }
  if (!isPlainRecord(starterIntention)) return null;
  const { trigger, action } = starterIntention;
  if (typeof trigger !== "string" || trigger.trim() === "") return null;
  if (typeof action !== "string" || action.trim() === "") return null;
  return {
    archetype,
    insight,
    scrollBreakerSeconds,
    defaultEmotion: defaultEmotion as EmotionId,
    tone: tone as TonePreference,
    microStepStyle,
    starterIntention: { trigger, action },
  };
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
  const { task, emotion, shrinkLevel, profile } = body;

  if (typeof task !== "string" || task.trim().length < 1) {
    return badRequest("A task is required (1–300 characters).");
  }
  if (task.trim().length > 300) {
    return badRequest("Task must be 300 characters or fewer.");
  }
  if (typeof emotion !== "string" || !EMOTION_IDS.includes(emotion as EmotionId)) {
    return badRequest(
      "Emotion must be one of: overwhelmed, blank, bored, anxious, exhausted.",
    );
  }

  let level: 1 | 2 = 1;
  if (shrinkLevel !== undefined) {
    if (shrinkLevel !== 1 && shrinkLevel !== 2) {
      return badRequest("shrinkLevel must be 1 or 2.");
    }
    level = shrinkLevel;
  }

  const safeProfile = profile === undefined ? null : sanitizeProfile(profile);

  const result = await generateMicroStep({
    task: task.trim(),
    emotion: emotion as EmotionId,
    shrinkLevel: level,
    profile: safeProfile,
  });
  return Response.json(result, { status: 200 });
}
