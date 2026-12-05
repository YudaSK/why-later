import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as microStepPOST } from "../../app/api/micro-step/route";
import { POST as profileAnalyzePOST } from "../../app/api/profile-analyze/route";
import { extractJsonObject, generateMicroStep } from "../ilmu-ai";
import { getEmotionMeta } from "../emotions";
import type { AdaptiveProfile } from "../types";

const ILMU_CHAT_URL = "https://api.ilmu.ai/v1/chat/completions";

type FetchMock = ReturnType<typeof vi.fn>;

/** A fake ILMU chat-completions Response whose assistant content is `content`. */
function ilmuOk(content: string): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ message: { role: "assistant", content } }],
    }),
  } as unknown as Response;
}

function ilmuHttpError(status = 500): Response {
  return {
    ok: false,
    status,
    json: async () => ({ error: "upstream exploded" }),
  } as unknown as Response;
}

function postJson(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function callMicroStep(body: unknown): Promise<Response> {
  return microStepPOST(postJson("http://localhost/api/micro-step", body));
}

async function callProfileAnalyze(body: unknown): Promise<Response> {
  return profileAnalyzePOST(
    postJson("http://localhost/api/profile-analyze", body),
  );
}

const VALID_PROFILE: AdaptiveProfile = {
  archetype: "The Overwhelmed Perfectionist",
  insight: "Fear of ugly drafts stalls the start.",
  scrollBreakerSeconds: 10,
  defaultEmotion: "anxious",
  tone: "calm",
  microStepStyle: "ugly-first-draft",
  starterIntention: { trigger: "I open TikTok", action: "write 3 ugly bullets" },
};

beforeEach(() => {
  vi.stubEnv("ILMU_API_KEY", "test-ilmu-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// --- extractJsonObject -----------------------------------------------------------

describe("extractJsonObject", () => {
  it("parses a clean JSON object", () => {
    expect(extractJsonObject('{"a":1,"b":"x"}')).toEqual({ a: 1, b: "x" });
  });

  it("strips markdown ```json fences", () => {
    const fenced = '```json\n{"microStep":"hi","n":5}\n```';
    expect(extractJsonObject(fenced)).toEqual({ microStep: "hi", n: 5 });
  });

  it("extracts JSON surrounded by prose", () => {
    const noisy =
      'Sure! Here you go: {"microStep":"write one line"} hope that helps';
    expect(extractJsonObject(noisy)).toEqual({ microStep: "write one line" });
  });

  it("handles nested braces and strings with braces", () => {
    const nested = '{"outer":{"inner":"has } brace"},"n":2}';
    expect(extractJsonObject(nested)).toEqual({
      outer: { inner: "has } brace" },
      n: 2,
    });
  });

  it("returns null for non-JSON text, arrays, or scalars", () => {
    expect(extractJsonObject("Sorry, I cannot help with that.")).toBeNull();
    expect(extractJsonObject("```json\nnope\n```")).toBeNull();
    expect(extractJsonObject("")).toBeNull();
  });
});

// --- POST /api/micro-step: validation ----------------------------------------------

describe("POST /api/micro-step — validation", () => {
  it("rejects empty, whitespace-only, and over-length task with 400", async () => {
    for (const task of ["", "    ", "\n\t", "a".repeat(301)]) {
      const res = await callMicroStep({ task, emotion: "blank" });
      expect(res.status).toBe(400);
      const data = (await res.json()) as { error: string };
      expect(typeof data.error).toBe("string");
      expect(data.error.length).toBeGreaterThan(0);
    }
  });

  it("rejects an invalid emotion with 400", async () => {
    for (const emotion of ["angry", "", "ANXIOUS", null, 5]) {
      const res = await callMicroStep({ task: "Essay", emotion });
      expect(res.status).toBe(400);
    }
  });

  it("rejects malformed JSON body and non-object bodies with 400", async () => {
    const badJson = microStepPOST(
      postJson("http://localhost/api/micro-step", "{not valid json!!"),
    );
    await expect(badJson).resolves.toMatchObject({ status: 400 });

    const arrayBody = await callMicroStep(["not", "an", "object"]);
    expect(arrayBody.status).toBe(400);
  });

  it("rejects an invalid shrinkLevel with 400", async () => {
    const res = await callMicroStep({
      task: "Essay",
      emotion: "blank",
      shrinkLevel: 3,
    });
    expect(res.status).toBe(400);
  });

  it("accepts a 300-character task and defaults shrinkLevel to 1", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ilmuHttpError(500)));
    const res = await callMicroStep({
      task: "a".repeat(300),
      emotion: "blank",
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { estimatedMinutes: number; source: string };
    expect(data.estimatedMinutes).toBe(5);
    expect(data.source).toBe("fallback");
  });

  it("ignores a malformed profile instead of rejecting", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ilmuHttpError(500)));
    const res = await callMicroStep({
      task: "Essay",
      emotion: "anxious",
      profile: { archetype: 123, tone: "chill" },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string };
    expect(data.source).toBe("fallback");
  });
});

// --- POST /api/micro-step: ILMU success path ----------------------------------------

describe("POST /api/micro-step — ILMU success", () => {
  const CLEAN_CONTENT =
    '{"microStep":"Write one ugly bullet","rationale":"Tiny beats scrolling","reframe":"You care, that is all","estimatedMinutes":5}';

  async function assertIlmuCall(fetchMock: FetchMock) {
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(ILMU_CHAT_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-ilmu-key",
    );
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
    expect(init.method).toBe("POST");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: { role: string; content: string }[];
    };
    expect(body.model).toBe("ilmu-mini-v3.3");
    expect(body.messages.some((m) => m.role === "system")).toBe(true);
    expect(
      body.messages.some(
        (m) => m.role === "user" && m.content.includes("Essay intro"),
      ),
    ).toBe(true);
  }

  it("parses clean JSON from the ILMU response and returns source ilmu", async () => {
    const fetchMock = vi.fn(async () => ilmuOk(CLEAN_CONTENT));
    vi.stubGlobal("fetch", fetchMock);

    const res = await callMicroStep({ task: "Essay intro", emotion: "anxious" });
    expect(res.status).toBe(200);

    const data = (await res.json()) as {
      microStep: string;
      rationale: string;
      reframe: string;
      estimatedMinutes: number;
      source: string;
    };
    expect(data).toEqual({
      microStep: "Write one ugly bullet",
      rationale: "Tiny beats scrolling",
      reframe: "You care, that is all",
      estimatedMinutes: 5,
      source: "ilmu",
    });
    await assertIlmuCall(fetchMock);
  });

  it("parses markdown-fenced ```json output and returns source ilmu", async () => {
    const fenced = '```json\n' + CLEAN_CONTENT + "\n```";
    const fetchMock = vi.fn(async () => ilmuOk(fenced));
    vi.stubGlobal("fetch", fetchMock);

    const res = await callMicroStep({
      task: "Essay intro",
      emotion: "bored",
      shrinkLevel: 2,
      profile: VALID_PROFILE,
    });
    expect(res.status).toBe(200);

    const data = (await res.json()) as {
      microStep: string;
      source: string;
    };
    expect(data.source).toBe("ilmu");
    expect(data.microStep).toBe("Write one ugly bullet");
    await assertIlmuCall(fetchMock);
  });

  it("honours ILMU_API_BASE_URL (stripping trailing slashes)", async () => {
    vi.stubEnv("ILMU_API_BASE_URL", "https://example-ilmu.test/v1/");
    const fetchMock = vi.fn(async () => ilmuOk(CLEAN_CONTENT));
    vi.stubGlobal("fetch", fetchMock);

    const res = await callMicroStep({ task: "Essay", emotion: "blank" });
    expect(res.status).toBe(200);
    expect(
      (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[0],
    ).toBe("https://example-ilmu.test/v1/chat/completions");
  });

  it("treats an empty ILMU_API_BASE_URL as unset (default URL) and matches gementar to the perfectionist fallback", async () => {
    vi.stubEnv("ILMU_API_BASE_URL", "");
    const fetchMock = vi.fn(async () => ilmuOk(CLEAN_CONTENT));
    vi.stubGlobal("fetch", fetchMock);

    const res = await callMicroStep({ task: "Essay", emotion: "blank" });
    expect(res.status).toBe(200);
    expect(
      (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[0],
    ).toBe(ILMU_CHAT_URL);

    vi.stubEnv("ILMU_API_KEY", "");
    const profileRes = await callProfileAnalyze({
      trap: "TikTok",
      blocker: "Rasa gementar bila nak mula, takut tak perfect",
      tone: "manglish",
    });
    expect(profileRes.status).toBe(200);
    const profile = (await profileRes.json()) as AdaptiveProfile & {
      source: string;
    };
    expect(profile.source).toBe("fallback");
    expect(profile.archetype).toBe("The Overwhelmed Perfectionist");
    expect(profile.scrollBreakerSeconds).toBe(10);
  });
});

// --- POST /api/micro-step: deterministic fallbacks ------------------------------------

describe("POST /api/micro-step — fallbacks", () => {
  it("falls back cleanly on HTTP 500", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ilmuHttpError(500)));
    const res = await callMicroStep({ task: "Essay intro", emotion: "blank" });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string; estimatedMinutes: number };
    expect(data.source).toBe("fallback");
    expect(data.estimatedMinutes).toBe(5);
  });

  it("falls back cleanly when fetch rejects (timeout / network)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("The operation was aborted", "AbortError");
      }),
    );
    const res = await callMicroStep({ task: "Essay intro", emotion: "bored" });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string };
    expect(data.source).toBe("fallback");
  });

  it("falls back cleanly when the LLM returns malformed text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ilmuOk("Sorry, I cannot help with that request.")),
    );
    const res = await callMicroStep({ task: "Essay intro", emotion: "anxious" });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string };
    expect(data.source).toBe("fallback");
  });

  it("returns fallback without calling fetch when ILMU_API_KEY is missing", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await callMicroStep({ task: "Essay", emotion: "blank" });
    expect(res.status).toBe(200);
    const data = (await res.json()) as { source: string };
    expect(data.source).toBe("fallback");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fallback reflects shrinkLevel 2 (2 minutes, smaller step)", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const res1 = await callMicroStep({ task: "Essay", emotion: "overwhelmed" });
    const res2 = await callMicroStep({
      task: "Essay",
      emotion: "overwhelmed",
      shrinkLevel: 2,
    });
    const level1 = (await res1.json()) as { microStep: string; estimatedMinutes: number };
    const level2 = (await res2.json()) as { microStep: string; estimatedMinutes: number };

    expect(level1.estimatedMinutes).toBe(5);
    expect(level2.estimatedMinutes).toBe(2);
    expect(level2.microStep).not.toBe(level1.microStep);
    expect(level2.microStep.length).toBeGreaterThan(0);
  });

  it("fallback adapts to profile.tone manglish (Manglish copy + reframe)", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const calmRes = await callMicroStep({
      task: "Essay",
      emotion: "anxious",
      profile: { ...VALID_PROFILE, tone: "calm" },
    });
    const manglishRes = await callMicroStep({
      task: "Essay",
      emotion: "anxious",
      profile: { ...VALID_PROFILE, tone: "manglish" },
    });
    const calm = (await calmRes.json()) as {
      microStep: string;
      rationale: string;
      reframe: string;
    };
    const manglish = (await manglishRes.json()) as typeof calm;

    expect(manglish.microStep).not.toBe(calm.microStep);
    expect(manglish.microStep).toContain("draf hodoh");
    expect(manglish.rationale).not.toBe(calm.rationale);
    expect(manglish.reframe).toBe(getEmotionMeta("anxious", "manglish").reframe);
  });
});

