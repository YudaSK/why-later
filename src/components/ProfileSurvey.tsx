"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  LifeBuoy,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { EMOTIONS } from "@/lib/emotions";
import {
  clearProfile,
  loadProfile,
  loadRules,
  saveProfile,
  saveRules,
} from "@/lib/storage";
import { formatActionAfterIWill } from "@/lib/triggers";
import type {
  AdaptiveProfile,
  TonePreference,
  WhenThenRule,
} from "@/lib/types";

type SurveyPhase = "loading" | "survey" | "analyzing" | "card";

interface SurveyAnswers {
  trap: string | null;
  blocker: string | null;
}

type ProfileSource = "ilmu" | "saved";

const TAP_1_OPTIONS: readonly string[] = [
  "TikTok / Reels / Shorts",
  "YouTube / X rabbit holes",
  "Jumping between apps every 2 mins",
];

const TAP_2_OPTIONS: readonly string[] = [
  "Task feels too huge (overwhelmed)",
  "Scared it won't be good enough (perfectionist)",
  "Just bored / zero dopamine",
  "Blank brain — don't know step 1",
];

const TONE_OPTIONS: readonly {
  value: TonePreference;
  label: string;
  hint: string;
}[] = [
  {
    value: "calm",
    label: "Calm & gentle",
    hint: "Warm, zero-pressure nudges",
  },
  {
    value: "direct",
    label: "Direct & firm",
    hint: "Cut to the chase, no fluff",
  },
  {
    value: "manglish",
    label: "Chill Manglish / BM",
    hint: "Rojak, macam kawan",
  },
];

const TONE_CARD_LABELS: Record<TonePreference, string> = {
  calm: "Calm & gentle",
  direct: "Direct & firm",
  manglish: "Chill Manglish / BM",
};

const MICRO_STEP_STYLE_LABELS: Record<string, string> = {
  "ugly-first-draft": "Ugly first drafts",
  "tiny-checklist": "Tiny checklists (do piece #1 only)",
  "novelty-challenge": "Timer races (beat the clock)",
  "first-line-only": "First line only",
};

function formatMicroStepStyle(style: string): string {
  return (
    MICRO_STEP_STYLE_LABELS[style] ??
    style
      .split(/[-_]+/)
      .filter(Boolean)
      .join(" ")
  );
}

function emotionLabel(id: string): string {
  return EMOTIONS.find((emotion) => emotion.id === id)?.label ?? id;
}

