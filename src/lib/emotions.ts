import type { EmotionId, TonePreference } from "./types";

export type EmotionToneReframes = Record<TonePreference, string>;

export interface EmotionMeta {
  id: EmotionId;
  label: string;
  shortDescription: string;
  /** Subtle, low-anxiety color token (hex) for chips and accents. */
  colorToken: string;
  /** Zero-guilt reframes, one per tone. */
  reframes: EmotionToneReframes;
}

export const EMOTIONS: EmotionMeta[] = [
  {
    id: "overwhelmed",
    label: "Overwhelmed",
    shortDescription: "Too much at once — the pile feels bigger than you.",
    colorToken: "#8fb3c9",
    reframes: {
      calm:
        "It makes sense to freeze when everything matters at once. You don't have to do it all — only the next 5 minutes.",
      direct:
        "The pile isn't the task. Pick the smallest piece, start it now, and ignore the rest until the timer ends.",
      manglish:
        "Relaks, semua orang pun pening bila list panjang. Tak payah buat semua hari ini — buat satu benda kecil je dulu, 5 minit cukup.",
    },
  },
  {
    id: "blank",
    label: "Blank",
    shortDescription: "Mind is empty — you can't even see step one.",
    colorToken: "#c9c2b3",
    reframes: {
      calm:
        "A blank mind isn't laziness — it's your brain saving energy. Let's lower the bar until the first step is almost too small.",
      direct:
        "Blank means the task is too vague. Write the ugliest possible first sentence, list, or line — anything counts.",
      manglish:
        "Otak kosong bukan malas, cuma penat. Tak apa — tulis satu ayat cincai je dulu, tak perlu cantik. Lepas tu barulah fikir.",
    },
  },
  {
    id: "bored",
    label: "Bored",
    shortDescription: "The task feels dull — something shiny keeps calling.",
    colorToken: "#c7a9b8",
    reframes: {
      calm:
        "Boredom is your brain asking for a smaller, clearer target. Give it a 5-minute game instead of a whole chore.",
      direct:
        "Boring tasks don't get more interesting — they get shorter. Race the 5-minute timer and be done with it.",
      manglish:
        "Boring tu biasa, bukan salah you. Jangan tunggu rasa rajin datang — main game 5 minit je, siap terus lupakan.",
    },
  },
  {
    id: "anxious",
    label: "Anxious",
    shortDescription: "Your chest is tight — starting feels risky.",
    colorToken: "#a8c9a0",
    reframes: {
      calm:
        "Anxiety often means you care about doing it well. A rough first draft is proof you started — not proof you failed.",
      direct:
        "The fear is of the outcome, not the first step. You can't fail at 5 minutes of ugly draft work. Go.",
      manglish:
        "Gementar tu tanda you ambil berat. Draf hodoh bukan gagal — dah mula dah menang. Lima minit je, lepas tu boleh stop.",
    },
  },
  {
    id: "exhausted",
    label: "Exhausted",
    shortDescription: "Running on empty — even small things feel heavy.",
    colorToken: "#b0a9c9",
    reframes: {
      calm:
        "Tired isn't the same as lazy. Today's win is allowed to be tiny — a 5-minute version still counts fully.",
      direct:
        "You're not skipping it — you're shrinking it. Do the 2-minute version and call the streak alive.",
      manglish:
        "Penat bukan malas, tau. Hari ini kemenangan boleh kecil — versi 5 minit pun dikira menang. Lepas tu rehat betul-betul.",
    },
  },
];

export function getEmotionMeta(
  id: EmotionId,
  tone: TonePreference = "calm",
): EmotionMeta & { reframe: string } {
  const meta = EMOTIONS.find((emotion) => emotion.id === id);
  if (!meta) {
    throw new Error(`Unknown emotion id: ${id}`);
  }
  return { ...meta, reframe: meta.reframes[tone] };
}
