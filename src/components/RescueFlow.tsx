"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  LifeBuoy,
  Scale,
  Sparkles,
  Trophy,
  User,
  Users,
} from "lucide-react";
import BottomNav from "./BottomNav";
import EmotionTriage from "./EmotionTriage";
import MicroStepCard from "./MicroStepCard";
import ScrollBreaker from "./ScrollBreaker";
import SprintTimer from "./SprintTimer";
import {
  appendSoloWin,
  loadJoinedRoom,
  loadProfile,
  loadRules,
  loadSoloWins,
} from "@/lib/storage";
import type {
  AdaptiveProfile,
  EmotionId,
  SoloWinRecord,
  TonePreference,
  WhenThenRule,
} from "@/lib/types";

export interface RescueFlowProps {
  initialRescueSource?: string | null;
  initialTask?: string | null;
  onRoomSprintStart?: (payload: {
    emotion: EmotionId;
    taskLabel: string;
    microStep: string;
    durationSec: number;
  }) => Promise<string | null>;
  onRoomSprintComplete?: (
    sprintId: string,
    status: "completed" | "extended",
    note?: string,
    minutesSaved?: number,
  ) => Promise<void>;
}

type RescueStep = "home" | "breaker" | "emotion" | "microstep" | "sprint";

interface SprintState {
  taskLabel: string;
  microStep: string;
  minutes: number;
}

const SLOGAN =
  '"You\'re not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins';

const TONE_LABELS: Record<TonePreference, string> = {
  calm: "Calm",
  direct: "Direct",
  manglish: "Manglish",
};

