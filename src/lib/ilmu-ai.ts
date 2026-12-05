import { getEmotionMeta } from "./emotions";
import type {
  AdaptiveProfile,
  EmotionId,
  MicroStepResponse,
  TonePreference,
} from "./types";

/**
 * Server-only ILMU AI service.
 *
 * Reads `ILMU_API_KEY` from `process.env` and must only be imported from
 * server code (Next.js Route Handlers under `src/app/api`). It never sends
 * the key (or any other secret) to the client, and every failure mode —
 * missing key, HTTP error, timeout, malformed LLM text — degrades to a
 * high-quality deterministic fallback so the UI never hangs or crashes.
 */

const DEFAULT_BASE_URL = "https://api.ilmu.ai/v1";
const DEFAULT_MODEL = "ilmu-mini-v3.3";
const TIMEOUT_MS = 5000;

type AiSource = "ilmu" | "fallback";

// --- Shared JSON safety helpers -----------------------------------------------

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length >= 1
    ? value.trim()
    : null;
}

/**
 * Extract and parse the first valid JSON object from arbitrary LLM text.
 * Safely strips markdown code fences (```json ... ```), ignores surrounding
 * prose, and never throws — returns null when no valid object is found.
 */
export function extractJsonObject(
  text: string,
): Record<string, unknown> | null {
  if (typeof text !== "string") return null;
  const unfenced = text
    .replace(/^\s*```(?:json|JSON)?\s*\n?/, "")
    .replace(/\n?\s*```\s*$/, "")
    .trim();
  for (const candidate of [text, unfenced]) {
    for (const objectText of scanTopLevelObjects(candidate)) {
      try {
        const parsed: unknown = JSON.parse(objectText);
        if (isPlainObject(parsed)) return parsed;
      } catch {
        // Not parseable — try the next candidate object.
      }
    }
  }
  return null;
}

/** Scan text for brace-balanced top-level objects, string/escape aware. */
function scanTopLevelObjects(text: string): string[] {
  const objects: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (char === "}") {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && start !== -1) {
          objects.push(text.slice(start, i + 1));
          start = -1;
        }
      }
    }
  }
  return objects;
}

// --- ILMU chat-completions transport -------------------------------------------

interface ChatMessage {
  role: "system" | "user";
  content: string;
}

async function callIlmuChat(
  messages: ChatMessage[],
): Promise<Record<string, unknown> | null> {
  const apiKey = process.env.ILMU_API_KEY;
  if (!apiKey) return null;
  const baseUrl = (
    process.env.ILMU_API_BASE_URL ?? DEFAULT_BASE_URL
  ).replace(/\/+$/, "");
  const model = process.env.ILMU_MODEL || DEFAULT_MODEL;
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model, messages, temperature: 0.4 }),
      signal: buildTimeoutSignal(),
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    const content = extractChatContent(payload);
    if (!content) return null;
    return extractJsonObject(content);
  } catch {
    // Timeout (5s), network rejection, or non-JSON HTTP body — fall back.
    return null;
  }
}

/** AbortSignal.timeout(5000), guarded for runtimes without it. */
function buildTimeoutSignal(): AbortSignal | undefined {
  try {
    if (
      typeof AbortSignal !== "undefined" &&
      typeof AbortSignal.timeout === "function"
    ) {
      return AbortSignal.timeout(TIMEOUT_MS);
    }
  } catch {
    // Fall through to no signal.
  }
  return undefined;
}

function extractChatContent(payload: unknown): string | null {
  if (!isPlainObject(payload)) return null;
  const choices = payload.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0];
  if (!isPlainObject(first)) return null;
  const message = first.message;
  if (!isPlainObject(message)) return null;
  return typeof message.content === "string" ? message.content : null;
}

// --- generateMicroStep ----------------------------------------------------------

export interface GenerateMicroStepInput {
  task: string;
  emotion: EmotionId;
  shrinkLevel?: 1 | 2;
  profile?: AdaptiveProfile | null;
}

export type GenerateMicroStepResult = MicroStepResponse & {
  source: AiSource;
};

