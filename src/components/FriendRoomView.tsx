"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  Copy,
  Heart,
  Loader2,
  LogOut,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import BottomNav from "./BottomNav";
import SprintTimer from "./SprintTimer";
import {
  PRESET_NUDGES,
  completeRoomSprint,
  computeRemainingSeconds,
  fetchRoomSnapshot,
  formatCountdown,
  isRecentNudge,
  sendRoomNudge,
  startRoomSprint,
  subscribeToRoom,
} from "@/lib/rooms";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  appendSoloWin,
  clearJoinedRoom,
  loadJoinedRoom,
  loadNickname,
  loadProfile,
  saveJoinedRoom,
  saveNickname,
} from "@/lib/storage";
import type { RoomSnapshot } from "@/lib/rooms";
import type { RoomNudge } from "@/lib/types";

interface FriendRoomViewProps {
  /** Already-normalized uppercase room code, guaranteed !== DEMO26. */
  roomCode: string;
}

type RoomMode = "room" | "sprint";

/**
 * A real Friend Body-Double room (Supabase Postgres + Realtime).
 *
 * Degrades calmly: when Supabase env vars are missing it shows a helpful
 * setup notice instead of crashing, and the demo sandbox stays one tap away.
 */
export default function FriendRoomView({ roomCode }: FriendRoomViewProps) {
  const configured = isSupabaseConfigured();
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [nickname, setNickname] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState("");
  const [left, setLeft] = useState(false);
  const [mode, setMode] = useState<RoomMode>("room");
  const [mySprintId, setMySprintId] = useState<string | null>(null);
  const [toast, setToast] = useState<RoomNudge | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [nudgeRecipient, setNudgeRecipient] = useState("everyone");
  const [nudgeNotice, setNudgeNotice] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const loadSnapshot = useCallback(async () => {
    const result = await fetchRoomSnapshot(roomCode);
    if (result.ok) {
      setSnapshot({
        roomName: result.roomName,
        sprints: result.sprints,
        wins: result.wins,
        nudges: result.nudges,
      });
      setLoadError(null);
      setNotFound(false);
    } else {
      setNotFound(Boolean(result.notFound));
      setLoadError(result.error);
    }
  }, [roomCode]);

  // Join the room: remember it locally, load it once, then go live.
  useEffect(() => {
    if (!configured) return;
    setNickname(loadNickname());
    if (loadJoinedRoom()?.code !== roomCode) {
      saveJoinedRoom({ code: roomCode });
    }
    setLeft(false);
    void loadSnapshot();
    const unsubscribe = subscribeToRoom(roomCode, {
      onSprintChange: () => {
        void loadSnapshot();
      },
      onWinInsert: (win) => {
        setSnapshot((prev) =>
          prev ? { ...prev, wins: [win, ...prev.wins] } : prev,
        );
      },
      onNudgeInsert: (nudge) => {
        setToast(nudge);
        if (toastTimer.current !== null) {
          window.clearTimeout(toastTimer.current);
        }
        toastTimer.current = window.setTimeout(() => setToast(null), 6000);
        setSnapshot((prev) =>
          prev ? { ...prev, nudges: [nudge, ...prev.nudges] } : prev,
        );
      },
    });
    return () => {
      unsubscribe();
      if (toastTimer.current !== null) {
        window.clearTimeout(toastTimer.current);
      }
    };
  }, [configured, roomCode, loadSnapshot]);

  // Live 1-second ticking while the room view is resting.
  useEffect(() => {
    if (mode !== "room") return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [mode]);

  // Personalization loads after mount (no SSR reads) so the sprint's
  // confirmed screen knows whether to suggest /profile.
  useEffect(() => {
    setHasProfile(loadProfile() !== null);
  }, []);

  const saveNicknameAndJoin = useCallback(() => {
    const clean = nicknameDraft.trim();
    if (!clean) return;
    saveNickname(clean);
    setNickname(clean);
    setNicknameDraft("");
  }, [nicknameDraft]);

  const leaveRoom = useCallback(() => {
    clearJoinedRoom();
    setLeft(true);
  }, []);

  const rejoinRoom = useCallback(() => {
    saveJoinedRoom({ code: roomCode });
    setLeft(false);
  }, [roomCode]);

  const copyInviteLink = useCallback(async () => {
    const link = `${window.location.origin}/room/${roomCode}`;
    try {
      await navigator.clipboard.writeText(link);
      // Only claim success after a confirmed clipboard write — a blocked
      // clipboard must never say "Invite link copied".
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked — the code badge is still visible to share aloud.
    }
  }, [roomCode]);

  // --- Sprint Together: always the user's OWN fresh 5:00 timer -----------------

  const startSprintTogether = useCallback(async () => {
    setMode("sprint");
    const sprintId = await startRoomSprint({
      roomCode,
      nickname: nickname ?? "Friend",
      emotion: "bored",
      taskLabel: "Sprint together (5:00)",
      microStep: "Your own tiny step — ugly counts as done",
      durationSec: 300,
    });
    setMySprintId(sprintId);
  }, [roomCode, nickname]);

  const finishSharedSprint = useCallback(
    (
      status: "completed" | "extended",
      options?: { addedSeconds?: number; note?: string; minutesSaved?: number },
    ) => {
      const sprintId = mySprintId;
      if (!sprintId) return;
      void completeRoomSprint({
        sprintId,
        roomCode,
        nickname: nickname ?? "Friend",
        status,
        addedSeconds: options?.addedSeconds,
        concreteNote: options?.note,
        minutesSaved: options?.minutesSaved,
      });
    },
    [mySprintId, roomCode, nickname],
  );

  // --- Gentle nudges ---------------------------------------------------------------

  const activeSprinters =
    snapshot?.sprints.filter(
      (sprint) =>
        sprint.status !== "completed" &&
        computeRemainingSeconds(sprint.started_at, sprint.duration_sec, nowMs) >
          0,
    ) ?? [];

  const sendPresetNudge = useCallback(
    async (message: string) => {
      setNudgeNotice(null);
      const result = await sendRoomNudge({
        roomCode,
        fromNickname: nickname ?? "Friend",
        toNickname:
          nudgeRecipient === "everyone" ? null : nudgeRecipient,
        message,
      });
      setNudgeNotice(
        result.ok
          ? "Nudge sent — zero guilt, full support."
          : (result.error ?? "Could not send that just now."),
      );
    },
    [roomCode, nickname, nudgeRecipient],
  );

  const recentNudges =
    snapshot?.nudges.filter((nudge) => isRecentNudge(nudge.created_at, nowMs)) ??
    [];

  // --- Calm failure states (after all hooks) --------------------------------------

  if (!configured) {
    return (
      <main className="flex flex-col gap-6">
        <section
          aria-label="Supabase setup needed"
          className="flex flex-col gap-4 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-5 shadow-sm"
        >
          <h1 className="font-display text-2xl font-semibold text-[#1f2c27]">
            Real rooms need a quick setup
          </h1>
          <p className="text-sm leading-relaxed text-[#576660]">
            Friend rooms run on a free Supabase project. Nothing is broken —
            your solo rescues, triggers, and profile all keep working.
          </p>
          <ol className="flex flex-col gap-2 rounded-2xl bg-[#ece7dc]/60 p-4 text-sm leading-relaxed text-[#1f2c27]">
            <li>
              1. Create a project at{" "}
              <span className="font-semibold">supabase.com</span> (free tier is
              plenty).
            </li>
            <li>
              2. Paste <span className="font-semibold">supabase/schema.sql</span>{" "}
              from this repo into the Supabase SQL Editor.
            </li>
            <li>
              3. Add{" "}
              <code className="rounded bg-[#fffefb] px-1.5 py-0.5 text-xs">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              and{" "}
              <code className="rounded bg-[#fffefb] px-1.5 py-0.5 text-xs">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>{" "}
              to your environment, then restart.
            </li>
          </ol>
          <div className="flex flex-col gap-2.5">
            <Link
              href="/room/DEMO26"
              className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
            >
              <Users size={18} aria-hidden="true" />
              Explore the Judge Demo Sandbox
            </Link>
            <Link
              href="/"
              className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#ece7dc] px-6 text-sm font-semibold text-[#1f2c27] transition-colors hover:bg-[#e4ddcf]"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              Back to Solo Rescue
            </Link>
          </div>
        </section>
        <BottomNav />
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="flex flex-col gap-6">
        <section
          aria-label="Room not found"
          className="flex flex-col gap-4 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-5 text-center shadow-sm"
        >
          <h1 className="font-display text-2xl font-semibold text-[#1f2c27]">
            Hmm — no room with that code
          </h1>
          <p className="text-sm leading-relaxed text-[#576660]">
            Room codes are 4–8 letters and numbers. Ask your friend to re-share
            their code, or start a fresh room yourself.
          </p>
          <Link
            href="/room"
            className="mx-auto flex min-h-12 w-fit items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
          >
            <Users size={18} aria-hidden="true" />
            Create or join a room
          </Link>
        </section>
        <BottomNav />
      </main>
    );
  }

  if (mode === "sprint") {
    return (
      <main className="flex flex-col gap-4 pt-2">
        <SprintTimer
          taskLabel="Sprint together (5:00)"
          microStep="Your own tiny step — ugly counts as done"
          initialMinutes={5}
          emotion="bored"
          hasProfile={hasProfile}
          sharedRoomCode={roomCode}
          onExtend={(addedSeconds) =>
            finishSharedSprint("extended", { addedSeconds })
          }
          onLogWin={(note, minutesSaved) => {
            // Persist the personal win too, so Recent Wins and the
            // confirmed screen display the newly logged win immediately.
            appendSoloWin({
              id: `win-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              note,
              minutesSaved,
              emotion: "bored",
              taskLabel: "Sprint together (5:00)",
              createdAt: new Date().toISOString(),
            });
            finishSharedSprint("completed", {
              note,
              minutesSaved,
            });
          }}
          onDone={() => {
            setMode("room");
            setMySprintId(null);
          }}
        />
      </main>
    );
  }

  // --- Resting room view -----------------------------------------------------------

  return (
    <main className="flex flex-col gap-6">
      {toast ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-[#2f5d50]/30 bg-[#ece7dc] p-4 text-sm leading-relaxed text-[#1f2c27]"
        >
          <span className="font-semibold">{toast.from_nickname}</span>
          {toast.to_nickname ? ` (to ${toast.to_nickname})` : ""} —{" "}
          {toast.message}
        </p>
      ) : null}

      <header className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1f2c27]">
          {snapshot ? snapshot.roomName : `Room ${roomCode}`}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#ece7dc] px-3 py-1 text-xs font-semibold tracking-widest text-[#1f2c27]">
            {roomCode}
          </span>
          <button
            type="button"
            onClick={() => void copyInviteLink()}
            className="flex min-h-12 items-center gap-1.5 rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:border-[#1f2c27]/30"
          >
            {copied ? (
              <>
                <Check size={14} aria-hidden="true" /> Invite link copied
              </>
            ) : (
              <>
                <Copy size={14} aria-hidden="true" /> Copy invite link
              </>
            )}
          </button>
          {left ? (
            <button
              type="button"
              onClick={rejoinRoom}
              className="min-h-12 rounded-full bg-[#ece7dc] px-4 text-sm font-semibold text-[#2f5d50] transition-colors hover:bg-[#e4ddcf]"
            >
              Rejoin room
            </button>
          ) : (
            <button
              type="button"
              onClick={leaveRoom}
              className="flex min-h-12 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
            >
              <LogOut size={14} aria-hidden="true" />
              Leave room
            </button>
          )}
        </div>
        {left ? (
          <p className="text-xs text-[#576660]">
            You left this room — solo rescues stay fully private again.
          </p>
        ) : null}
      </header>

      {nickname === null ? (
        <section
          aria-label="Set your nickname"
          className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
        >
          <p className="text-sm leading-relaxed text-[#576660]">
            What should the room call you? A nickname is all we ever ask for —
            no email, no password.
          </p>
          <form
            className="flex flex-col gap-2.5 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              saveNicknameAndJoin();
            }}
          >
            <input
              id="room-nickname"
              name="room-nickname"
              type="text"
              value={nicknameDraft}
              maxLength={30}
              placeholder="e.g. Aiman"
              autoComplete="off"
              onChange={(event) => setNicknameDraft(event.target.value)}
              className="min-h-12 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base text-[#1f2c27] placeholder:text-[#576660]/60 focus:border-[#2f5d50] focus:outline-none"
            />
            <button
              type="submit"
              disabled={nicknameDraft.trim() === ""}
              className="min-h-12 rounded-full bg-[#2f5d50] px-6 text-sm font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
            >
              Join as {nicknameDraft.trim() || "…"}
            </button>
          </form>
        </section>
      ) : (
        <p className="text-xs text-[#576660]">
          You&apos;re in as{" "}
          <span className="font-semibold text-[#1f2c27]">{nickname}</span>.
        </p>
      )}

      {!snapshot && loadError ? (
        <p
          role="alert"
          className="rounded-2xl bg-[#ece7dc] p-3 text-sm leading-relaxed text-[#576660]"
        >
          {loadError}
        </p>
      ) : null}

      {recentNudges.length > 0 ? (
        <section
          aria-label="Recent nudges"
          className="rounded-2xl border border-[#2f5d50]/25 bg-[#ece7dc]/60 p-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
            Recent support (last 15m)
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {recentNudges.slice(0, 2).map((nudge) => (
              <li
                key={nudge.id}
                className="text-sm leading-relaxed text-[#1f2c27]"
              >
                <span className="font-semibold">
                  {nudge.from_nickname}
                </span>{" "}
                — {nudge.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section
        aria-label="Live sprinters"
        className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
          <Users size={16} className="text-[#2f5d50]" aria-hidden="true" />
          Sprinting now
        </h2>
        {activeSprinters.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {activeSprinters.map((sprint) => {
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
            Nobody sprinting right now. Start one and your friends will see it
            live.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => void startSprintTogether()}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-md transition-colors hover:bg-[#24493f]"
        >
          <Timer size={20} aria-hidden="true" />
          Sprint Together (5:00)
        </button>
        <p className="text-center text-xs text-[#576660]">
          Your own fresh 5:00 timer, side by side with whoever is already
          going.
        </p>
      </div>

      <section
        aria-label="Gentle nudges"
        className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
            <Heart size={16} className="text-[#2f5d50]" aria-hidden="true" />
            Gentle Nudge
          </h2>
          <label className="flex items-center gap-2 text-xs text-[#576660]">
            To:
            <select
              value={nudgeRecipient}
              onChange={(event) => setNudgeRecipient(event.target.value)}
              className="min-h-12 rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-3 text-xs font-medium text-[#1f2c27] focus:border-[#2f5d50] focus:outline-none"
            >
              <option value="everyone">Everyone</option>
              {activeSprinters.map((sprint) => (
                <option key={sprint.id} value={sprint.nickname}>
                  {sprint.nickname}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_NUDGES.map((message) => (
            <button
              key={message}
              type="button"
              onClick={() => void sendPresetNudge(message)}
              className="min-h-12 rounded-full bg-[#ece7dc] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:bg-[#e4ddcf]"
            >
              {message}
            </button>
          ))}
        </div>
        {nudgeNotice ? (
          <p className="text-xs leading-relaxed text-[#576660]">{nudgeNotice}</p>
        ) : null}
      </section>

      <section
        aria-label="Concrete wins feed"
        className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]">
          <Trophy size={16} className="text-[#2f5d50]" aria-hidden="true" />
          Concrete Wins
        </h2>
        {snapshot && snapshot.wins.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {snapshot.wins.map((win) => (
              <li key={win.id} className="text-sm text-[#1f2c27]">
                <span className="font-medium">{win.nickname}</span>
                <span className="block text-xs text-[#576660]">
                  {win.concrete_note} · +{win.minutes_saved} scroll minutes
                  reclaimed
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm leading-relaxed text-[#576660]">
            {snapshot ? (
              "No wins yet — the first tiny one sets the tone."
            ) : (
              <>
                <Loader2
                  size={14}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Setting the room up…
              </>
            )}
          </p>
        )}
      </section>

      <BottomNav />
    </main>
  );
}
