"use client";

import { useState } from "react";
import { ChevronLeft, Loader2, Sparkles, Zap } from "lucide-react";
import { formatActionAfterIWill } from "@/lib/triggers";
import type {
  AdaptiveProfile,
  EmotionId,
  MicroStepResponse,
  WhenThenRule,
} from "@/lib/types";

interface MicroStepCardProps {
  emotion: EmotionId;
  initialTask?: string;
  profile: AdaptiveProfile | null;
  savedRules: WhenThenRule[];
  joinedRoomCode: string | null;
  shareWithRoom: boolean;
  onToggleShare: (next: boolean) => void;
  onStartSprint: (payload: {
    taskLabel: string;
    microStep: string;
    estimatedMinutes: number;
  }) => void;
  onBack: () => void;
}

type MicroStepResult = MicroStepResponse & { source: string };

const TASK_MAX_CHARS = 300;

const STUDENT_PRESETS = [
  "Finish assignment intro",
  "Reply to lecturer email",
  "Siapkan slides esok, malas gila",
] as const;

const PLACEHOLDER =
  "Type it out — English, BM, or Manglish pun boleh. What are you avoiding?";

const GENERIC_ERROR =
  "Could not shrink that just now. Nothing is lost — try again in a moment.";

/**
 * Step 3 — Micro-Step card.
 *
 * The user vents the avoided task (or taps a preset / saved When-Then rule),
 * then POST /api/micro-step shrinks it to a 5-minute (or 2-minute) step.
 * Room sharing is a strict opt-in that only ever applies to Step 4.
 */
