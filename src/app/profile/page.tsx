import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import ProfileSurvey from "@/components/ProfileSurvey";

export const metadata: Metadata = {
  title: "Your Adaptive Profile — Why Later?",
  description:
    "A 30-second, 3-tap check-in that tunes Why Later? to your scroll trap, emotional blocker, and preferred tone.",
};

export default function ProfilePage() {
  return (
    <main className="flex flex-col gap-6">
      <ProfileSurvey />
      <BottomNav />
    </main>
  );
}
