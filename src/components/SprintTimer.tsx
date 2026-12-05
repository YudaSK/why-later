"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Pause, Play, Plus, Sparkles } from "lucide-react";
import { loadSoloWins } from "@/lib/storage";
import type { EmotionId, SoloWinRecord } from "@/lib/types";

interface SprintTimerProps {
  taskLabel: string;
  microStep: string;
  initialMinutes: number;
  emotion: EmotionId;
  hasProfile: boolean;
  sharedRoomCode: string | null;
  onExtend: (addedSeconds: number) => void;
  onLogWin: (note: string, minutesSaved: number) => void;
  onDone: () => void;
}

const RING_SIZE = 200;
const RING_RADIUS = 84;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatClock(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

type SprintView = "timer" | "celebrate" | "logwin" | "confirmed";

/**
 * Step 4 — the Sprint Timer.
 *
 * Countdown is driven by `endTimeMs` (Date.now() math), so it stays accurate
 * even if the phone screen sleeps mid-sprint. At 00:00 — or when finishing
 * early — the user can extend +10 minutes (the 80% continuation effect) or
 * log a concrete micro-win.
 */
export default function SprintTimer({
  taskLabel,
  microStep,
  initialMinutes,
  emotion,
  hasProfile,
  sharedRoomCode,
  onExtend,
  onLogWin,
  onDone,
}: SprintTimerProps) {
  const durationMs = initialMinutes * 60 * 1000;
  const [totalMs, setTotalMs] = useState(durationMs);
  const [endTimeMs, setEndTimeMs] = useState(() => Date.now() + durationMs);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [running, setRunning] = useState(true);
  const [view, setView] = useState<SprintView>("timer");
  const [recentWins, setRecentWins] = useState<SoloWinRecord[]>([]);

  useEffect(() => {
    if (!running || view !== "timer") return;
    const id = window.setInterval(() => {
      const next = Math.max(0, endTimeMs - Date.now());
      setRemainingMs(next);
      if (next <= 0) {
        setRunning(false);
        setView("celebrate");
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [running, view, endTimeMs]);

  useEffect(() => {
    if (view === "confirmed") {
      setRecentWins(loadSoloWins().slice(0, 3));
    }
  }, [view]);

  const pause = () => {
    setRemainingMs(Math.max(0, endTimeMs - Date.now()));
    setRunning(false);
  };

  const resume = () => {
    setEndTimeMs(Date.now() + Math.max(0, remainingMs));
    setRunning(true);
  };

  const finishEarly = () => {
    setRemainingMs(Math.max(0, endTimeMs - Date.now()));
    setRunning(false);
    setView("celebrate");
  };

  const extend = (addedSeconds: number) => {
    // Extending from the celebration view always starts a clean fresh
    // block — never bolted onto stale background clock time, so
    // "I finished early" + extend shows exactly the added duration.
    const addedMs = Math.max(0, addedSeconds * 1000);
    setRemainingMs(addedMs);
    setEndTimeMs(Date.now() + addedMs);
    setTotalMs(addedMs);
    setRunning(true);
    setView("timer");
    onExtend(addedSeconds);
  };

  const logWin = (note: string, minutesSaved: number) => {
    onLogWin(note, minutesSaved);
    setView("confirmed");
  };

  if (view === "timer") {
    const progress = totalMs > 0 ? Math.max(0, remainingMs) / totalMs : 0;
    const dashOffset = RING_CIRCUMFERENCE * (1 - Math.min(1, progress));

    return (
      <section aria-label="Sprint timer" className="flex flex-col gap-6 pt-4">
        {sharedRoomCode ? (
          <p className="mx-auto rounded-full bg-[#ece7dc] px-4 py-1.5 text-xs font-medium text-[#576660]">
            Shared with Room {sharedRoomCode}
          </p>
        ) : null}

        <div
          className="relative mx-auto flex items-center justify-center"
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
              strokeWidth={12}
            />
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="#2f5d50"
              strokeWidth={12}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 300ms linear" }}
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span
              role="timer"
              aria-live="off"
              className="font-display text-4xl font-semibold text-[#1f2c27]"
            >
              {formatClock(remainingMs)}
            </span>
            <span className="text-xs font-medium text-[#576660]">remaining</span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
            Avoiding
          </p>
          <p className="mt-1 text-sm text-[#1f2c27]">{taskLabel}</p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#2f5d50]">
            Do only this
          </p>
          <p className="mt-1 font-display text-lg font-semibold leading-snug text-[#1f2c27]">
            {microStep}
          </p>
          <p className="mt-3 text-xs text-[#576660]">
            Emotion: {emotion} — no perfection allowed in this window.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={running ? pause : resume}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-6 text-sm font-semibold text-[#1f2c27] transition-colors hover:border-[#1f2c27]/30"
          >
            {running ? (
              <>
                <Pause size={16} aria-hidden="true" /> Pause
              </>
            ) : (
              <>
                <Play size={16} aria-hidden="true" /> Resume
              </>
            )}
          </button>
          <button
            type="button"
            onClick={finishEarly}
            className="min-h-12 w-full rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
          >
            I finished early
          </button>
        </div>
      </section>
    );
  }

  if (view === "celebrate") {
    return (
      <section
        aria-label="Sprint complete"
        className="flex flex-col items-center gap-6 pt-8 text-center"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2f5d50] text-[#fffefb]">
          <Check size={30} aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1f2c27]">
            You showed up — that is the whole win.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#576660]">
            The scroll lost this round. Momentum is yours now.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={() => extend(600)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
          >
            <Plus size={18} aria-hidden="true" />
            Keep going (+10 min)
          </button>
          <button
            type="button"
            onClick={() => setView("logwin")}
            className="min-h-12 w-full rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-6 text-base font-semibold text-[#2f5d50] transition-colors hover:border-[#2f5d50]/50"
          >
            Done! Log this micro-win
          </button>
        </div>
      </section>
    );
  }

  if (view === "logwin") {
    return (
      <section aria-label="Log your win" className="flex flex-col gap-5 pt-4">
        <h2 className="font-display text-2xl font-semibold text-[#1f2c27]">
          Log this micro-win
        </h2>
        <p className="text-sm leading-relaxed text-[#576660]">
          Concrete beats abstract — what exists now that did not five minutes
          ago?
        </p>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const note =
              (form.elements.namedItem("win-note") as HTMLInputElement)
                ?.value
                .trim() || microStep;
            const rawMinutes =
              (
                form.elements.namedItem("win-minutes") as HTMLInputElement
              )?.value.trim() ?? "";
            // A cleared field means "no estimate" — default to 15, never 0.
            const minutesSaved =
              rawMinutes === ""
                ? 15
                : Number.isFinite(Number(rawMinutes))
                  ? Math.max(
                      0,
                      Math.min(600, Math.round(Number(rawMinutes))),
                    )
                  : 15;
            logWin(note, minutesSaved);
          }}
        >
          <div className="flex flex-col gap-2">
            <label
              htmlFor="win-note"
              className="text-sm font-semibold text-[#1f2c27]"
            >
              What did you actually do?
            </label>
            <input
              id="win-note"
              name="win-note"
              type="text"
              maxLength={200}
              defaultValue={microStep}
              className="min-h-12 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base text-[#1f2c27] focus:border-[#2f5d50] focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="win-minutes"
              className="text-sm font-semibold text-[#1f2c27]"
            >
              Estimated scroll minutes saved
            </label>
            <input
              id="win-minutes"
              name="win-minutes"
              type="number"
              min={0}
              max={600}
              defaultValue={15}
              className="min-h-12 w-32 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base text-[#1f2c27] focus:border-[#2f5d50] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-12 w-full rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
          >
            Save this micro-win
          </button>
        </form>
      </section>
    );
  }

  return (
    <section
      aria-label="Win confirmed"
      className="flex flex-col gap-5 pt-8 text-center"
    >
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ece7dc] text-[#2f5d50]">
        <Sparkles size={28} aria-hidden="true" />
      </span>
      <h2 className="font-display text-2xl font-semibold text-[#1f2c27]">
        Micro-win logged. It counts.
      </h2>

      {recentWins.length > 0 ? (
        <ul className="flex flex-col gap-2 text-left">
          {recentWins.map((win) => (
            <li
              key={win.id}
              className="rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-3 text-sm text-[#1f2c27]"
            >
              <span className="font-medium">{win.note}</span>
              <span className="block text-xs text-[#576660]">
                +{win.minutesSaved} scroll minutes reclaimed
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[#576660]">Your first win is on the board.</p>
      )}

      {!hasProfile ? (
        <Link
          href="/profile"
          className="mx-auto block w-fit rounded-full border border-[#2f5d50]/40 px-5 py-2.5 text-sm font-semibold text-[#2f5d50] transition-colors hover:border-[#2f5d50]"
        >
          Personalize my mode in 30s
        </Link>
      ) : null}

      <button
        type="button"
        onClick={onDone}
        className="min-h-12 w-full rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
      >
        Back to home
      </button>
    </section>
  );
}