function makeRuleId(): string {
  return `rule-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** True when the profile's starter When-Then rule is already saved (case-insensitive trim match). */
function isStarterRuleSaved(profile: AdaptiveProfile): boolean {
  const starter = profile.starterIntention;
  if (!starter) return false;
  const trigger = starter.trigger.trim().toLowerCase();
  const action = starter.action.trim().toLowerCase();
  return loadRules().some(
    (rule) =>
      rule.trigger.trim().toLowerCase() === trigger &&
      rule.action.trim().toLowerCase() === action,
  );
}

const ANALYZE_ERROR =
  "That check-in did not go through. Nothing is lost — tap your tone again to retry.";

/**
 * The optional 30-second, 3-tap adaptive check-in behind /profile.
 *
 * Three taps (scroll trap, blocker, tone) -> POST /api/profile-analyze ->
 * an ILMU AI (or fallback) archetype card showing exactly how Why Later?
 * is tuned. Nothing here is required: `/?rescue=<app>` never touches it.
 */
export default function ProfileSurvey() {
  const [phase, setPhase] = useState<SurveyPhase>("loading");
  const [answers, setAnswers] = useState<SurveyAnswers>({
    trap: null,
    blocker: null,
  });
  const [profile, setProfile] = useState<AdaptiveProfile | null>(null);
  const [source, setSource] = useState<ProfileSource>("saved");
  const [starterAdded, setStarterAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hydration-safe: read localStorage only after mount, never during SSR.
  useEffect(() => {
    const saved = loadProfile();
    if (saved) {
      setProfile(saved);
      setSource("saved");
      // A returning user may have already added the starter rule earlier —
      // reflect that so the button never offers a duplicate add.
      setStarterAdded(isStarterRuleSaved(saved));
      setPhase("card");
    } else {
      setPhase("survey");
    }
  }, []);

  const tap = !answers.trap ? 1 : !answers.blocker ? 2 : 3;

  const retake = useCallback(() => {
    setAnswers({ trap: null, blocker: null });
    setStarterAdded(false);
    setError(null);
    setPhase("survey");
  }, []);

  /** Abandon a retake and return to the saved profile card — nothing is overwritten or cleared. */
  const cancelRetake = useCallback(() => {
    setAnswers({ trap: null, blocker: null });
    setError(null);
    setStarterAdded(profile ? isStarterRuleSaved(profile) : false);
    setPhase("card");
  }, [profile]);

  const resetProfile = useCallback(() => {
    clearProfile();
    setProfile(null);
    setSource("saved");
    setStarterAdded(false);
    setError(null);
    setAnswers({ trap: null, blocker: null });
    setPhase("survey");
  }, []);

  const submitTone = useCallback(
    async (tone: TonePreference) => {
      const trap = answers.trap?.trim();
      const blocker = answers.blocker?.trim();
      if (!trap || !blocker) return;
      setPhase("analyzing");
      setError(null);
      try {
        const response = await fetch("/api/profile-analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ trap, blocker, tone }),
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = (await response.json()) as AdaptiveProfile & {
          source?: unknown;
        };
        // Save the clean profile (source is badge-only UI state).
        const next: AdaptiveProfile = {
          archetype: data.archetype,
          insight: data.insight,
          scrollBreakerSeconds:
            data.scrollBreakerSeconds === 10 ? 10 : 5,
          defaultEmotion: data.defaultEmotion,
          tone: data.tone,
          microStepStyle: data.microStepStyle,
          starterIntention: data.starterIntention,
        };
        saveProfile(next);
        setProfile(next);
        setSource(data.source === "ilmu" ? "ilmu" : "saved");
        setStarterAdded(false);
        setPhase("card");
      } catch {
        // Back at tap 3 — one more tap retries. The app never crashes.
        setPhase("survey");
        setError(ANALYZE_ERROR);
      }
    },
    [answers.trap, answers.blocker],
  );

  const addStarterRule = useCallback(() => {
    if (!profile?.starterIntention) return;
    const { trigger, action } = profile.starterIntention;
    const trimmedTrigger = trigger.trim();
    const trimmedAction = action.trim();
    const duplicate = loadRules().some(
      (rule) =>
        rule.trigger.trim().toLowerCase() ===
          trimmedTrigger.toLowerCase() &&
        rule.action.trim().toLowerCase() === trimmedAction.toLowerCase(),
    );
    if (!duplicate) {
      const rule: WhenThenRule = {
        id: makeRuleId(),
        trigger: trimmedTrigger,
        action: trimmedAction,
        createdAt: new Date().toISOString(),
      };
      saveRules([...loadRules(), rule]);
    }
    setStarterAdded(true);
  }, [profile]);

  const goBackOneTap = () => {
    if (tap === 2) {
      setAnswers({ trap: null, blocker: null });
    } else if (tap === 3) {
      setAnswers({ trap: answers.trap, blocker: null });
    }
  };

  if (phase === "loading") {
    return null;
  }

  if (phase === "analyzing") {
    return (
      <section
        aria-label="Analyzing your answers"
        className="flex flex-col items-center gap-4 pt-16 text-center"
      >
        <Loader2
          size={28}
          className="animate-spin text-[#2f5d50]"
          aria-hidden="true"
        />
        <h1 className="font-display text-2xl font-semibold text-[#1f2c27]">
          Reading your answers…
        </h1>
        <p className="text-sm leading-relaxed text-[#576660]">
          Taking a calm moment to tune Why Later? to you.
        </p>
      </section>
    );
  }

  if (phase === "card" && profile) {
    const starter = profile.starterIntention;
    return (
      <section
        aria-label="Your adaptive profile"
        className="flex flex-col gap-5"
      >
        <div className="flex flex-col gap-5 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-5 shadow-sm">
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#ece7dc] px-3 py-1 text-[11px] font-semibold text-[#576660]">
            {source === "ilmu" ? (
              <>
                <Sparkles size={11} aria-hidden="true" /> ILMU AI
              </>
            ) : (
              "Saved"
            )}
          </span>

          <div>
            <h1 className="font-display text-3xl font-semibold leading-tight text-[#1f2c27]">
              {profile.archetype}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#576660]">
              {profile.insight}
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#1f2c27]/10 pt-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
              How Why Later? is tuned for you
            </h2>
            <ul className="flex flex-col gap-3">
              <li className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-[#576660]">
                  Scroll Breaker
                </span>
                <span className="text-sm font-semibold text-[#1f2c27]">
                  {profile.scrollBreakerSeconds === 10
                    ? "10s calm breath"
                    : "5s snappy"}
                </span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-[#576660]">
                  Default emotion highlight
                </span>
                <span className="text-sm font-semibold text-[#1f2c27]">
                  {emotionLabel(profile.defaultEmotion)}
                </span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-[#576660]">
                  Preferred tone
                </span>
                <span className="text-sm font-semibold text-[#1f2c27]">
                  {TONE_CARD_LABELS[profile.tone] ?? profile.tone}
                </span>
              </li>
              <li className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-[#576660]">
                  Micro-step strategy
                </span>
                <span className="text-sm font-semibold text-[#1f2c27]">
                  {formatMicroStepStyle(profile.microStepStyle)}
                </span>
              </li>
            </ul>
          </div>

          {starter ? (
            <div className="flex flex-col gap-2.5 rounded-2xl bg-[#ece7dc]/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
                Starter When-Then
              </p>
              <p className="text-sm leading-relaxed text-[#1f2c27]">
                <span className="text-[#576660]">When </span>
                {starter.trigger}
                <span className="text-[#576660]">, I will </span>
                {formatActionAfterIWill(starter.action)}
              </p>
              <button
                type="button"
                onClick={addStarterRule}
                disabled={starterAdded}
                className="flex min-h-12 w-fit items-center gap-2 rounded-full border border-[#2f5d50]/40 px-4 text-sm font-semibold text-[#2f5d50] transition-colors hover:border-[#2f5d50] disabled:cursor-default disabled:opacity-70"
              >
                {starterAdded ? (
                  <>
                    <Check size={15} aria-hidden="true" /> Added!
                  </>
                ) : (
                  "Add starter rule to Triggers"
                )}
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2.5">
          <Link
            href="/"
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
          >
            <LifeBuoy size={18} aria-hidden="true" />
            Start a Rescue Now
          </Link>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={retake}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-4 text-sm font-semibold text-[#1f2c27] transition-colors hover:border-[#1f2c27]/30"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Retake 3-tap check-in
            </button>
            <button
              type="button"
              onClick={resetProfile}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#ece7dc] px-4 text-sm font-semibold text-[#576660] transition-colors hover:text-[#1f2c27]"
            >
              <Trash2 size={15} aria-hidden="true" />
              Reset profile
            </button>
          </div>
        </div>
      </section>
    );
  }

  // --- 3-tap survey -------------------------------------------------------------
  const backToPreviousTap =
    tap > 1 ? (
      <button
        type="button"
        onClick={goBackOneTap}
        className="flex min-h-12 w-fit items-center gap-1 text-sm font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Back
      </button>
    ) : null;

  // Retaking with a saved profile — offer a calm way out that keeps it.
  const cancelRetakeButton =
    phase === "survey" && profile ? (
      <button
        type="button"
        onClick={cancelRetake}
        className="mx-auto flex min-h-12 w-fit items-center rounded-full px-5 text-sm font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
      >
        Cancel — keep my saved profile
      </button>
    ) : null;

  return (
    <section
      aria-label="Adaptive profile survey"
      className="flex flex-col gap-5"
    >
      <header className="flex flex-col gap-2 text-center">
        <p
          aria-live="polite"
          className="text-xs font-semibold uppercase tracking-wide text-[#2f5d50]"
        >
          {tap} of 3
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1f2c27]">
          Personalize in 30 seconds
        </h1>
        <p className="text-sm leading-relaxed text-[#576660]">
          3 taps. No long forms, zero guilt — just how your brain actually
          works.
        </p>
        {cancelRetakeButton}
      </header>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-[#ece7dc] p-3 text-sm leading-relaxed text-[#576660]"
        >
          {error}
        </p>
      ) : null}

      {backToPreviousTap}

      {tap === 1 ? (
        <div className="flex flex-col gap-2.5">
          <h2 className="text-base font-semibold text-[#1f2c27]">
            Where do you lose time most?
          </h2>
          <ul className="flex flex-col gap-2.5">
            {TAP_1_OPTIONS.map((option) => (
              <li key={option}>
                <button
                  type="button"
                  onClick={() =>
                    setAnswers({ trap: option, blocker: null })
                  }
                  className="min-h-14 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-left text-base font-medium text-[#1f2c27] shadow-sm transition-colors hover:border-[#2f5d50]/50"
                >
                  {option}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : tap === 2 ? (
        <div className="flex flex-col gap-2.5">
          <h2 className="text-base font-semibold text-[#1f2c27]">
            What usually stops you from starting?
          </h2>
          <ul className="flex flex-col gap-2.5">
            {TAP_2_OPTIONS.map((option) => (
              <li key={option}>
                <button
                  type="button"
                  onClick={() =>
                    setAnswers({ trap: answers.trap, blocker: option })
                  }
                  className="min-h-14 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-left text-base font-medium text-[#1f2c27] shadow-sm transition-colors hover:border-[#2f5d50]/50"
                >
                  {option}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <h2 className="text-base font-semibold text-[#1f2c27]">
            What tone actually moves you?
          </h2>
          <ul className="flex flex-col gap-2.5">
            {TONE_OPTIONS.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  onClick={() => void submitTone(option.value)}
                  className="flex min-h-14 w-full flex-col gap-1 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-left shadow-sm transition-colors hover:border-[#2f5d50]/50"
                >
                  <span className="text-base font-semibold text-[#1f2c27]">
                    {option.label}
                  </span>
                  <span className="text-xs text-[#576660]">
                    {option.hint}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