const MICRO_STEP_SYSTEM_PROMPT = [
  'You are "Why Later?", a warm anti-procrastination coach. You turn an avoided task into ONE absurdly small next action.',
  'Reply with ONLY a valid JSON object — no prose, no markdown — shaped exactly like: {"microStep": string, "rationale": string, "reframe": string, "estimatedMinutes": number}',
  "Rules:",
  "- microStep: ONE concrete, physical action doable immediately, tiny enough to feel almost silly.",
  "- rationale: 1-2 short sentences on why this tiny step beats the scroll urge.",
  "- reframe: one zero-guilt, compassionate sentence about the named emotion.",
  "- estimatedMinutes: 5 for a normal micro-step, 2 when the step has been shrunk further.",
  '- Tailor the step to the emotion (overwhelmed -> tiny piece, blank -> first line, bored -> timed game, anxious -> ugly draft, exhausted -> minimum version).',
  '- If a microStepStyle is given (ugly-first-draft, tiny-checklist, novelty-challenge, first-line-only), shape the step around it.',
  "- Naturally match the user's language and tone: English, Bahasa Malaysia, or Manglish (BM-EN mix). When the preferred tone is manglish, reply in warm, natural Manglish.",
].join("\n");

function buildMicroStepUserPrompt(
  input: GenerateMicroStepInput,
  shrinkLevel: 1 | 2,
  tone: TonePreference,
  microStepStyle: string,
): string {
  const lines = [
    `Task I keep avoiding: ${input.task}`,
    `Emotion right now: ${input.emotion}`,
    `Preferred tone: ${tone}`,
  ];
  if (shrinkLevel === 2) {
    lines.push(
      "Shrink level 2: cut the step in half to a 2-minute absurdly tiny starter action.",
    );
  } else {
    lines.push("Shrink level 1: a normal 5-minute micro-step.");
  }
  if (microStepStyle) {
    lines.push(`Preferred microStepStyle: ${microStepStyle}`);
  }
  lines.push("Return ONLY the JSON object.");
  return lines.join("\n");
}

function validateMicroStepResponse(
  parsed: Record<string, unknown>,
  shrinkLevel: 1 | 2,
): MicroStepResponse | null {
  const microStep = asNonEmptyString(parsed.microStep);
  const rationale = asNonEmptyString(parsed.rationale);
  const reframe = asNonEmptyString(parsed.reframe);
  if (!microStep || !rationale || !reframe) return null;
  const rawMinutes = parsed.estimatedMinutes;
  const estimatedMinutes =
    typeof rawMinutes === "number" &&
    Number.isFinite(rawMinutes) &&
    rawMinutes > 0 &&
    rawMinutes <= 60
      ? Math.round(rawMinutes)
      : shrinkLevel === 2
        ? 2
        : 5;
  return { microStep, rationale, reframe, estimatedMinutes };
}

export async function generateMicroStep(
  input: GenerateMicroStepInput,
): Promise<GenerateMicroStepResult> {
  const shrinkLevel: 1 | 2 = input.shrinkLevel === 2 ? 2 : 1;
  const tone: TonePreference = input.profile?.tone ?? "calm";
  const microStepStyle = input.profile?.microStepStyle ?? "";
  const parsed = await callIlmuChat([
    { role: "system", content: MICRO_STEP_SYSTEM_PROMPT },
    {
      role: "user",
      content: buildMicroStepUserPrompt(input, shrinkLevel, tone, microStepStyle),
    },
  ]);
  const validated = parsed
    ? validateMicroStepResponse(parsed, shrinkLevel)
    : null;
  if (validated) {
    return { ...validated, source: "ilmu" };
  }
  return {
    ...buildMicroStepFallback(input, shrinkLevel, tone, microStepStyle),
    source: "fallback",
  };
}

// --- Deterministic micro-step fallbacks ------------------------------------------

interface StepTemplate {
  level1: { en: string; ms: string };
  level2: { en: string; ms: string };
}

