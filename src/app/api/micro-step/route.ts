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

const PROFILE_TEXT_MAX = 200;

/**
 * Trim a profile string and cap it at `PROFILE_TEXT_MAX` characters.
 * Returns null for non-strings, empty, or over-length values so oversized
 * (likely hostile) payloads are rejected instead of silently accepted.
 */
function boundedProfileText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > PROFILE_TEXT_MAX) return null;
  return trimmed.slice(0, PROFILE_TEXT_MAX);
}

/**
 * Safely validate an optional `profile` (AdaptiveProfile) from the request.
 * Malformed profiles are ignored (null) rather than rejected, so a broken
 * client payload never blocks a rescue. All free-text fields are capped at
 * 200 characters after trimming.
 */
function sanitizeProfile(value: unknown): AdaptiveProfile | null {
  if (!isPlainRecord(value)) return null;
  const { archetype, insight, scrollBreakerSeconds, defaultEmotion, tone } =
    value;
  const { microStepStyle, starterIntention } = value;
  const safeArchetype = boundedProfileText(archetype);
  if (!safeArchetype) return null;
  const safeInsight = boundedProfileText(insight);
  if (!safeInsight) return null;
  if (scrollBreakerSeconds !== 5 && scrollBreakerSeconds !== 10) return null;
  if (!EMOTION_IDS.includes(defaultEmotion as EmotionId)) return null;
  if (!TONES.includes(tone as TonePreference)) return null;
  const safeMicroStepStyle = boundedProfileText(microStepStyle);
  if (!safeMicroStepStyle) return null;
  if (!isPlainRecord(starterIntention)) return null;
  const { trigger, action } = starterIntention;
  const safeTrigger = boundedProfileText(trigger);
  if (!safeTrigger) return null;
  const safeAction = boundedProfileText(action);
  if (!safeAction) return null;
  return {
    archetype: safeArchetype,
    insight: safeInsight,
    scrollBreakerSeconds,
    defaultEmotion: defaultEmotion as EmotionId,
    tone: tone as TonePreference,
    microStepStyle: safeMicroStepStyle,
    starterIntention: { trigger: safeTrigger, action: safeAction },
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