// --- generateMicroStep direct service checks -------------------------------------------

describe("generateMicroStep service", () => {
  it("uses the profile microStepStyle in the fallback", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const result = await generateMicroStep({
      task: "Thesis chapter",
      emotion: "bored",
      profile: {
        ...VALID_PROFILE,
        tone: "direct",
        microStepStyle: "novelty-challenge",
      },
    });
    expect(result.source).toBe("fallback");
    expect(result.microStep).toContain("timer");
    expect(result.estimatedMinutes).toBe(5);
    expect(result.reframe).toBe(getEmotionMeta("bored", "direct").reframe);
  });
});

// --- POST /api/profile-analyze -----------------------------------------------------------

describe("POST /api/profile-analyze", () => {
  it("rejects missing/invalid fields with 400", async () => {
    const badBodies: unknown[] = [
      {},
      { blocker: "fear", tone: "calm" }, // missing trap
      { trap: "", blocker: "fear", tone: "calm" }, // empty trap
      { trap: "TikTok", tone: "calm" }, // missing blocker
      { trap: "   ", blocker: "fear", tone: "calm" }, // whitespace blocker
      { trap: "t".repeat(121), blocker: "fear", tone: "calm" }, // trap > 120
      { trap: "TikTok", blocker: "b".repeat(121), tone: "calm" }, // blocker > 120
      { trap: "TikTok", blocker: "fear", tone: "sarcastic" }, // invalid tone
      { trap: "TikTok", blocker: "fear" }, // missing tone
      ["array", "body"],
    ];
    for (const body of badBodies) {
      const res = await callProfileAnalyze(body);
      expect(res.status).toBe(400);
      const data = (await res.json()) as { error: string };
      expect(typeof data.error).toBe("string");
    }

    const malformed = await profileAnalyzePOST(
      postJson("http://localhost/api/profile-analyze", "{nope"),
    );
    expect(malformed.status).toBe(400);
  });

  it("fallback: anxious/perfectionist blocker gets a 10-second breaker", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const res = await callProfileAnalyze({
      trap: "TikTok",
      blocker: "I'm scared it won't be perfect",
      tone: "calm",
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as AdaptiveProfile & { source: string };
    expect(data.source).toBe("fallback");
    expect(data.scrollBreakerSeconds).toBe(10);
    expect(data.defaultEmotion).toBe("anxious");
    expect(data.archetype).toBe("The Overwhelmed Perfectionist");
    expect(data.microStepStyle).toBe("ugly-first-draft");
    expect(data.tone).toBe("calm");
    expect(data.insight.length).toBeGreaterThan(10);
    expect(data.starterIntention.trigger.length).toBeGreaterThan(0);
    expect(data.starterIntention.action.length).toBeGreaterThan(0);
  });

  it("fallback: overwhelmed/too-big blocker gets 10 seconds and tiny-checklist", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const res = await callProfileAnalyze({
      trap: "Instagram Reels",
      blocker: "The task feels too big, I freeze",
      tone: "direct",
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as AdaptiveProfile & { source: string };
    expect(data.scrollBreakerSeconds).toBe(10);
    expect(data.defaultEmotion).toBe("overwhelmed");
    expect(data.microStepStyle).toBe("tiny-checklist");
    expect(data.archetype).toBe("The Frozen Planner");
  });

  it("fallback: bored/dopamine blocker gets a 5-second breaker", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const res = await callProfileAnalyze({
      trap: "YouTube Shorts",
      blocker: "It's so boring, my brain wants dopamine",
      tone: "calm",
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as AdaptiveProfile & { source: string };
    expect(data.scrollBreakerSeconds).toBe(5);
    expect(data.defaultEmotion).toBe("bored");
    expect(data.microStepStyle).toBe("novelty-challenge");
    expect(data.archetype).toBe("The Dopamine Drifter");
  });

  it("fallback: autopilot/blank blocker gets a 5-second breaker", async () => {
    vi.stubEnv("ILMU_API_KEY", "");
    const res = await callProfileAnalyze({
      trap: "I scroll TikTok on autopilot",
      blocker: "I can't even see step one",
      tone: "manglish",
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as AdaptiveProfile & { source: string };
    expect(data.scrollBreakerSeconds).toBe(5);
    expect(data.defaultEmotion).toBe("blank");
    expect(data.microStepStyle).toBe("first-line-only");
    // Tone respected in insight and starterIntention.
    expect(data.tone).toBe("manglish");
    expect(data.insight).toContain("cincai");
    expect(data.starterIntention.action).toContain("cincai");
  });

  it("parses a mocked ILMU response and returns source ilmu", async () => {
    const content = JSON.stringify({
      archetype: "The Midnight Avoider",
      insight: "You scroll at night to dodge the task you care about.",
      scrollBreakerSeconds: 10,
      defaultEmotion: "anxious",
      tone: "direct",
      microStepStyle: "ugly-first-draft",
      starterIntention: {
        trigger: "I open TikTok in bed",
        action: "I write 3 ugly bullets",
      },
    });
    const fetchMock = vi.fn(async () => ilmuOk(content));
    vi.stubGlobal("fetch", fetchMock);

    const res = await callProfileAnalyze({
      trap: "TikTok in bed",
      blocker: "scared of an ugly result",
      tone: "direct",
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as AdaptiveProfile & { source: string };
    expect(data.source).toBe("ilmu");
    expect(data.archetype).toBe("The Midnight Avoider");
    expect(data.scrollBreakerSeconds).toBe(10);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(ILMU_CHAT_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-ilmu-key",
    );
  });
});
