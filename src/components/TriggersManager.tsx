"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus, Timer, Trash2 } from "lucide-react";
import { loadRules, saveRules } from "@/lib/storage";
import { formatActionAfterIWill } from "@/lib/triggers";
import type { WhenThenRule } from "@/lib/types";

const TRIGGER_MAX_CHARS = 120;
const ACTION_MAX_CHARS = 160;

const QUICK_EXAMPLES: readonly { trigger: string; action: string }[] = [
  {
    trigger: "I open TikTok in bed",
    action: "Write 3 ugly bullets",
  },
  {
    trigger: "I feel bored after lunch",
    action: "Reply to one pending email",
  },
  {
    trigger: "Blank brain at my desk",
    action: "Type the ugliest first line",
  },
];

function makeRuleId(): string {
  return `rule-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Personal "When [trigger], I will [action]" implementation-intention
 * cards (Gollwitzer & Sheeran, 2006): pre-decided cues boost
 * follow-through by removing in-the-moment negotiation.
 *
 * Everything stays private in localStorage; each card links straight into
 * a 5-minute solo sprint via `/?task=<action>`.
 */
export default function TriggersManager() {
  const [rules, setRules] = useState<WhenThenRule[]>([]);
  const [triggerText, setTriggerText] = useState("");
  const [actionText, setActionText] = useState("");

  // Hydration-safe: read localStorage only after mount, never during SSR.
  useEffect(() => {
    setRules(loadRules());
  }, []);

  const canAdd = triggerText.trim().length > 0 && actionText.trim().length > 0;

  function addRule(trigger: string, action: string): void {
    const triggerTrimmed = trigger.trim();
    const actionTrimmed = action.trim();
    if (!triggerTrimmed || !actionTrimmed) return;
    const rule: WhenThenRule = {
      id: makeRuleId(),
      trigger: triggerTrimmed,
      action: actionTrimmed,
      createdAt: new Date().toISOString(),
    };
    const next = [...loadRules(), rule];
    saveRules(next);
    setRules(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    addRule(triggerText, actionText);
    setTriggerText("");
    setActionText("");
  }

  function deleteRule(id: string): void {
    const next = loadRules().filter((rule) => rule.id !== id);
    saveRules(next);
    setRules(next);
  }

  return (
    <section aria-label="When-Then rules" className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold text-[#1f2c27]">
          When [trigger], I will [action]
        </h2>
        <p className="text-sm leading-relaxed text-[#576660]">
          Pre-decided cues boost follow-through by removing in-the-moment
          negotiation.
        </p>
        <p className="text-xs text-[#576660]">
          Implementation intentions — Gollwitzer & Sheeran, 2006
        </p>
      </header>

      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-2">
          <label
            htmlFor="rule-trigger"
            className="text-sm font-semibold text-[#1f2c27]"
          >
            When…
          </label>
          <input
            id="rule-trigger"
            name="rule-trigger"
            type="text"
            value={triggerText}
            maxLength={TRIGGER_MAX_CHARS}
            placeholder="I open TikTok in bed"
            onChange={(event) => setTriggerText(event.target.value)}
            className="min-h-12 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base text-[#1f2c27] placeholder:text-[#576660]/60 focus:border-[#2f5d50] focus:outline-none"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label
            htmlFor="rule-action"
            className="text-sm font-semibold text-[#1f2c27]"
          >
            I will… (5-minute action)
          </label>
          <input
            id="rule-action"
            name="rule-action"
            type="text"
            value={actionText}
            maxLength={ACTION_MAX_CHARS}
            placeholder="Write 3 ugly bullets"
            onChange={(event) => setActionText(event.target.value)}
            className="min-h-12 w-full rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 text-base text-[#1f2c27] placeholder:text-[#576660]/60 focus:border-[#2f5d50] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!canAdd}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2f5d50] px-6 text-base font-semibold text-[#fffefb] shadow-sm transition-colors hover:bg-[#24493f] disabled:cursor-not-allowed disabled:bg-[#ece7dc] disabled:text-[#576660]"
        >
          <Plus size={16} aria-hidden="true" />
          Add When-Then rule
        </button>
      </form>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#576660]">
          Quick tap examples
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_EXAMPLES.map((example) => (
            <button
              key={example.trigger}
              type="button"
              onClick={() => {
                setTriggerText(example.trigger);
                setActionText(example.action);
              }}
              className="min-h-12 rounded-full bg-[#ece7dc] px-4 text-sm font-medium text-[#1f2c27] transition-colors hover:bg-[#e4ddcf]"
            >
              {example.trigger} → {example.action}
            </button>
          ))}
        </div>
      </div>

      {rules.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {rules.map((rule) => {
            // Keep the composed sentence clean: "…, I will open the file",
            // never "…, I will I open the file".
            const action = formatActionAfterIWill(rule.action);
            return (
              <li
                key={rule.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#1f2c27]/10 bg-[#fffefb] p-4 shadow-sm"
              >
                <p className="text-sm leading-relaxed text-[#1f2c27]">
                  <span className="text-[#576660]">When </span>
                  <span className="font-semibold">{rule.trigger}</span>
                  <span className="text-[#576660]">, I will </span>
                  <span className="font-semibold">{action}</span>
                </p>
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/?task=${encodeURIComponent(action)}`}
                    className="flex min-h-12 items-center gap-1.5 rounded-full border border-[#2f5d50]/40 px-4 text-sm font-semibold text-[#2f5d50] transition-colors hover:border-[#2f5d50]"
                  >
                    <Timer size={14} aria-hidden="true" />
                    Start 5-min sprint
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteRule(rule.id)}
                    aria-label={`Delete rule: ${rule.trigger}`}
                    className="flex min-h-12 min-w-12 items-center justify-center rounded-full text-[#576660] transition-colors hover:bg-[#ece7dc] hover:text-[#1f2c27]"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-[#1f2c27]/15 p-4 text-sm leading-relaxed text-[#576660]">
          No When-Then cards yet — add your first above.
        </p>
      )}
    </section>
  );
}