const EMOTION_STEP_TEMPLATES: Record<EmotionId, StepTemplate> = {
  overwhelmed: {
    level1: {
      en: 'Break "{task}" into 3 tiny pieces on paper, then do only the first piece.',
      ms: 'Pecahkan "{task}" jadi 3 benda kecil atas kertas, lepas tu buat satu je dulu.',
    },
    level2: {
      en: 'Do just the first tiny piece of "{task}" — nothing else, nothing more.',
      ms: 'Buat satu benda kecil je daripada "{task}" — cukup tu dulu.',
    },
  },
  blank: {
    level1: {
      en: 'Open wherever "{task}" lives and type the ugliest possible first line or bullet.',
      ms: 'Buka fail "{task}" dan taip satu baris atau bullet paling cincai.',
    },
    level2: {
      en: 'Open the file for "{task}" and write only its title.',
      ms: 'Buka fail "{task}" dan tulis tajuk je.',
    },
  },
  bored: {
    level1: {
      en: 'Turn "{task}" into a 5-minute race: start the timer and beat it on one small chunk.',
      ms: 'Jadikan "{task}" macam game: pasang timer 5 minit dan cuba habis satu bahagian kecil sebelum tamat.',
    },
    level2: {
      en: 'Beat a 2-minute timer on the smallest piece of "{task}" — win first, then decide.',
      ms: 'Cabar timer 2 minit dengan bahagian paling kecil "{task}" — menang dulu, baru fikir.',
    },
  },
  anxious: {
    level1: {
      en: 'Start a deliberately ugly first draft of "{task}" — one rough bullet counts as a full start.',
      ms: 'Mula draf hodoh untuk "{task}" — satu bullet kasar pun dah dikira mula.',
    },
    level2: {
      en: 'Write one rough, ugly bullet for "{task}" and allow yourself to stop right there.',
      ms: 'Tulis satu bullet hodoh untuk "{task}" dan berhenti situ pun tak apa.',
    },
  },
  exhausted: {
    level1: {
      en: 'Do the 5-minute minimum version of "{task}" — a small win still counts fully today.',
      ms: 'Buat versi minimum 5 minit untuk "{task}" — kemenangan kecil pun dikira hari ni.',
    },
    level2: {
      en: 'Do one 2-minute action of "{task}", then rest without guilt.',
      ms: 'Buat satu tindakan 2 minit untuk "{task}", lepas tu rehat tanpa rasa bersalah.',
    },
  },
};

const STYLE_STEP_TEMPLATES: Record<string, StepTemplate> = {
  "ugly-first-draft": {
    level1: {
      en: 'Open "{task}" and write a deliberately ugly first draft — 3 rough bullets, typos welcome.',
      ms: 'Buka "{task}" dan tulis draf hodoh dulu — 3 bullet kasar, salah ejaan pun tak apa.',
    },
    level2: {
      en: 'Write one ugly bullet for "{task}" — messy is the whole point.',
      ms: 'Tulis satu bullet hodoh untuk "{task}" — memang nak cincai pun.',
    },
  },
  "tiny-checklist": {
    level1: {
      en: 'List the 3 smallest pieces of "{task}", then do only piece #1.',
      ms: 'Senaraikan 3 bahagian paling kecil "{task}", lepas tu buat #1 je.',
    },
    level2: {
      en: 'List the 3 smallest pieces of "{task}" and circle one — that is it.',
      ms: 'Senaraikan 3 bahagian kecil "{task}" dan bulatkan satu — cukup.',
    },
  },
  "novelty-challenge": {
    level1: {
      en: 'Race a 5-minute timer on one chunk of "{task}" and try to beat it.',
      ms: 'Berlumba dengan timer 5 minit untuk satu bahagian "{task}" — cuba kalahkan masa.',
    },
    level2: {
      en: 'Beat a 2-minute timer on the tiniest chunk of "{task}" — that is the whole game.',
      ms: 'Kalahkan timer 2 minit dengan bahagian paling kecil "{task}" — itu je game ni.',
    },
  },
  "first-line-only": {
    level1: {
      en: 'Open "{task}" and write only the first line — nothing past it.',
      ms: 'Buka "{task}" dan tulis baris pertama je — jangan lebih.',
    },
    level2: {
      en: 'Open the file for "{task}" and type just the title.',
      ms: 'Buka fail "{task}" dan taip tajuk je.',
    },
  },
};

const EMOTION_RATIONALES: Record<
  EmotionId,
  Record<TonePreference, string>
