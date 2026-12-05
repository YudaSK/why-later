"use client";

import { useEffect, useRef, useState } from "react";
import { Wind } from "lucide-react";

interface ScrollBreakerProps {
  seconds: 5 | 10;
  sourceApp?: string | null;
  onComplete: () => void;
  onCancel?: () => void;
}

const SUBTITLE =
  "Autopilot interrupted. No guilt — let's get your brain back online.";

/** Friendly display names for common scroll apps. */
const APP_LABELS: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  reels: "Instagram Reels",
  youtube: "YouTube",
  shorts: "YouTube Shorts",
  twitter: "Twitter",
  x: "X",
  facebook: "Facebook",
  threads: "Threads",
};

function appLabel(sourceApp: string): string {
  const normalized = sourceApp.trim().toLowerCase();
  if (APP_LABELS[normalized]) return APP_LABELS[normalized];
  return sourceApp.trim().charAt(0).toUpperCase() + sourceApp.trim().slice(1);
}

const RING_SIZE = 176;
const RING_RADIUS = 74;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Step 1 — the Scroll Breaker.
 *
 * A calm full-focus countdown (5 or 10 seconds) computed from an end
 * timestamp so it stays accurate even when the phone screen sleeps.
 * The user is never trapped: "I'm ready — continue" works at any time.
 */
export default function ScrollBreaker({
  seconds,
  sourceApp,
  onComplete,
  onCancel,
}: ScrollBreakerProps) {
  const [endTimeMs] = useState(() => Date.now() + seconds * 1000);
  const [remaining, setRemaining] = useState<number>(seconds);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const complete = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onCompleteRef.current();
    };
    const id = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000));
      setRemaining(next);
      if (next <= 0) {
        window.clearInterval(id);
        complete();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [endTimeMs]);

  const handleContinue = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  };

  const progress = seconds > 0 ? remaining / seconds : 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);
  const breathCue =
    remaining === 0
      ? "Exhale..."
      : remaining % 2 === 1
        ? "Inhale slowly..."
        : "Exhale...";

  return (
    <section
      aria-label="Scroll breaker"
      className="flex flex-col items-center gap-6 pt-6"
    >
      {sourceApp ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ece7dc] px-4 py-1.5 text-sm font-medium text-[#576660]">
          <Wind size={14} aria-hidden="true" />
          Caught a {appLabel(sourceApp)} scroll
        </span>
      ) : null}

      <div
        className="relative flex items-center justify-center"
        style={{ width: RING_SIZE, height: RING_SIZE }}
      >
        <svg
          width={RING_SIZE}
          height={RING_SIZE}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          aria-hidden="true"
          className="-rotate-90"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="#ece7dc"
            strokeWidth={10}
          />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="#2f5d50"
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 300ms ease" }}
          />
        </svg>
        <span className="absolute font-display text-5xl font-semibold text-[#1f2c27]">
          {remaining}
        </span>
      </div>

      <div className="text-center">
        <p className="text-base font-medium text-[#1f2c27]">{breathCue}</p>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#576660]">
          {SUBTITLE}
        </p>
      </div>

      <button
        type="button"
        onClick={handleContinue}
        className="min-h-12 w-full rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
      >
        I&apos;m ready — continue
      </button>

      {onCancel ? (
        <button
          type="button"
          onClick={onCancel}
          className="min-h-12 px-6 text-sm font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
        >
          Not now
        </button>
      ) : null}
    </section>
  );
}
