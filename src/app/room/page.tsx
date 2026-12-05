import type { Metadata } from "next";
import RoomHub from "@/components/RoomHub";

export const metadata: Metadata = {
  title: "Friend Rooms — Why Later?",
  description:
    "Create or join a Friend Body-Double room: shared 5-minute sprints, gentle nudges, and concrete wins — no logins required.",
};

export default function RoomPage() {
  return <RoomHub />;
}
