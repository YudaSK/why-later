import type { RoomNudge, RoomSprint, RoomWin } from "./types";

/**
 * Pure client-side Judge Demo sandbox state.
 *
 * This module intentionally imports NOTHING from `supabase.ts` or `rooms.ts`
 * (not even transitively) and never touches the network — the demo room is
 * simulated entirely in React state so judges can explore `/room/DEMO26`
 * with zero database setup, strictly separate from real-user proof.
 */

/** Matches `DEMO_ROOM_CODE` in rooms.ts without importing it (keeps this module Supabase-free). */
export const DEMO_SANDBOX_CODE = "DEMO26";

const SAMPLE_BADGE = "(Sample Demo)";

export interface DemoRoomState {
  roomCode: typeof DEMO_SANDBOX_CODE;
  roomName: string;
  sprints: RoomSprint[];
  wins: RoomWin[];
  nudges: RoomNudge[];
}

function isoFrom(nowMs: number, offsetMs: number): string {
  return new Date(nowMs + offsetMs).toISOString();
}

/**
 * The pristine sandbox: 2 active sample sprinters with realistic remaining
 * time, 3 concrete sample wins, and 1 recent supportive sample nudge —
 * every participant clearly badged `(Sample Demo)`.
 */
export function createInitialDemoState(nowMs: number = Date.now()): DemoRoomState {
  return {
    roomCode: DEMO_SANDBOX_CODE,
    roomName: "Late-Night Study Room (Simulated)",
    sprints: [
      {
        id: "demo-sprint-aiman",
        room_code: DEMO_SANDBOX_CODE,
        nickname: `Aiman ${SAMPLE_BADGE}`,
        emotion: "anxious",
        task_label: "FYP intro chapter",
        micro_step: "Draft 3 ugly bullet points",
        duration_sec: 300,
        status: "active",
        // Started ~90s ago -> roughly 3:30 left on the clock.
        started_at: isoFrom(nowMs, -90 * 1000),
        completed_at: null,
      },
      {
        id: "demo-sprint-meiling",
        room_code: DEMO_SANDBOX_CODE,
        nickname: `Mei Ling ${SAMPLE_BADGE}`,
        emotion: "blank",
        task_label: "Group presentation slides",
        micro_step: "Write slide 1 title only",
        duration_sec: 300,
        status: "active",
        // Started ~3.5 min ago -> roughly 1:30 left on the clock.
        started_at: isoFrom(nowMs, -210 * 1000),
        completed_at: null,
      },
    ],
    wins: [
      {
        id: "demo-win-1",
        room_code: DEMO_SANDBOX_CODE,
        nickname: `Priya ${SAMPLE_BADGE}`,
        concrete_note: "Drafted 3 bullet points for FYP intro",
        minutes_saved: 20,
        created_at: isoFrom(nowMs, -6 * 60 * 1000),
      },
      {
        id: "demo-win-2",
        room_code: DEMO_SANDBOX_CODE,
        nickname: `Aiman ${SAMPLE_BADGE}`,
        concrete_note: "Replied to the lecturer's email",
        minutes_saved: 15,
        created_at: isoFrom(nowMs, -14 * 60 * 1000),
      },
      {
        id: "demo-win-3",
        room_code: DEMO_SANDBOX_CODE,
        nickname: `Mei Ling ${SAMPLE_BADGE}`,
        concrete_note: "Wrote the ugliest first line of slide 2",
        minutes_saved: 15,
        created_at: isoFrom(nowMs, -32 * 60 * 1000),
      },
    ],
    nudges: [
      {
        id: "demo-nudge-1",
        room_code: DEMO_SANDBOX_CODE,
        from_nickname: `Priya ${SAMPLE_BADGE}`,
        to_nickname: null,
        message: "5 mins only — I'm starting with you",
        created_at: isoFrom(nowMs, -3 * 60 * 1000),
      },
    ],
  };
}
