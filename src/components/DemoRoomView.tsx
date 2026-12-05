"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlaskConical,
  Heart,
  LifeBuoy,
  RotateCcw,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import BottomNav from "./BottomNav";
import RescueFlow from "./RescueFlow";
import SprintTimer from "./SprintTimer";
import {
  DEMO_SANDBOX_CODE,
  createInitialDemoState,
  type DemoRoomState,
} from "@/lib/demo-sandbox";
import { PRESET_NUDGES, computeRemainingSeconds, formatCountdown } from "@/lib/rooms";
import type { EmotionId, RoomSprint } from "@/lib/types";

/** The judge's own sandbox identity — clearly not a real user. */
const JUDGE_NICKNAME = "You (Sandbox)";

type DemoMode = "room" | "rescue" | "sprint";

interface DemoToast {
  from: string;
  message: string;
}

/**
 * The isolated Judge Demo Sandbox behind `/room/DEMO26`.
 *
 * Everything here is React state initialized from `createInitialDemoState()`:
 * no fetch, no Supabase, no persistence — so judges can try the full rescue
 * flow while real-user hackathon proof stays strictly separate.
 */
export default function DemoRoomView() {
  const [demoState, setDemoState] = useState<DemoRoomState>(() =>
    createInitialDemoState(),
  );
  const [mode, setMode] = useState<DemoMode>("room");
  const [toast, setToast] = useState<DemoToast | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const toastTimer = useRef<number | null>(null);

  // Live 1-second ticking while the sandbox room view is resting.
  useEffect(() => {
    if (mode !== "room") return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [mode]);

  // Clear any pending toast timer on unmount.
  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((from: string, message: string) => {
    setToast({ from, message });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);

  const activeSprints = demoState.sprints.filter(
    (sprint) =>
      sprint.status !== "completed" &&
      computeRemainingSeconds(sprint.started_at, sprint.duration_sec, nowMs) > 0,
  );

  const resetDemo = useCallback(() => {
    setDemoState(createInitialDemoState());
    setToast(null);
    setMode("room");
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
  }, []);

  const sendDemoNudge = useCallback(
    (message: string) => {
      showToast(JUDGE_NICKNAME, message);
      setDemoState((prev) => ({
        ...prev,
        nudges: [
          {
            id: `demo-nudge-you-${Date.now()}`,
            room_code: DEMO_SANDBOX_CODE,
            from_nickname: JUDGE_NICKNAME,
            to_nickname: null,
            message,
            created_at: new Date().toISOString(),
          },
          ...prev.nudges,
        ],
      }));
    },
    [showToast],
  );

  // --- Sandbox-wired rescue flow callbacks (local state only) ---------------

  const handleDemoSprintStart = useCallback(
    async (payload: {
      emotion: EmotionId;
      taskLabel: string;
      microStep: string;
      durationSec: number;
    }): Promise<string | null> => {
      const id = `demo-sprint-you-${Date.now()}`;
      setDemoState((prev) => ({
        ...prev,
        sprints: [
          {
            id,
            room_code: DEMO_SANDBOX_CODE,
            nickname: JUDGE_NICKNAME,
            emotion: payload.emotion,
            task_label: payload.taskLabel,
            micro_step: payload.microStep,
            duration_sec: payload.durationSec,
            status: "active",
            started_at: new Date().toISOString(),
            completed_at: null,
          },
          ...prev.sprints,
        ],
      }));
      return id;
    },
    [],
  );

  const handleDemoSprintComplete = useCallback(
    async (
      sprintId: string,
      status: "completed" | "extended",
      note?: string,
      minutesSaved?: number,
    ): Promise<void> => {
      setDemoState((prev) => {
        const sprints = prev.sprints.map((sprint) =>
          sprint.id === sprintId
            ? status === "extended"
              ? {
                  ...sprint,
                  status,
                  // A clean fresh 10:00 block — matches SprintTimer's
                  // extension, never bolted onto the expired started_at.
                  started_at: new Date().toISOString(),
                  duration_sec: 600,
                }
              : {
                  ...sprint,
                  status,
                  completed_at: new Date().toISOString(),
                }
            : sprint,
        );
        const cleanNote = (note ?? "").trim();
        const wins =
          status === "completed" && cleanNote
            ? [
                {
                  id: `demo-win-you-${Date.now()}`,
                  room_code: DEMO_SANDBOX_CODE,
                  nickname: JUDGE_NICKNAME,
                  concrete_note: cleanNote,
                  minutes_saved: minutesSaved ?? 15,
                  created_at: new Date().toISOString(),
                },
                ...prev.wins,
              ]
            : prev.wins;
        return { ...prev, sprints, wins };
      });
    },
    [],
  );

  // --- Instant 5:00 sprint alongside the sample friends -----------------------

  const logInstantWin = useCallback((note: string, minutesSaved: number) => {
    setDemoState((prev) => ({
      ...prev,
      wins: [
        {
          id: `demo-win-you-${Date.now()}`,
          room_code: DEMO_SANDBOX_CODE,
          nickname: JUDGE_NICKNAME,
          concrete_note: note.trim() || "5 minutes beside the demo crew",
          minutes_saved: minutesSaved,
          created_at: new Date().toISOString(),
        },
        ...prev.wins,
      ],
    }));
  }, []);

  // --- Active rescue flow (full 5-4-3-2-1 walk-through) -----------------------

  if (mode === "rescue") {
    return (
      <main className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#ece7dc]/60 px-4 py-2.5">
          <p className="text-xs font-medium text-[#576660]">
            Demo rescue flow — everything below is simulated
          </p>
          <button
            type="button"
            onClick={() => setMode("room")}
            className="min-h-12 rounded-full px-4 text-sm font-semibold text-[#2f5d50] transition-colors hover:bg-[#ece7dc]"
          >
            Back to demo room
          </button>
        </div>
        <RescueFlow
          initialRescueSource="tiktok"
          roomCodeOverride={DEMO_SANDBOX_CODE}
          persistSoloWin={false}
          onRoomSprintStart={handleDemoSprintStart}
          onRoomSprintComplete={handleDemoSprintComplete}
          onExit={() => setMode("room")}
        />
      </main>
    );
  }

  // --- Instant independent 5:00 sprint ------------------------------------------

  if (mode === "sprint") {
    return (
      <main className="flex flex-col gap-4 pt-2">
        <SprintTimer
          taskLabel="Sprint together with the demo crew"
          microStep="Your own tiny step — ugly counts as done"
          initialMinutes={5}
          emotion="bored"
          hasProfile={false}
          sharedRoomCode={DEMO_SANDBOX_CODE}
          onExtend={() => {
            // Local sandbox sprint — nothing to sync, the fresh timer keeps running.
          }}
          onLogWin={(note, minutesSaved) => logInstantWin(note, minutesSaved)}
          onDone={() => setMode("room")}
        />
      </main>
    );
  }

  // --- Resting sandbox room view -------------------------------------------------

  return (
    <main className="flex flex-col gap-6">
      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#2f5d50]/30 bg-[#ece7dc] p-4 text-sm leading-relaxed text-[#1f2c27]"
        >
          <span className="font-semibold">{toast.from}:</span> {toast.message}
        </p>
      ) : null}

      <section
        aria-label="Demo sandbox banner"
        className="flex flex-col gap-2 rounded-2xl border border-[#2f5d50]/25 bg-[#fffefb] p-4 shadow-sm"
      >
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-[#1f2c27]">
          <FlaskConical size={20} className="text-[#2f5d50]" aria-hidden="true" />
          Demo Sandbox (Simulated Data)
        </h1>
        <p className="text-sm leading-relaxed text-[#576660]">
          Every friend, sprint, and win here is simulated for evaluation. The
          sandbox runs fully in your browser and is kept strictly separate
          from real-user hackathon proof — zero database involved.
        </p>
      </section>

      <header className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-semibold text-[#1f2c27]">
          {demoState.roomName}
        </h2>
        <p className="flex items-center gap-2 text-sm text-[#576660]">
          Room code:
          <span className="rounded-full bg-[#ece7dc] px-3 py-1 text-xs font-semibold tracking-widest text-[#1f2c27]">
            {demoState.roomCode}
          </span>
        </p>
      </header>

      <section
        aria-label="Live sprinters"
        className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
          <Users size={16} className="text-[#2f5d50]" aria-hidden="true" />
          Sprinting now
        </h3>
        {activeSprints.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {activeSprints.map((sprint: RoomSprint) => {
              const remaining = computeRemainingSeconds(
                sprint.started_at,
                sprint.duration_sec,
                nowMs,
              );
              return (
                <li
                  key={sprint.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#ece7dc]/60 p-3"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold text-[#1f2c27]">
                      {sprint.nickname}
                    </span>
                    <span className="truncate text-xs text-[#576660]">
                      {sprint.micro_step}
                    </span>
                  </div>
                  <span
                    role="timer"
                    suppressHydrationWarning
                    className="font-display text-lg font-semibold tabular-nums text-[#2f5d50]"
                  >
                    {formatCountdown(remaining)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm leading-relaxed text-[#576660]">
            Nobody sprinting right now — start one below and watch it appear
            live beside the sample friends.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => setMode("rescue")}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
        >
          <LifeBuoy size={18} aria-hidden="true" />
          1-Tap Launch Demo Rescue Flow
        </button>
        <p className="text-center text-xs text-[#576660]">
          Full 5-4-3-2-1 Scroll Breaker → Emotion → Micro-Step → Sprint, all
          inside the sandbox.
        </p>
        <button
          type="button"
          onClick={() => setMode("sprint")}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#2f5d50]/40 px-6 text-sm font-semibold text-[#2f5d50] transition-colors hover:border-[#2f5d50]"
        >
          <Zap size={16} aria-hidden="true" />
          Instant 5-Min Sprint Together
        </button>
        <button
          type="button"
          onClick={resetDemo}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#ece7dc] px-6 text-sm font-semibold text-[#576660] transition-colors hover:text-[#1f2c27]"
        >
          <RotateCcw size={16} aria-hidden="true" />
          Reset Demo
        </button>
      </div>

      <section
        aria-label="Gentle nudges"
        className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
          <Heart size={16} className="text-[#2f5d50]" aria-hidden="true" />
          Gentle Nudge
        </h3>
        <div className="flex flex-wrap gap-2">
          {PRESET_NUDGES.map((message) => (
            <button
              key={message}
              type="button"
              onClick={() => sendDemoNudge(message)}
              className="min-h-12 rounded-full bg-[#ece7dc] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:bg-[#e4ddcf]"
            >
              {message}
            </button>
          ))}
        </div>
        {demoState.nudges.length > 0 ? (
          <ul className="flex flex-col gap-1.5 border-t border-[#1f2c27]/10 pt-3">
            {demoState.nudges.slice(0, 3).map((nudge) => (
              <li key={nudge.id} className="text-xs leading-relaxed text-[#576660]">
                <span className="font-semibold text-[#1f2c27]">
                  {nudge.from_nickname}
                </span>
                {" — "}
                {nudge.message}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section
        aria-label="Concrete wins feed"
        className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
          <Trophy size={16} className="text-[#2f5d50]" aria-hidden="true" />
          Concrete Wins
        </h3>
        <ul className="flex flex-col gap-2">
          {demoState.wins.map((win) => (
            <li key={win.id} className="text-sm text-[#1f2c27]">
              <span className="font-medium">{win.nickname}</span>
              <span className="block text-xs text-[#576660]">
                {win.concrete_note} · +{win.minutes_saved} scroll minutes
                reclaimed
              </span>
            </li>
          ))}
        </ul>
      </section>

      <BottomNav />
    </main>
  );
}