> = {
  overwhelmed: {
    calm:
      "A frozen brain needs a smaller entry point, not more pressure. One piece is enough to restart momentum.",
    direct:
      "The pile only moves one piece at a time. Start the smallest piece now and ignore the rest.",
    manglish:
      "Otak freeze bukan sebab you lemah — cuma step tu besar sangat. Kecilkan, buat satu, momentum datang sendiri.",
  },
  blank: {
    calm:
      "A blank mind isn't a defect — it just needs the bar lowered until the first step is nearly automatic.",
    direct:
      "You can't plan your way out of blank. Type one ugly line and give your brain something to react to.",
    manglish:
      "Otak kosong bukan rosak — bar tu terlalu tinggi je. Tulis satu baris cincai, nanti idea datang sendiri.",
  },
  bored: {
    calm:
      "Boredom means the target is too vague, not that you're lazy. A timed game gives your brain the quick reward it's asking for.",
    direct:
      "Boring tasks don't become fun — they become short. Race the timer and be done with it.",
    manglish:
      "Bosan bukan salah you — target tu kabur je. Buat macam game 5 minit, dopamine datang, terus siap.",
  },
  anxious: {
    calm:
      "Anxiety is fear of the outcome, not of the first step. An ugly draft is proof you started — that's the win.",
    direct:
      "You cannot fail at five minutes of ugly draft work. Lower the bar and go.",
    manglish:
      "Gementar sebab you ambil berat, bukan sebab you tak boleh. Draf hodoh bukan gagal — dah mula dah menang.",
  },
  exhausted: {
    calm:
      "Tired is not lazy. Today's version is allowed to be tiny — it keeps the streak alive and protects your energy.",
    direct:
      "Shrink it, don't skip it. Two minutes keeps the streak alive.",
    manglish:
      "Penat bukan malas. Versi kecil pun menang — streak hidup, lepas tu boleh rehat betul-betul.",
  },
};

function buildMicroStepFallback(
  input: GenerateMicroStepInput,
  shrinkLevel: 1 | 2,
  tone: TonePreference,
  microStepStyle: string,
): MicroStepResponse {
  const template =
    (microStepStyle ? STYLE_STEP_TEMPLATES[microStepStyle] : undefined) ??
    EMOTION_STEP_TEMPLATES[input.emotion];
  const lang = tone === "manglish" ? "ms" : "en";
  const rawStep =
    shrinkLevel === 2 ? template.level2[lang] : template.level1[lang];
  return {
    microStep: rawStep.replaceAll("{task}", input.task.trim()),
    rationale: EMOTION_RATIONALES[input.emotion][tone],
    reframe: getEmotionMeta(input.emotion, tone).reframe,
    estimatedMinutes: shrinkLevel === 2 ? 2 : 5,
  };
}

// --- analyzeProfile ---------------------------------------------------------------

export interface AnalyzeProfileInput {
  trap: string;
  blocker: string;
  tone: TonePreference;
}

export type AnalyzeProfileResult = AdaptiveProfile & { source: AiSource };

const PROFILE_SYSTEM_PROMPT = [
  'You are "Why Later?", an adaptive coach that classifies a user\'s procrastination archetype from short answers.',
  'Reply with ONLY a valid JSON object — no prose, no markdown — shaped exactly like: {"archetype": string, "insight": string, "scrollBreakerSeconds": 5, "defaultEmotion": "bored", "tone": "calm", "microStepStyle": "ugly-first-draft", "starterIntention": {"trigger": string, "action": string}}',
  "Rules:",
  "- archetype: a short, memorable name (e.g. \"The Overwhelmed Perfectionist\").",
  "- insight: 2 warm sentences proving you understood their scroll trap and emotional blocker, written in their preferred tone — natural Manglish when tone is manglish.",
  "- scrollBreakerSeconds: 10 when anxiety or perfectionism blocks starting; 5 otherwise.",
  '- defaultEmotion: one of "overwhelmed", "blank", "bored", "anxious", "exhausted".',
  '- tone: echo the preferred tone exactly ("calm", "direct", or "manglish").',
  '- microStepStyle: one of "ugly-first-draft", "tiny-checklist", "novelty-challenge", "first-line-only".',
  "- starterIntention: a \"When ..., I will ...\" phone trigger tied to their scroll trap.",
].join("\n");

const VALID_EMOTION_IDS: readonly EmotionId[] = [
  "overwhelmed",
  "blank",
  "bored",
  "anxious",
  "exhausted",
];
const VALID_TONES: readonly TonePreference[] = ["calm", "direct", "manglish"];

function validateProfileResponse(
  parsed: Record<string, unknown>,
  fallbackTone: TonePreference,
): AdaptiveProfile | null {
  const archetype = asNonEmptyString(parsed.archetype);
  const insight = asNonEmptyString(parsed.insight);
  if (!archetype || !insight) return null;
  const scrollBreakerSeconds =
    parsed.scrollBreakerSeconds === 5 || parsed.scrollBreakerSeconds === 10
      ? parsed.scrollBreakerSeconds
      : 5;
  const defaultEmotion = VALID_EMOTION_IDS.includes(
    parsed.defaultEmotion as EmotionId,
  )
    ? (parsed.defaultEmotion as EmotionId)
    : "blank";
  const tone = VALID_TONES.includes(parsed.tone as TonePreference)
    ? (parsed.tone as TonePreference)
    : fallbackTone;
  const microStepStyle =
    asNonEmptyString(parsed.microStepStyle) ?? "first-line-only";
  const starter = parsed.starterIntention;
  if (!isPlainObject(starter)) return null;
  const trigger = asNonEmptyString(starter.trigger);
  const action = asNonEmptyString(starter.action);
  if (!trigger || !action) return null;
  return {
    archetype,
    insight,
    scrollBreakerSeconds,
    defaultEmotion,
    tone,
    microStepStyle,
    starterIntention: { trigger, action },
  };
}