function makeWinId(): string {
  return `win-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * The full Scroll-to-Action rescue flow.
 *
 * Home -> (1) Scroll Breaker -> (2) Emotion Triage -> (3) Micro-Step ->
 * (4) Sprint Timer -> win logged.
 *
 * `/?rescue=<app>` (initialRescueSource) enters directly at the breaker with
 * no survey or login, and Steps 1–3 never broadcast to any room — only an
 * explicitly shared Step 4 sprint can reach a room.
 */
export default function RescueFlow({
  initialRescueSource,
  initialTask,
  onRoomSprintStart,
  onRoomSprintComplete,
}: RescueFlowProps) {
  const [step, setStep] = useState<RescueStep>(() => {
    if (initialRescueSource) return "breaker";
    if (initialTask) return "emotion";
    return "home";
  });
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState<AdaptiveProfile | null>(null);
  const [savedRules, setSavedRules] = useState<WhenThenRule[]>([]);
  const [soloWins, setSoloWins] = useState<SoloWinRecord[]>([]);
  const [joinedRoom, setJoinedRoom] = useState<{ code: string } | null>(null);
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionId | null>(
    null,
  );
  const [task, setTask] = useState(initialTask ?? "");
  const [shareWithRoom, setShareWithRoom] = useState(true);
  const [sprint, setSprint] = useState<SprintState | null>(null);
  const [roomSprintId, setRoomSprintId] = useState<string | null>(null);

  // Load private local data after mount (no hydration mismatch, no SSR reads).
  useEffect(() => {
    setProfile(loadProfile());
    setSavedRules(loadRules());
    setSoloWins(loadSoloWins());
    setJoinedRoom(loadJoinedRoom());
    if (initialTask) setTask(initialTask);
    setLoaded(true);
  }, [initialTask]);

  const goHome = useCallback(() => {
    setStep("home");
    setSprint(null);
    setRoomSprintId(null);
    // Next rescue starts fresh — no stale emotion from the previous flow.
    setSelectedEmotion(null);
    setSoloWins(loadSoloWins());
  }, []);

  const handleStartSprint = useCallback(
    async (payload: {
      taskLabel: string;
      microStep: string;
      estimatedMinutes: number;
    }) => {
      setTask(payload.taskLabel);
      setSprint({
        taskLabel: payload.taskLabel,
        microStep: payload.microStep,
        minutes: payload.estimatedMinutes,
      });
      setStep("sprint");
      setRoomSprintId(null);

      // Strictly opt-in room broadcast: only Step 4, only when a room is
      // joined AND the share toggle is ON. Steps 1–3 stay private always.
      const roomCode = joinedRoom?.code;
      if (
        roomCode &&
        shareWithRoom &&
        onRoomSprintStart &&
        selectedEmotion
      ) {
        try {
          const sprintId = await onRoomSprintStart({
            emotion: selectedEmotion,
            taskLabel: payload.taskLabel,
            microStep: payload.microStep,
            durationSec: payload.estimatedMinutes * 60,
          });
          setRoomSprintId(sprintId ?? null);
        } catch {
          setRoomSprintId(null);
        }
      }
    },
    [joinedRoom, shareWithRoom, onRoomSprintStart, selectedEmotion],
  );

  const handleExtend = useCallback(() => {
    if (roomSprintId && onRoomSprintComplete) {
      void onRoomSprintComplete(roomSprintId, "extended").catch(() => {
        // Room sync is best-effort; the solo sprint continues regardless.
      });
    }
  }, [roomSprintId, onRoomSprintComplete]);

  const handleLogWin = useCallback(
    async (note: string, minutesSaved: number) => {
      const win: SoloWinRecord = {
        id: makeWinId(),
        note,
        minutesSaved,
        emotion: selectedEmotion ?? undefined,
        taskLabel: sprint?.taskLabel,
        createdAt: new Date().toISOString(),
      };
      setSoloWins(appendSoloWin(win));
      const sprintId = roomSprintId;
      if (sprintId && onRoomSprintComplete) {
        try {
          await onRoomSprintComplete(
            sprintId,
            "completed",
            note,
            minutesSaved,
          );
        } catch {
          // The solo win is already saved — room sync is best-effort.
        }
      }
    },
    [selectedEmotion, sprint, roomSprintId, onRoomSprintComplete],
  );

  // --- Step 1: Scroll Breaker (auto-entry from /?rescue=<app>) -------------
  if (step === "breaker") {
    return loaded ? (
      <ScrollBreaker
        seconds={profile?.scrollBreakerSeconds ?? 5}
        sourceApp={initialRescueSource}
        onComplete={() => setStep("emotion")}
        onCancel={goHome}
      />
    ) : null;
  }

  // --- Step 2: Emotion Triage ------------------------------------------------
  if (step === "emotion") {
    return (
      <EmotionTriage
        selected={selectedEmotion}
        defaultEmotion={profile?.defaultEmotion ?? null}
        tone={profile?.tone ?? "calm"}
        onSelect={(id) => setSelectedEmotion(id)}
        onContinue={() => setStep("microstep")}
        onBack={goHome}
      />
    );
  }

  // --- Step 3: Micro-Step -----------------------------------------------------
  if (step === "microstep") {
    return (
      <MicroStepCard
        emotion={selectedEmotion ?? "blank"}
        initialTask={task}
        profile={profile}
        savedRules={savedRules}
        joinedRoomCode={joinedRoom?.code ?? null}
        shareWithRoom={shareWithRoom}
        onToggleShare={(next) => setShareWithRoom(next)}
        onStartSprint={handleStartSprint}
        onBack={() => setStep("emotion")}
      />
    );
  }

  // --- Step 4: Sprint Timer ---------------------------------------------------
  if (step === "sprint" && sprint) {
    return (
      <SprintTimer
        taskLabel={sprint.taskLabel}
        microStep={sprint.microStep}
        initialMinutes={sprint.minutes}
        emotion={selectedEmotion ?? "blank"}
        hasProfile={profile !== null}
        sharedRoomCode={
          joinedRoom?.code && shareWithRoom ? joinedRoom.code : null
        }
        onExtend={handleExtend}
        onLogWin={(note, minutesSaved) => {
          void handleLogWin(note, minutesSaved);
        }}
        onDone={goHome}
      />
    );
  }

  // --- Home view ----------------------------------------------------------------
  const recentWins = soloWins.slice(0, 3);
  const totalMinutesReclaimed = soloWins.reduce(
    (total, win) => total + (Number.isFinite(win.minutesSaved) ? win.minutesSaved : 0),
    0,
  );

  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 pt-4 text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[#1f2c27]">
          Why Later?
        </h1>
        <p className="text-balance text-base leading-relaxed text-[#576660]">
          {SLOGAN}
        </p>
      </header>

      {loaded && profile ? (
        <Link
          href="/profile"
          className="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-[#ece7dc] px-4 py-2 text-xs font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
        >
          Tuned for: {profile.archetype} • {TONE_LABELS[profile.tone]}
          <span aria-hidden="true">·</span>
          <span className="underline">Adjust</span>
        </Link>
      ) : null}

      <button
        type="button"
        onClick={() => setStep("breaker")}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-lg font-semibold text-[#fffefb] shadow-md transition-colors hover:bg-[#24493f]"
      >
        <LifeBuoy size={22} aria-hidden="true" />
        Rescue Me Now
      </button>
      <p className="text-center text-xs text-[#576660]">
        One tap interrupts the scroll and gets your brain back.
      </p>

      <div className="grid grid-cols-1 gap-3">
        <Link
          href="/profile"
          className="flex min-h-14 items-center justify-between rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm transition-colors hover:border-[#1f2c27]/25"
        >
          <span className="flex items-center gap-3">
            <User size={20} className="text-[#2f5d50]" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="text-base font-semibold text-[#1f2c27]">
                Personalize in 30s
              </span>
              <span className="text-xs text-[#576660]">
                3 taps — your trap, your blocker, your tone
              </span>
            </span>
          </span>
          <ArrowRight size={18} className="text-[#576660]" aria-hidden="true" />
        </Link>
        <Link
          href="/room/DEMO26"
          className="flex min-h-14 items-center justify-between rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm transition-colors hover:border-[#1f2c27]/25"
        >
          <span className="flex items-center gap-3">
            <Scale size={20} className="text-[#2f5d50]" aria-hidden="true" />
            <span className="flex flex-col">
              <span className="text-base font-semibold text-[#1f2c27]">
                Try Judge Demo
              </span>
              <span className="text-xs text-[#576660]">
                Simulated room — no login, nothing real
              </span>
            </span>
          </span>
          <ArrowRight size={18} className="text-[#576660]" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex gap-3">
        <Link
          href="/room"
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#ece7dc] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:bg-[#e4ddcf]"
        >
          <Users size={16} aria-hidden="true" />
          Friend Room
        </Link>
        <Link
          href="/triggers"
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#ece7dc] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:bg-[#e4ddcf]"
        >
          <Bell size={16} aria-hidden="true" />
          Phone Hooks
        </Link>
      </div>

      {loaded && recentWins.length > 0 ? (
        <section
          aria-label="Recent wins"
          className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
            <Trophy size={16} className="text-[#2f5d50]" aria-hidden="true" />
            Recent wins
          </h2>
          <ul className="flex flex-col gap-2">
            {recentWins.map((win) => (
              <li key={win.id} className="text-sm text-[#1f2c27]">
                <span className="font-medium">{win.note}</span>
                <span className="block text-xs text-[#576660]">
                  +{win.minutesSaved} scroll minutes reclaimed
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-center gap-1.5 text-xs text-[#576660]">
            <Sparkles size={12} aria-hidden="true" />
            {totalMinutesReclaimed} minutes reclaimed from the scroll so far
          </p>
        </section>
      ) : null}

      <BottomNav />
    </main>
  );
}
