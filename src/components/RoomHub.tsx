"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Loader2,
  LogOut,
  Play,
  Scale,
  User,
  Users,
} from "lucide-react";
import BottomNav from "./BottomNav";
import { createRoom, normalizeRoomCode } from "@/lib/rooms";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  clearJoinedRoom,
  loadJoinedRoom,
  loadNickname,
  saveNickname,
  type JoinedRoom,
} from "@/lib/storage";

/**
 * The Create-or-Join hub behind /room.
 *
 * Nickname lives in localStorage only (zero email/password). Joining needs
 * just a 4–8 char code; creating needs Supabase — and when it is not
 * configured, the Judge Demo Sandbox stays one tap away.
 */
export default function RoomHub() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [nickname, setNickname] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [roomName, setRoomName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinedRoom, setJoinedRoom] = useState<JoinedRoom | null>(null);

  // Hydration-safe: read localStorage only after mount, never during SSR.
  useEffect(() => {
    setNickname(loadNickname());
    setNicknameDraft(loadNickname() ?? "");
    setJoinedRoom(loadJoinedRoom());
  }, []);

  const saveNicknameDraft = useCallback(() => {
    const clean = nicknameDraft.trim();
    if (!clean) return;
    saveNickname(clean);
    setNickname(clean);
  }, [nicknameDraft]);

  const joinByCode = useCallback(() => {
    const normalized = normalizeRoomCode(joinCode);
    if (!normalized) {
      setJoinError(
        "Room codes are 4–8 letters and numbers (no symbols). Try again?",
      );
      return;
    }
    setJoinError(null);
    router.push(`/room/${normalized}`);
  }, [joinCode, router]);

  const createNewRoom = useCallback(async () => {
    const cleanName = roomName.trim();
    if (!cleanName || creating) return;
    setCreating(true);
    setCreateError(null);
    const result = await createRoom(cleanName);
    setCreating(false);
    if (!result.ok) {
      setCreateError(result.error);
      return;
    }
    if (nickname) saveNickname(nickname);
    router.push(`/room/${result.code}`);
  }, [roomName, creating, nickname, router]);

  const leaveCurrentRoom = useCallback(() => {
    clearJoinedRoom();
    setJoinedRoom(null);
  }, []);

  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 pt-4 text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1f2c27]">
          Friend Body-Double Rooms
        </h1>
        <p className="text-sm leading-relaxed text-[#576660]">
          Scroll less together. A shared 5-minute sprint with friends beats
          willpower alone — no logins, no guilt.
        </p>
      </header>

      {/* Nickname — the only identity we ever ask for. */}
      <section
        aria-label="Your display nickname"
        className="flex flex-col gap-2 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <label
          htmlFor="hub-nickname"
          className="flex items-center gap-2 text-sm font-semibold text-[#1f2c27]"
        >
          <User size={16} className="text-[#2f5d50]" aria-hidden="true" />
          Display nickname
        </label>
        <form
          className="flex flex-col gap-2.5 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            saveNicknameDraft();
          }}
        >
          <input
            id="hub-nickname"
            name="hub-nickname"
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
            disabled={nicknameDraft.trim() === "" || nickname === nicknameDraft.trim()}
            className="min-h-12 rounded-full bg-[#2f5d50] px-6 text-sm font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
          >
            {nickname && nickname === nicknameDraft.trim() ? (
              <>
                <Check size={15} aria-hidden="true" className="inline" /> Saved
              </>
            ) : (
              "Save nickname"
            )}
          </button>
        </form>
        <p className="text-xs text-[#576660]">
          Stays on this device only — no email, no password, ever.
        </p>
      </section>

      {joinedRoom ? (
        <section
          aria-label="Resume current room"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#2f5d50]/25 bg-[#ece7dc]/60 p-4"
        >
          <Link
            href={`/room/${joinedRoom.code}`}
            className="flex min-h-12 flex-1 items-center gap-2 text-sm font-semibold text-[#1f2c27] transition-colors hover:text-[#2f5d50]"
          >
            <Play size={16} className="text-[#2f5d50]" aria-hidden="true" />
            Resume Room {joinedRoom.code}
          </Link>
          <button
            type="button"
            onClick={leaveCurrentRoom}
            className="flex min-h-12 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-[#576660] transition-colors hover:text-[#1f2c27]"
          >
            <LogOut size={14} aria-hidden="true" />
            Leave
          </button>
        </section>
      ) : null}

      {/* Join a room by code. */}
      <section
        aria-label="Join a room"
        className="flex flex-col gap-2 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h2 className="text-sm font-semibold text-[#1f2c27]">
          Join a room with a code
        </h2>
        <form
          className="flex flex-col gap-2.5 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            joinByCode();
          }}
        >
          <input
            id="hub-join-code"
            name="hub-join-code"
            type="text"
            value={joinCode}
            maxLength={10}
            autoCapitalize="characters"
            placeholder="e.g. JOM402"
            autoComplete="off"
            onChange={(event) => setJoinCode(event.target.value)}
            className="min-h-12 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base uppercase tracking-widest text-[#1f2c27] placeholder:normal-case placeholder:tracking-normal placeholder:text-[#576660]/60 focus:border-[#2f5d50] focus:outline-none"
          />
          <button
            type="submit"
            disabled={joinCode.trim() === ""}
            className="min-h-12 rounded-full bg-[#2f5d50] px-6 text-sm font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
          >
            Join room
          </button>
        </form>
        {joinError ? (
          <p role="alert" className="text-xs leading-relaxed text-[#576660]">
            {joinError}
          </p>
        ) : null}
      </section>

      {/* Create a new room. */}
      <section
        aria-label="Create a new room"
        className="flex flex-col gap-2 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
      >
        <h2 className="text-sm font-semibold text-[#1f2c27]">
          Create a new room
        </h2>
        <form
          className="flex flex-col gap-2.5 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void createNewRoom();
          }}
        >
          <input
            id="hub-room-name"
            name="hub-room-name"
            type="text"
            value={roomName}
            maxLength={60}
            placeholder="e.g. CS Assignment Night"
            autoComplete="off"
            onChange={(event) => setRoomName(event.target.value)}
            className="min-h-12 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base text-[#1f2c27] placeholder:text-[#576660]/60 focus:border-[#2f5d50] focus:outline-none"
          />
          <button
            type="submit"
            disabled={roomName.trim() === "" || creating}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-sm font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
          >
            {creating ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Users size={15} aria-hidden="true" />
            )}
            Create room
          </button>
        </form>
        {!configured ? (
          <p className="rounded-2xl bg-[#ece7dc]/60 p-3 text-xs leading-relaxed text-[#576660]">
            Creating real rooms needs a Supabase project (see{" "}
            <span className="font-semibold">supabase/schema.sql</span>). Until
            then, the simulated sandbox works instantly:{" "}
            <Link
              href="/room/DEMO26"
              className="font-semibold text-[#2f5d50] underline"
            >
              open the Judge Demo Sandbox
            </Link>
            .
          </p>
        ) : null}
        {createError ? (
          <p role="alert" className="text-xs leading-relaxed text-[#576660]">
            {createError}
          </p>
        ) : null}
      </section>

      {/* Judge Demo Sandbox card. */}
      <Link
        href="/room/DEMO26"
        className="flex min-h-14 items-center justify-between rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm transition-colors hover:border-[#1f2c27]/25"
      >
        <span className="flex items-center gap-3">
          <Scale size={20} className="text-[#2f5d50]" aria-hidden="true" />
          <span className="flex flex-col">
            <span className="text-base font-semibold text-[#1f2c27]">
              Judge Demo Sandbox
            </span>
            <span className="text-xs text-[#576660]">
              Simulated sample room — zero database setup needed
            </span>
          </span>
        </span>
        <ArrowRight size={18} className="text-[#576660]" aria-hidden="true" />
      </Link>

      <BottomNav />
    </main>
  );
}
