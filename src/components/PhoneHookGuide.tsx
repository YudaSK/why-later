"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Smartphone } from "lucide-react";
import { buildRescueUrl, HOOK_APPS } from "@/lib/triggers";

type Platform = "ios" | "android";

/** Safe SSR fallback until the live origin is read after mount. */
const FALLBACK_ORIGIN = "https://why-later.vercel.app";

const GUIDE_STEPS: Record<
  Platform,
  readonly { title: string; body: string }[]
> = {
  ios: [
    {
      title: "Open the Shortcuts app",
      body: "Go to Automation, tap +, and choose Create Personal Automation.",
    },
    {
      title: "Pick the scroll app",
      body: "Choose App, select TikTok (or Instagram), set it to Is Opened, then choose Run Immediately.",
    },
    {
      title: "Open your Rescue URL",
      body: "Add the Open URLs action and paste your Rescue URL. Now tapping the app opens Why Later? first.",
    },
  ],
  android: [
    {
      title: "Open Modes & Routines",
      body: "In Settings, find Modes and Routines (Samsung) or Routine flow, then start a New routine.",
    },
    {
      title: "Set the trigger",
      body: "Choose When an app is opened and select TikTok (or Instagram).",
    },
    {
      title: "Set the action",
      body: "Add an action to open a link, paste your Rescue URL, then save the routine.",
    },
  ],
};

/**
 * The phone hook guide: pick a scroll app, copy the generated Rescue URL,
 * and follow a concise 3-step iOS Shortcuts or Android Modes & Routines
 * setup so Why Later? auto-opens the moment a scroll app is tapped.
 */
export default function PhoneHookGuide() {
  const [origin, setOrigin] = useState(FALLBACK_ORIGIN);
  const [selectedApp, setSelectedApp] = useState("tiktok");
  const [platform, setPlatform] = useState<Platform>("ios");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  // Hydration-safe: swap the fallback origin for the live one after mount.
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const rescueUrl = buildRescueUrl(origin, selectedApp);

  const selectApp = (appId: string) => {
    setSelectedApp(appId);
    setCopied(false);
    setCopyFailed(false);
  };

  const copyUrl = async () => {
    setCopied(false);
    setCopyFailed(false);
    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.clipboard ||
        typeof navigator.clipboard.writeText !== "function"
      ) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(rescueUrl);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };

  return (
    <section
      aria-label="Phone hook guide"
      className="flex flex-col gap-4"
    >
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold text-[#1f2c27]">
          Phone hook: auto-open the rescue
        </h2>
        <p className="text-sm leading-relaxed text-[#576660]">
          Pick the app that traps you, then make your phone open Why Later?
          the moment it is tapped.
        </p>
      </header>

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Target app"
      >
        {HOOK_APPS.map((app) => (
          <button
            key={app.id}
            type="button"
            aria-pressed={selectedApp === app.id}
            onClick={() => selectApp(app.id)}
            className={`min-h-12 rounded-full px-4 text-sm font-semibold transition-colors ${
              selectedApp === app.id
                ? "bg-[#2f5d50] text-[#fffefb]"
                : "bg-[#ece7dc] text-[#1f2c27] hover:bg-[#e4ddcf]"
            }`}
          >
            {app.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
          Your Rescue URL
        </p>
        <code className="block overflow-x-auto whitespace-nowrap rounded-xl bg-[#ece7dc] px-3 py-2.5 text-sm font-medium text-[#1f2c27]">
          {rescueUrl}
        </code>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void copyUrl()}
            className="flex min-h-12 items-center gap-2 rounded-full bg-[#2f5d50] px-4 text-sm font-semibold text-[#fffefb] transition-colors hover:bg-[#24493f]"
          >
            {copied ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
            {copied ? "Copied!" : "Copy Rescue URL"}
          </button>
          <Link
            href={`/?rescue=${encodeURIComponent(selectedApp)}`}
            className="flex min-h-12 items-center gap-1.5 rounded-full border border-[#1f2c27]/15 bg-[#fffefb] px-4 text-sm font-semibold text-[#1f2c27] transition-colors hover:border-[#1f2c27]/30"
          >
            Test this hook now
          </Link>
        </div>
        {copied ? (
          <p role="status" className="text-xs text-[#2f5d50]">
            Copied! Paste it into your shortcut or routine.
          </p>
        ) : null}
        {copyFailed ? (
          <p role="status" className="text-xs leading-relaxed text-[#576660]">
            Copy is not available here — long-press the URL above to copy it
            manually.
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        <div
          className="grid grid-cols-2 gap-2"
          role="tablist"
          aria-label="Phone platform guide"
        >
          <button
            type="button"
            role="tab"
            aria-selected={platform === "ios"}
            onClick={() => setPlatform("ios")}
            className={`min-h-12 rounded-full px-3 text-sm font-semibold transition-colors ${
              platform === "ios"
                ? "bg-[#2f5d50] text-[#fffefb]"
                : "bg-[#ece7dc] text-[#1f2c27] hover:bg-[#e4ddcf]"
            }`}
          >
            iPhone (iOS Shortcuts)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={platform === "android"}
            onClick={() => setPlatform("android")}
            className={`min-h-12 rounded-full px-3 text-sm font-semibold transition-colors ${
              platform === "android"
                ? "bg-[#2f5d50] text-[#fffefb]"
                : "bg-[#ece7dc] text-[#1f2c27] hover:bg-[#e4ddcf]"
            }`}
          >
            Android (Modes & Routines)
          </button>
        </div>

        <ol className="flex flex-col gap-2.5">
          {GUIDE_STEPS[platform].map((step, index) => (
            <li
              key={step.title}
              className="flex gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ece7dc] text-xs font-bold text-[#2f5d50]"
              >
                {index + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-[#1f2c27]">
                  {step.title}
                </span>
                <span className="text-sm leading-relaxed text-[#576660]">
                  {step.body}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-[#ece7dc]/60 p-3 text-xs leading-relaxed text-[#576660]">
        <Smartphone
          size={14}
          className="mt-0.5 shrink-0 text-[#2f5d50]"
          aria-hidden="true"
        />
        Tip: add Why Later? to your Home Screen (Share → Add to Home Screen
        on iPhone; browser menu → Add to Home screen on Android) so rescues
        open full-screen like a native app.
      </p>
    </section>
  );
}
