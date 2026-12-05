import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";
import PhoneHookGuide from "@/components/PhoneHookGuide";
import TriggersManager from "@/components/TriggersManager";

export const metadata: Metadata = {
  title: "When-Then Triggers — Why Later?",
  description:
    "Personal When-Then implementation intentions plus a phone hook that auto-opens a rescue whenever a scroll app is tapped.",
};

export default function TriggersPage() {
  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 pt-4 text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1f2c27]">
          When-Then Triggers
        </h1>
        <p className="text-sm leading-relaxed text-[#576660]">
          Decide once, in advance. Your phone does the reminding.
        </p>
      </header>
      <TriggersManager />
      <PhoneHookGuide />
      <BottomNav />
    </main>
  );
}