export async function analyzeProfile(
  answers: AnalyzeProfileInput,
): Promise<AnalyzeProfileResult> {
  const userPrompt = [
    `Main scroll trap: ${answers.trap}`,
    `Main emotional blocker: ${answers.blocker}`,
    `Preferred tone: ${answers.tone}`,
    "Return ONLY the JSON object.",
  ].join("\n");
  const parsed = await callIlmuChat([
    { role: "system", content: PROFILE_SYSTEM_PROMPT },
    { role: "user", content: userPrompt },
  ]);
  const validated = parsed
    ? validateProfileResponse(parsed, answers.tone)
    : null;
  if (validated) {
    return { ...validated, source: "ilmu" };
  }
  return { ...buildProfileFallback(answers), source: "fallback" };
}

// --- Deterministic profile fallbacks ------------------------------------------------

interface FallbackProfileContent {
  archetype: string;
  scrollBreakerSeconds: 5 | 10;
  defaultEmotion: EmotionId;
  microStepStyle: string;
  insight: Record<TonePreference, string>;
  starterIntention: Record<TonePreference, { trigger: string; action: string }>;
}

const PERFECTIONIST_CONTENT: FallbackProfileContent = {
  archetype: "The Overwhelmed Perfectionist",
  scrollBreakerSeconds: 10,
  defaultEmotion: "anxious",
  microStepStyle: "ugly-first-draft",
  insight: {
    calm:
      "You scroll to dodge the fear of not doing it perfectly, and that fear is really proof of how much you care. An ugly first draft isn't failure — it's the fastest route to something you can improve.",
    direct:
      "You scroll to dodge the fear of a mediocre result. Perfectionism is fear in nicer clothes — lower the bar and start ugly.",
    manglish:
      "You scroll sebab takut hasil tak perfect, padahal you ambil berat sangat. Tak apa — draf hodoh dulu, baru polish. Dah mula tu dah separuh jalan.",
  },
  starterIntention: {
    calm: {
      trigger: "I catch myself scrolling to avoid this task",
      action: "I open the file and write 3 ugly bullets",
    },
    direct: {
      trigger: "I open TikTok to dodge the pressure",
      action: "I write the ugliest first bullet immediately",
    },
    manglish: {
      trigger: "Buka TikTok sebab takut tak perfect",
      action: "Tulis 3 bullet hodoh dulu, 5 minit je",
    },
  },
};

const FROZEN_PLANNER_CONTENT: FallbackProfileContent = {
  archetype: "The Frozen Planner",
  scrollBreakerSeconds: 10,
  defaultEmotion: "overwhelmed",
  microStepStyle: "tiny-checklist",
  insight: {
    calm:
      "The task feels too big to hold in your head at once, so scrolling gives your brain a moment of relief. Shrinking it into a tiny checklist turns 'everything' into 'just the next piece'.",
    direct:
      "The plan is too big, so your brain nopes out and scrolls. Cut it into 3 pieces and start piece one.",
    manglish:
      "Tugas ni besar sangat sampai otak pening, jadi you scroll untuk lari sekejap. Pecahkan jadi 3 benda kecil — buat satu je dulu.",
  },
  starterIntention: {
    calm: {
      trigger: "I feel frozen looking at my whole to-do list",
      action: "I write the 3 smallest pieces and start piece #1",
    },
    direct: {
      trigger: "I freeze when the list looks huge",
      action: "I pick the smallest piece and start a 5-minute timer",
    },
    manglish: {
      trigger: "Nampak list panjang, terus freeze",
      action: "Tulis 3 benda paling kecil, mula yang pertama",
    },
  },
};

