import type { Metadata } from "next";
import Link from "next/link";
import BottomNav from "@/components/BottomNav";
import DemoRoomView from "@/components/DemoRoomView";
import FriendRoomView from "@/components/FriendRoomView";
import { DEMO_ROOM_CODE, normalizeRoomCode } from "@/lib/rooms";

export const metadata: Metadata = {
  title: "Room — Why Later?",
  description:
    "A Friend Body-Double sprint room — shared timers, gentle nudges, and concrete wins.",
};

/**
 * `/room/[code]` — Next.js 15 async params.
 *
 * - `DEMO26` always renders the isolated client-side DemoRoomView
 *   (regardless of Supabase configuration).
 * - Invalid codes get a calm card linking back to /room.
 * - Everything else renders a real Supabase-backed FriendRoomView.
 */
export default async function RoomCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  // Malformed percent-encoding (e.g. `/room/%E0%A4%A`) must show the calm
  // invalid-code card, not crash with a 500.
  let rawCode: string | null;
  try {
    rawCode = decodeURIComponent(code ?? "");
  } catch {
    rawCode = null;
  }
  const normalized = rawCode === null ? null : normalizeRoomCode(rawCode);

  if (normalized === DEMO_ROOM_CODE) {
    return <DemoRoomView />;
  }

  if (normalized === null) {
    return (
      <main className="flex flex-col gap-6">
        <section
          aria-label="Invalid room code"
          className="flex flex-col gap-4 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-5 text-center shadow-sm"
        >
          <h1 className="font-display text-2xl font-semibold text-[#1f2c27]">
            That room code does not look right
          </h1>
          <p className="text-sm leading-relaxed text-[#576660]">
            Room codes are 4–8 letters and numbers, like{" "}
            <span className="font-semibold">JOM402</span>. No symbols, no
            spaces.
          </p>
          <Link
            href="/room"
            className="mx-auto flex min-h-12 w-fit items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f]"
          >
            Back to Friend Rooms
          </Link>
        </section>
        <BottomNav />
      </main>
    );
  }

  return <FriendRoomView roomCode={normalized} />;
}