export default function MicroStepCard({
  emotion,
  initialTask,
  profile,
  savedRules,
  joinedRoomCode,
  shareWithRoom,
  onToggleShare,
  onStartSprint,
  onBack,
}: MicroStepCardProps) {
  const [task, setTask] = useState(initialTask ?? "");
  const [result, setResult] = useState<MicroStepResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedTask = task.trim();
  const canSubmit = trimmedTask.length >= 1 && !loading;

  async function fetchMicroStep(shrinkLevel: 1 | 2): Promise<void> {
    setLoading(true);
    setError(null);
    // When set, the server answered with a friendly HTTP error message.
    let httpMessage: string | null = null;
    try {
      const response = await fetch("/api/micro-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: trimmedTask,
          emotion,
          shrinkLevel,
          profile,
        }),
      });
      if (!response.ok) {
        httpMessage = GENERIC_ERROR;
        try {
          const data = (await response.json()) as { error?: unknown };
          if (
            typeof data?.error === "string" &&
            data.error.trim().length > 0
          ) {
            httpMessage = data.error.trim();
          }
        } catch {
          // Non-JSON error body — keep the generic message.
        }
        throw new Error(httpMessage);
      }
      const data = (await response.json()) as MicroStepResult;
      setResult(data);
    } catch {
      // A failed level-2 shrink keeps the existing level-1 step visible.
      if (shrinkLevel !== 2) {
        setResult(null);
      }
      setError(httpMessage ?? GENERIC_ERROR);
    } finally {
      setLoading(false);
    }
  }

  const estimatedMinutes = result?.estimatedMinutes ?? 5;

  return (
    <section aria-label="Micro step" className="flex flex-col gap-5 pt-2">
      <header className="flex flex-col gap-1">
        <button
          type="button"
          onClick={onBack}
          className="flex min-h-12 w-fit items-center gap-1 text-sm font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Back
        </button>
        <h2 className="font-display text-2xl font-semibold text-[#1f2c27]">
          Shrink it until it feels silly
        </h2>
        <p className="text-sm leading-relaxed text-[#576660]">
          Ugly, tiny, and doable in minutes beats impressive and untouched.
        </p>
      </header>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="microstep-task"
          className="text-sm font-semibold text-[#1f2c27]"
        >
          What are you avoiding?
        </label>
        <textarea
          id="microstep-task"
          value={task}
          maxLength={TASK_MAX_CHARS}
          rows={3}
          placeholder={PLACEHOLDER}
          onChange={(event) => setTask(event.target.value)}
          className="w-full resize-none rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base leading-relaxed text-[#1f2c27] placeholder:text-[#576660]/60 focus:border-[#2f5d50] focus:outline-none"
        />
        <p className="text-right text-xs text-[#576660]">
          {task.length}/{TASK_MAX_CHARS}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
          Quick picks
        </p>
        <div className="flex flex-wrap gap-2">
          {STUDENT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTask(preset)}
              className="min-h-12 rounded-full border border-[#1f2c27]/10 bg-[#ece7dc] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:border-[#1f2c27]/25"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {savedRules.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
            Your When-Then cards
          </p>
          <div className="flex flex-col gap-2">
            {savedRules.map((rule) => {
              // Keep the composed sentence clean: "…, I will open the file",
              // never "…, I will I open the file".
              const action = formatActionAfterIWill(rule.action);
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => setTask(action)}
                  className="min-h-12 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] px-4 py-2 text-left text-sm leading-relaxed text-[#1f2c27] transition-colors hover:border-[#1f2c27]/25"
                >
                  <span className="text-[#576660]">When </span>
                  {rule.trigger}
                  <span className="text-[#576660]">, I will </span>
                  {action}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => void fetchMicroStep(1)}
        disabled={!canSubmit}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
      >
        {loading ? (
          <Loader2 size={18} className="animate-spin" aria-hidden="true" />
        ) : (
          <Sparkles size={18} aria-hidden="true" />
        )}
        Shrink to 5-min step
      </button>

      {error ? (
        <p role="alert" className="rounded-2xl bg-[#ece7dc] p-3 text-sm text-[#576660]">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
              Your {estimatedMinutes}-minute step
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ece7dc] px-2.5 py-1 text-[11px] font-semibold text-[#576660]">
              {result.source === "ilmu" ? (
                <>
                  <Sparkles size={11} aria-hidden="true" /> ILMU AI
                </>
              ) : (
                <>
                  <Zap size={11} aria-hidden="true" /> Instant mode
                </>
              )}
            </span>
          </div>

          <p className="font-display text-xl font-semibold leading-snug text-[#1f2c27]">
            {result.microStep}
          </p>
          <p className="text-sm leading-relaxed text-[#576660]">
            {result.rationale}
          </p>
          <p className="border-l-2 border-[#2f5d50]/30 pl-3 text-sm italic leading-relaxed text-[#1f2c27]">
            {result.reframe}
          </p>

          <button
            type="button"
            onClick={() => void fetchMicroStep(2)}
            disabled={loading}
            className="min-h-12 w-full rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-4 text-sm font-semibold text-[#2f5d50] transition-colors hover:border-[#2f5d50]/50 disabled:opacity-50"
          >
            Too big? Shrink more (2-min version)
          </button>
        </div>
      ) : null}

      {joinedRoomCode ? (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4">
          <button
            type="button"
            onClick={() => onToggleShare(!shareWithRoom)}
            aria-pressed={shareWithRoom}
            className={`flex min-h-12 items-center justify-between gap-3 rounded-full px-4 text-sm font-semibold transition-colors ${
              shareWithRoom
                ? "bg-[#2f5d50] text-[#fffefb]"
                : "bg-[#ece7dc] text-[#576660]"
            }`}
          >
            <span>
              {shareWithRoom
                ? `Share sprint with Room ${joinedRoomCode}`
                : "Solo only"}
            </span>
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${
                shareWithRoom ? "bg-[#fffefb]" : "bg-[#576660]/40"
              }`}
            />
          </button>
          <p className="text-xs leading-relaxed text-[#576660]">
            Privacy: Steps 1–3 never leave your phone. Only this sprint timer
            can be shared — and only when this is on.
          </p>
        </div>
      ) : null}

      {result ? (
        <button
          type="button"
          onClick={() =>
            onStartSprint({
              taskLabel: trimmedTask,
              microStep: result.microStep,
              estimatedMinutes: result.estimatedMinutes,
            })
          }
          className="min-h-12 w-full rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
        >
          Start {estimatedMinutes}-min sprint
        </button>
      ) : null}
    </section>
  );
}
