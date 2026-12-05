"use client";

import { ChevronLeft, Heart } from "lucide-react";
import { EMOTIONS, getEmotionMeta } from "@/lib/emotions";
import type { EmotionId, TonePreference } from "@/lib/types";

interface EmotionTriageProps {
  selected: EmotionId | null;
  defaultEmotion?: EmotionId | null;
  tone: TonePreference;
  onSelect: (id: EmotionId) => void;
  onContinue: () => void;
  onBack: () => void;
}

/**
 * Step 2 — Emotion Triage.
 *
 * The user names what is actually happening (not what they "should" feel),
 * then sees a tone-aware, zero-guilt reframe before shrinking the task.
 */
export default function EmotionTriage({
  selected,
  defaultEmotion,
  tone,
  onSelect,
  onContinue,
  onBack,
}: EmotionTriageProps) {
  const reframe = selected ? getEmotionMeta(selected, tone).reframe : null;

  return (
    <section aria-label="Emotion triage" className="flex flex-col gap-5 pt-2">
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
          What is really going on right now?
        </h2>
        <p className="text-sm leading-relaxed text-[#576660]">
          No wrong answer — naming it is already the intervention.
        </p>
      </header>

      <ul className="flex flex-col gap-2.5">
        {EMOTIONS.map((emotion) => {
          const isSelected = selected === emotion.id;
          const isUsual = defaultEmotion === emotion.id;
          return (
            <li key={emotion.id}>
              <button
                type="button"
                onClick={() => onSelect(emotion.id)}
                aria-pressed={isSelected}
                className={`flex w-full items-start gap-3 rounded-2xl border bg-[#fffefb] p-4 text-left transition-colors ${
                  isSelected
                    ? "border-[#2f5d50]/60 shadow-sm"
                    : "border-[#1f2c27]/10 hover:border-[#1f2c27]/25"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: emotion.colorToken }}
                />
                <span className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-[#1f2c27]">
                      {emotion.label}
                    </span>
                    {isUsual ? (
                      <span className="rounded-full bg-[#ece7dc] px-2 py-0.5 text-[11px] font-medium text-[#576660]">
                        Your usual
                      </span>
                    ) : null}
                  </span>
                  <span className="text-sm leading-relaxed text-[#576660]">
                    {emotion.shortDescription}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {reframe ? (
        <div className="rounded-2xl border border-[#2f5d50]/20 bg-[#fffefb] p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#2f5d50]">
            <Heart size={13} aria-hidden="true" />
            Zero-guilt reframe
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#1f2c27]">
            {reframe}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onContinue}
        disabled={!selected}
        className="min-h-12 w-full rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
      >
        Next: shrink the task
      </button>
    </section>
  );
}