const DOPAMINE_DRIFTER_CONTENT: FallbackProfileContent = {
  archetype: "The Dopamine Drifter",
  scrollBreakerSeconds: 5,
  defaultEmotion: "bored",
  microStepStyle: "novelty-challenge",
  insight: {
    calm:
      "Your brain is chasing quick rewards, and this task isn't offering any yet — that's why the feed keeps winning. Turning the task into a short, winnable game gives it the stimulation it's asking for.",
    direct:
      "The task is under-stimulating, so your brain shops for dopamine elsewhere. Make it a 5-minute race and win it.",
    manglish:
      "Otak you cari reward cepat, task ni pulak tak bagi apa-apa lagi. Buat macam game 5 minit — menang sikit, dopamine datang.",
  },
  starterIntention: {
    calm: {
      trigger: "I open a feed because the task feels dull",
      action: "I set a 5-minute race on the smallest chunk",
    },
    direct: {
      trigger: "I reach for my phone out of boredom",
      action: "I beat a 5-minute timer on one chunk first",
    },
    manglish: {
      trigger: "Bosannya menang, tangan buka TikTok",
      action: "Set timer 5 minit, habis satu bahagian kecil dulu",
    },
  },
};

const BLANK_STALLER_CONTENT: FallbackProfileContent = {
  archetype: "The Blank-Page Staller",
  scrollBreakerSeconds: 5,
  defaultEmotion: "blank",
  microStepStyle: "first-line-only",
  insight: {
    calm:
      "Scrolling on autopilot keeps the task undefined, so step one never gets a chance to appear. Giving yourself permission to write just one rough line makes starting almost automatic.",
    direct:
      "You don't have step one because the task is still a blur. Write the ugliest first line and let it define itself.",
    manglish:
      "You scroll auto sebab step satu tak jelas lagi. Tulis satu baris cincai je — nanti jalan tu muncul sendiri.",
  },
  starterIntention: {
    calm: {
      trigger: "I catch myself scrolling without thinking",
      action: "I open the task and type one rough first line",
    },
    direct: {
      trigger: "I start scrolling on autopilot",
      action: "I type the first ugly line before deciding anything",
    },
    manglish: {
      trigger: "Tangan scroll sendiri tanpa sedar",
      action: "Buka task, taip satu baris cincai",
    },
  },
};

const PROFILE_FALLBACK_ENTRIES: {
  keywords: string[];
  content: FallbackProfileContent;
}[] = [
  {
    keywords: [
      "perfect",
      "perfectionis",
      "anxious",
      "anxiety",
      "fear",
      "afraid",
      "scared",
      "judg",
      "critic",
      "fail",
      "not good enough",
      "mistake",
      "takut",
      "cemas",
      "gemetar",
      "risau",
      "salah",
      "tak cukup baik",
    ],
    content: PERFECTIONIST_CONTENT,
  },
  {
    keywords: [
      "overwhelm",
      "too big",
      "too much",
      "too many",
      "frozen",
      "freeze",
      "stuck",
      "where to start",
      "don't know where",
      "huge",
      "massive",
      "pile",
      "pening",
      "terlalu banyak",
      "besar sangat",
      "macam mana nak mula",
    ],
    content: FROZEN_PLANNER_CONTENT,
  },
  {
    keywords: [
      "bore",
      "boring",
      "dopamine",
      "dull",
      "uninteresting",
      "not fun",
      "shiny",
      "distract",
      "bosan",
      "membosan",
      "tak best",
      "menyebok",
    ],
    content: DOPAMINE_DRIFTER_CONTENT,
  },
  {
    keywords: [
      "blank",
      "autopilot",
      "auto pilot",
      "scroll",
      "zombie",
      "mind empty",
      "empty mind",
      "step one",
      "first step",
      "don't know what",
      "don't know how",
      "kosong",
      "tak tahu",
      "hilang fokus",
    ],
    content: BLANK_STALLER_CONTENT,
  },
];

function buildProfileFallback(answers: AnalyzeProfileInput): AdaptiveProfile {
  const haystack = `${answers.trap} ${answers.blocker}`.toLowerCase();
  const matched =
    PROFILE_FALLBACK_ENTRIES.find((entry) =>
      entry.keywords.some((keyword) => haystack.includes(keyword)),
    )?.content ?? BLANK_STALLER_CONTENT;
  return {
    archetype: matched.archetype,
    insight: matched.insight[answers.tone],
    scrollBreakerSeconds: matched.scrollBreakerSeconds,
    defaultEmotion: matched.defaultEmotion,
    tone: answers.tone,
    microStepStyle: matched.microStepStyle,
    starterIntention: matched.starterIntention[answers.tone],
  };
}
