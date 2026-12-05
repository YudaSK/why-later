import { describe, it, expect, beforeEach } from "vitest";
import { EMOTIONS, getEmotionMeta } from "../emotions";
import type { EmotionId, TonePreference } from "../types";
import {
  saveProfile,
  loadProfile,
  clearProfile,
  loadRules,
  saveRules,
  appendSoloWin,
  loadSoloWins,
  loadNickname,
  saveNickname,
  loadJoinedRoom,
  saveJoinedRoom,
  clearJoinedRoom,
} from "../storage";

const TONES: TonePreference[] = ["calm", "direct", "manglish"];
const ALL_EMOTION_IDS: EmotionId[] = [
  "overwhelmed",
  "blank",
  "bored",
  "anxious",
  "exhausted",
];

function makeProfile() {
  return {
    archetype: "Overwhelmed Perfectionist",
    insight: "Fear of ugly drafts stalls start.",
    scrollBreakerSeconds: 10 as const,
    defaultEmotion: "anxious" as EmotionId,
    tone: "calm" as TonePreference,
    microStepStyle: "ugly-first-draft",
    starterIntention: { trigger: "I open TikTok", action: "write 3 ugly bullets" },
  };
}

function makeWin(id: string, minutes = 10) {
  return {
    id,
    note: `Started ${id}`,
    minutesSaved: minutes,
    emotion: "anxious" as EmotionId,
    taskLabel: "Essay intro",
    createdAt: `2026-12-05T10:00:0${id.length % 10}Z`,
  };
}

describe("emotions", () => {
  it("provides all 5 emotion options", () => {
    expect(EMOTIONS).toHaveLength(5);
    const ids = EMOTIONS.map((e) => e.id);
    for (const id of ALL_EMOTION_IDS) {
      expect(ids).toContain(id);
    }
    for (const emotion of EMOTIONS) {
      expect(emotion.label.length).toBeGreaterThan(0);
      expect(emotion.shortDescription.length).toBeGreaterThan(0);
      expect(emotion.colorToken).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("returns non-empty tone-specific reframes for every emotion and tone (including manglish)", () => {
    for (const id of ALL_EMOTION_IDS) {
      for (const tone of TONES) {
        const meta = getEmotionMeta(id, tone);
        expect(meta.reframe.length).toBeGreaterThan(10);
        expect(meta.reframe).toBe(meta.reframes[tone]);
      }
    }
  });

  it("defaults to the calm tone when no tone is given", () => {
    const meta = getEmotionMeta("anxious");
    expect(meta.reframe).toBe(getEmotionMeta("anxious", "calm").reframe);
  });
});

describe("storage: profile", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips saveProfile / loadProfile and clears via clearProfile", () => {
    expect(loadProfile()).toBeNull();

    const profile = makeProfile();
    saveProfile(profile);
    expect(loadProfile()).toEqual(profile);
    expect(loadProfile()?.scrollBreakerSeconds).toBe(10);

    clearProfile();
    expect(loadProfile()).toBeNull();
  });

  it("handles corrupted JSON by returning null instead of throwing", () => {
    localStorage.setItem("whylater:profile", "{not valid json!!");
    expect(loadProfile()).toBeNull();
  });
});

describe("storage: rules", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips loadRules / saveRules", () => {
    expect(loadRules()).toEqual([]);

    const rules = [
      {
        id: "rule-1",
        trigger: "I open TikTok in bed",
        action: "I write 3 ugly bullets",
        createdAt: "2026-12-05T09:00:00Z",
      },
      {
        id: "rule-2",
        trigger: "I feel blank before studying",
        action: "I open notes and type one line",
        createdAt: "2026-12-05T09:05:00Z",
      },
    ];
    saveRules(rules);
    expect(loadRules()).toEqual(rules);
  });

  it("treats corrupted JSON as an empty rule list", () => {
    localStorage.setItem("whylater:rules", "nope-not-json");
    expect(loadRules()).toEqual([]);
  });

  it("treats valid non-array JSON as an empty rule list instead of throwing", () => {
    localStorage.setItem("whylater:rules", "{}");
    expect(loadRules()).toEqual([]);
    localStorage.setItem("whylater:rules", "123");
    expect(loadRules()).toEqual([]);
  });
});

describe("storage: solo wins", () => {
  beforeEach(() => localStorage.clear());

  it("appends and loads solo wins (newest first)", () => {
    expect(loadSoloWins()).toEqual([]);

    appendSoloWin(makeWin("1"));
    appendSoloWin(makeWin("2"));

    const wins = loadSoloWins();
    expect(wins).toHaveLength(2);
    expect(wins[0].id).toBe("2");
    expect(wins[1].id).toBe("1");
  });

  it("caps the stored history at the latest 50 entries", () => {
    for (let i = 1; i <= 60; i += 1) {
      appendSoloWin(makeWin(`win-${i}`));
    }

    const wins = loadSoloWins();
    expect(wins).toHaveLength(50);
    // Newest first, so the most recent win leads and the oldest 10 are dropped.
    expect(wins[0].id).toBe("win-60");
    expect(wins[49].id).toBe("win-11");
  });

  it("treats valid non-array JSON as an empty win list instead of throwing", () => {
    localStorage.setItem("whylater:solo-wins", "{}");
    expect(loadSoloWins()).toEqual([]);
    localStorage.setItem("whylater:solo-wins", "123");
    expect(loadSoloWins()).toEqual([]);
  });
});

describe("storage: nickname & joined room", () => {
  beforeEach(() => localStorage.clear());

  it("round-trips nickname", () => {
    expect(loadNickname()).toBeNull();
    saveNickname("Aiman");
    expect(loadNickname()).toBe("Aiman");
  });

  it("round-trips joined room", () => {
    expect(loadJoinedRoom()).toBeNull();
    saveJoinedRoom({ code: "JOM402" });
    expect(loadJoinedRoom()).toEqual({ code: "JOM402" });
  });

  it("returns null for corrupted joined-room JSON", () => {
    localStorage.setItem("whylater:joined-room", "[[[broken");
    expect(loadJoinedRoom()).toBeNull();
  });

  it("clears a joined room via clearJoinedRoom", () => {
    saveJoinedRoom({ code: "JOM402" });
    expect(loadJoinedRoom()).toEqual({ code: "JOM402" });

    clearJoinedRoom();
    expect(loadJoinedRoom()).toBeNull();

    // Clearing again when nothing is stored must stay silent.
    expect(() => clearJoinedRoom()).not.toThrow();
  });
});
