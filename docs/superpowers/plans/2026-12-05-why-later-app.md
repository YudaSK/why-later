# Why Later? Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **CEO Execution Method:** Lead Senior Dev dispatches each task inside `C:\Users\ashir\Documents\hackathon\ILMUcode hackathon\why-later` to OpenCode CLI (`"" | opencode run --standalone --auto -m 9router/ilmu/ilmu-glm-5.3 ...`), then stops to inspect `git status`/`git diff`, run fresh verification tests/builds, and present a review to the CEO before advancing.

**Goal:** Build and deploy **Why Later?**, a mobile-first anti-doomscroll and anti-procrastination PWA for the ILMUcode: Jom Bina Hackathon that interrupts phone scrolling, regulates task-avoidance emotions, generates 5-minute ILMU AI micro-steps, and supports frictionless Friend Body-Double sprint rooms plus an isolated Judge Demo sandbox.

**Repository:** `https://github.com/ejafee/why-later` (local path: `C:\Users\ashir\Documents\hackathon\ILMUcode hackathon\why-later`)

**Architecture:** Next.js App Router (TypeScript + Tailwind CSS) mobile-first PWA deployed on Vercel, using server-side Next.js Route Handlers to call public ILMU API (`https://api.ilmu.ai/v1`) with deterministic fallbacks, `localStorage` for private solo history/triggers/adaptive profile, and Supabase Postgres + Realtime for persistent 6-character Friend Rooms.

**Tech Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (`@supabase/supabase-js`), Vitest (`vitest`, `@testing-library/react`), ILMU AI (`https://api.ilmu.ai/v1`), Vercel.

**Spec:** [2026-12-05-anti-procrastination-design.md](file:///c:/Users/ashir/Documents/hackathon/ILMUcode%20hackathon/why-later/docs/superpowers/specs/2026-12-05-anti-procrastination-design.md)

## Global Constraints

- App brand & PWA name: **`Why Later?`** (repo slug: `why-later`).
- Exact hero slogan on home screen: `"You're not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins`.
- `/?rescue=<app>` and Judge Demo (`/room/DEMO26`) must NEVER be gated behind a survey or login wall.
- Zero sensitive PII collected (display nicknames and room codes only); zero secrets or `.env*` committed to git.
- Server AI routes (`/api/micro-step`, `/api/profile-analyze`) use `AbortSignal.timeout(5000)` and deterministic EN/BM/Manglish fallbacks so UI never hangs or crashes.
- Coding tasks are executed via OpenCode CLI with `9router/ilmu/ilmu-glm-5.3`, followed by mandatory Lead-Dev diff review and verification before the next task.

## Review Focus

- **LLM timeout or malformed JSON:** `https://api.ilmu.ai/v1` returns non-JSON, markdown-fenced JSON, HTTP 5xx, or takes >5s -> server route catches/parses safely and returns HTTP 200 with deterministic fallback (`source: "fallback"`).
- **Task validation bounds:** Empty, whitespace-only, or >300-character task input -> `/api/micro-step` rejects with HTTP 400 and friendly message before calling ILMU AI.
- **Shortcut privacy leak:** Entering `/?rescue=tiktok` while previously joined to room `JOM402` -> Steps 1–3 never emit Supabase events or rows until user leaves room toggle on and explicitly starts Step 4 sprint.
- **Judge Demo isolation:** Opening `/room/DEMO26` or clicking "Try Judge Demo" -> runs purely in client state with visible `"Demo Sandbox (Simulated Data)"` badge and never reads/writes Supabase.
- **Missing Supabase env vars:** Running app or build when `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset -> Solo Rescue, `/profile`, `/triggers`, and `/room/DEMO26` work normally without throwing, and real rooms render a clean setup notice.

---

### Task 1: Project Scaffold, Core Types, Emotion Science & Storage Helpers

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `public/manifest.json`
- Create: `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/lib/types.ts`, `src/lib/emotions.ts`, `src/lib/storage.ts`
- Test: `src/lib/__tests__/emotions-storage.test.ts`

**Interfaces:**
- Produces:
  - `EmotionId` (`"overwhelmed" | "blank" | "bored" | "anxious" | "exhausted"`), `TonePreference` (`"calm" | "direct" | "manglish"`), `AdaptiveProfile`, `WhenThenRule`, `MicroStepResponse`, `SoloWinRecord`, `RoomSprint`, `RoomWin`, `RoomNudge` in `src/lib/types.ts`
  - `EMOTIONS`, `getEmotionMeta(id: EmotionId, tone?: TonePreference)` in `src/lib/emotions.ts`
  - `loadProfile()`, `saveProfile()`, `clearProfile()`, `loadRules()`, `saveRules()`, `loadSoloWins()`, `appendSoloWin()`, `loadNickname()`, `saveNickname()`, `loadJoinedRoom()`, `saveJoinedRoom()` in `src/lib/storage.ts`

- [ ] **Step 1: Scaffold Next.js + Tailwind + Vitest project inside `why-later/`**
  - Working inside the cloned `why-later/` git repo (keeping `docs/` intact), scaffold Next.js App Router (TypeScript, Tailwind CSS, `src/` dir) with package name `"why-later"` and install `@supabase/supabase-js`, `lucide-react`, plus dev dependencies `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`.
  - Add `"test": "vitest run"` to `package.json` and create `.env.example` + `.gitignore` (ignoring `.env*`, `.next`, `node_modules`) + `public/manifest.json` (`name: "Why Later?"`, `short_name: "Why Later?"`).

- [ ] **Step 2: Write the failing test `src/lib/__tests__/emotions-storage.test.ts`**
  ```ts
  import { describe, it, expect, beforeEach } from "vitest";
  import { EMOTIONS, getEmotionMeta } from "../emotions";
  import { saveProfile, loadProfile, clearProfile, appendSoloWin, loadSoloWins } from "../storage";

  describe("emotions & storage", () => {
    beforeEach(() => localStorage.clear());

    it("provides all 5 emotion options with zero-guilt reframes by tone", () => {
      expect(EMOTIONS).toHaveLength(5);
      expect(getEmotionMeta("anxious", "manglish").reframe.length).toBeGreaterThan(10);
    });

    it("persists and clears AdaptiveProfile safely", () => {
      expect(loadProfile()).toBeNull();
      saveProfile({
        archetype: "Overwhelmed Perfectionist",
        insight: "Fear of ugly drafts stalls start.",
        scrollBreakerSeconds: 10,
        defaultEmotion: "anxious",
        tone: "calm",
        microStepStyle: "ugly-first-draft",
        starterIntention: { trigger: "I open TikTok", action: "write 3 ugly bullets" },
      });
      expect(loadProfile()?.scrollBreakerSeconds).toBe(10);
      clearProfile();
      expect(loadProfile()).toBeNull();
    });

    it("appends solo wins up to latest history", () => {
      appendSoloWin({ id: "1", note: "Started intro", minutesSaved: 10, createdAt: "2026-12-05T10:00:00Z" });
      expect(loadSoloWins()).toHaveLength(1);
    });
  });
  ```

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npm test -- src/lib/__tests__/emotions-storage.test.ts`
  - Expected: FAIL with module-not-found errors for `../emotions` and `../storage`.

- [ ] **Step 4: Implement `src/lib/types.ts`, `src/lib/emotions.ts`, `src/lib/storage.ts`, `src/app/layout.tsx`, `src/app/globals.css`**
  - Define all shared TypeScript interfaces in `src/lib/types.ts`.
  - Implement 5 science-backed emotion definitions and tone-aware zero-guilt reframes (`calm`, `direct`, `manglish`) in `src/lib/emotions.ts`.
  - Implement SSR-safe (`typeof window === "undefined"`) `localStorage` helpers in `src/lib/storage.ts`.
  - Configure calm low-anxiety mobile-first viewport (`max-w-md` friendly layout) and PWA manifest link in `src/app/layout.tsx`.

- [ ] **Step 5: Run tests & commit**
  - Run: `npm test -- src/lib/__tests__/emotions-storage.test.ts` -> Expected: PASS (3/3).
  - Commit: `git add .gitignore .env.example package.json tsconfig.json vitest.config.ts public/manifest.json src/ docs/ && git commit -m "chore: scaffold Next.js PWA with emotion types and storage helpers"`

---

### Task 2: ILMU AI Service & API Routes (`/api/micro-step` and `/api/profile-analyze`)

**Files:**
- Create: `src/lib/ilmu-ai.ts`
- Create: `src/app/api/micro-step/route.ts`
- Create: `src/app/api/profile-analyze/route.ts`
- Test: `src/lib/__tests__/ilmu-ai.test.ts`

**Interfaces:**
- Consumes: `EmotionId`, `TonePreference`, `AdaptiveProfile`, `MicroStepResponse` from `src/lib/types.ts`
- Produces:
  - `generateMicroStep(input: { task: string; emotion: EmotionId; shrinkLevel?: 1 | 2; profile?: AdaptiveProfile | null }): Promise<MicroStepResponse & { source: "ilmu" | "fallback" }>`
  - `analyzeProfile(answers: { trap: string; blocker: string; tone: TonePreference }): Promise<AdaptiveProfile & { source: "ilmu" | "fallback" }>`
  - `POST /api/micro-step` (body `{ task, emotion, shrinkLevel?, profile? }` -> `200` JSON or `400` validation error)
  - `POST /api/profile-analyze` (body `{ trap, blocker, tone }` -> `200` JSON or `400` validation error)

- [ ] **Step 1: Write the failing tests in `src/lib/__tests__/ilmu-ai.test.ts`**
  - Test `POST /api/micro-step`:
    1. Rejects empty/whitespace-only or >300-char `task` with status `400`.
    2. Parses valid JSON (including markdown ````json ... ```` fenced output) from mocked `fetch` to `https://api.ilmu.ai/v1/chat/completions` and returns `source: "ilmu"`.
    3. Falls back cleanly (`200`, `source: "fallback"`) when `fetch` rejects/times out (>5s) or returns malformed text, adapting output when `tone: "manglish"` or `shrinkLevel: 2`.
  - Test `POST /api/profile-analyze`:
    1. Returns deterministic `AdaptiveProfile` fallback (`scrollBreakerSeconds: 10` for anxious/perfectionist, `5` for autopilot scroller) when `ILMU_API_KEY` is unset or API errors.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test -- src/lib/__tests__/ilmu-ai.test.ts`
  - Expected: FAIL with module-not-found for `../ilmu-ai` and API route files.

- [ ] **Step 3: Implement `src/lib/ilmu-ai.ts` and the two route handlers**
  - Call `${process.env.ILMU_API_BASE_URL || "https://api.ilmu.ai/v1"}/chat/completions` with `Authorization: Bearer ${process.env.ILMU_API_KEY}`, `model: process.env.ILMU_MODEL || "ilmu-mini-v3.3"`, and `signal: AbortSignal.timeout(5000)`.
  - Extract JSON object safely (strip code fences, regex first `{...}` block, validate required fields) before falling back to EN/BM/Manglish deterministic builders.
  - Validate `task.trim().length >= 1 && task.trim().length <= 300` in `/api/micro-step`.

- [ ] **Step 4: Run tests & verify typecheck**
  - Run: `npm test -- src/lib/__tests__/ilmu-ai.test.ts` and `npx tsc --noEmit`
  - Expected: PASS all tests, 0 TypeScript errors.

- [ ] **Step 5: Commit**
  - `git add src/lib/ilmu-ai.ts src/app/api/ src/lib/__tests__/ilmu-ai.test.ts && git commit -m "feat: add ILMU AI micro-step and profile analysis routes with fallbacks"`

---

### Task 3: Scroll-to-Action Rescue Flow UI (`/` & `/?rescue=<app>`)

**Files:**
- Create: `src/components/ScrollBreaker.tsx`
- Create: `src/components/EmotionTriage.tsx`
- Create: `src/components/MicroStepCard.tsx`
- Create: `src/components/SprintTimer.tsx`
- Create: `src/components/RescueFlow.tsx`
- Modify: `src/app/page.tsx`
- Test: `src/components/__tests__/RescueFlow.test.tsx`

**Interfaces:**
- Consumes: `EMOTIONS`, `getEmotionMeta`, `loadProfile`, `loadRules`, `loadJoinedRoom`, `appendSoloWin`, `POST /api/micro-step`
- Optional prop on `RescueFlow`: `onRoomSprintStart?: (payload: { emotion: EmotionId; taskLabel: string; microStep: string }) => Promise<string | null>`, `onRoomSprintComplete?: (sprintId: string, status: "completed" | "extended", note?: string) => Promise<void>` (wired in Task 5; stays isolated when solo or in demo).

- [ ] **Step 1: Write the failing component tests in `src/components/__tests__/RescueFlow.test.tsx`**
  - Test:
    1. Home view renders exact Mel Robbins slogan `"You're not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins`, plus **"Rescue Me Now"**, **"Personalize in 30s"**, and **"Try Judge Demo"** links/buttons.
    2. Opening with `initialRescueSource="tiktok"` (simulating `/?rescue=tiktok`) skips home/survey and lands directly in `ScrollBreaker` (5-4-3-2-1 countdown), calling zero room broadcast callbacks during Steps 1–3.
    3. Completing Step 4 timer shows `"Keep going (+10 min)"` and `"Done! Log this micro-win"`, and logging a win persists via `appendSoloWin`.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test -- src/components/__tests__/RescueFlow.test.tsx`
  - Expected: FAIL because `RescueFlow` does not exist yet.

- [ ] **Step 3: Implement `ScrollBreaker`, `EmotionTriage`, `MicroStepCard`, `SprintTimer`, `RescueFlow`, and `src/app/page.tsx`**
  - `ScrollBreaker`: Calm animated 5-4-3-2-1 (or 10-second if `profile.scrollBreakerSeconds === 10`) countdown + breath cue + Skip/Continue button once done.
  - `EmotionTriage`: 5 emotion chips (highlighting `profile.defaultEmotion` if set) + compassionate reframe card.
  - `MicroStepCard`: EN/BM/Manglish task textarea + quick student presets + saved When-Then card chips + calls `/api/micro-step` + `"Too big? Shrink more"` (`shrinkLevel=2`) + opt-in `Share sprint with Room <CODE>` pill (shown only when `loadJoinedRoom()` exists).
  - `SprintTimer`: 5:00 timer using `Date.now()` end-timestamp math (accurate even if mobile screen sleeps briefly!), `"Keep going (+10 min)"`, and `"Done! Log this micro-win"` + post-win prompt to `/profile` if not personalized yet.
  - `src/app/page.tsx`: Reads `searchParams.rescue` and renders `RescueFlow` cleanly inside a mobile-first shell with bottom nav (`/`, `/triggers`, `/room`, `/profile`).

- [ ] **Step 4: Run tests & verify build**
  - Run: `npm test`
  - Expected: PASS all tests.

- [ ] **Step 5: Commit**
  - `git add src/components/ src/app/page.tsx && git commit -m "feat: build scroll-to-action rescue flow with 5-second breaker and 5-min sprint"`

---

### Task 4: 3-Tap Adaptive Profile (`/profile`) & When-Then Phone Triggers (`/triggers`)

**Files:**
- Create: `src/components/ProfileSurvey.tsx`, `src/app/profile/page.tsx`
- Create: `src/components/TriggersManager.tsx`, `src/components/PhoneHookGuide.tsx`, `src/app/triggers/page.tsx`
- Test: `src/components/__tests__/ProfileAndTriggers.test.tsx`

**Interfaces:**
- Consumes: `saveProfile`, `loadProfile`, `clearProfile`, `loadRules`, `saveRules`, `POST /api/profile-analyze`
- Produces: `/profile` and `/triggers` Next.js pages; copyable rescue URL helper `buildRescueUrl(origin: string, app: string): string`.

- [ ] **Step 1: Write the failing tests in `src/components/__tests__/ProfileAndTriggers.test.tsx`**
  - Test:
    1. Completing the 3 scenario taps calls `/api/profile-analyze`, displays the returned archetype + insight, saves `AdaptiveProfile`, and optionally saves the AI-suggested `"When-Then"` starter rule.
    2. Adding and deleting a `"When [trigger], I will [action]"` rule updates `loadRules()` in `localStorage`.
    3. `buildRescueUrl("https://why-later.vercel.app", "tiktok")` returns `"https://why-later.vercel.app/?rescue=tiktok"`.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test -- src/components/__tests__/ProfileAndTriggers.test.tsx`
  - Expected: FAIL with missing modules.

- [ ] **Step 3: Implement `/profile` and `/triggers` components and pages**
  - `ProfileSurvey`: 3 clean tap-cards (Main scroll trap, Main emotional blocker, Preferred tone) -> ILMU AI archetype reveal + "What changed in your app" summary + 1-tap Reset button.
  - `TriggersManager` & `PhoneHookGuide`: Form to add `When ... / I will ...` cards + 1-tap "Start this 5-min sprint" link (`/?task=...`) + copyable Rescue URL + concise 3-step illustrated iOS Shortcuts & Android Modes/Routines instructions.

- [ ] **Step 4: Run tests**
  - Run: `npm test`
  - Expected: PASS all tests.

- [ ] **Step 5: Commit**
  - `git add src/components/ProfileSurvey.tsx src/components/TriggersManager.tsx src/components/PhoneHookGuide.tsx src/app/profile/ src/app/triggers/ src/components/__tests__/ProfileAndTriggers.test.tsx && git commit -m "feat: add 3-tap adaptive profile and When-Then phone hook triggers"`

---

### Task 5: Supabase Schema, Friend Body-Double Rooms (`/room`, `/room/[code]`) & Isolated Judge Demo (`/room/DEMO26`)

**Files:**
- Create: `supabase/schema.sql`
- Create: `src/lib/supabase.ts`, `src/lib/rooms.ts`, `src/lib/demo-sandbox.ts`
- Create: `src/components/DemoRoomView.tsx`, `src/components/FriendRoomView.tsx`
- Create: `src/app/room/page.tsx`, `src/app/room/[code]/page.tsx`
- Modify: `src/components/RescueFlow.tsx` (wire room broadcast option cleanly when shared)
- Test: `src/lib/__tests__/rooms-demo.test.ts`

**Interfaces:**
- Produces:
  - `supabase/schema.sql` (`rooms`, `sprints`, `wins`, `nudges` tables + RLS read/insert policies + `supabase_realtime` publication)
  - `isSupabaseConfigured()`, `normalizeRoomCode(code: string)`, `computeRemainingSeconds(startedAt: string, durationSec: number, nowMs?: number): number` in `src/lib/rooms.ts`
  - `createInitialDemoState()`, `DemoRoomState` in `src/lib/demo-sandbox.ts`

- [ ] **Step 1: Write the failing tests in `src/lib/__tests__/rooms-demo.test.ts`**
  - Test:
    1. `normalizeRoomCode(" jom-402 ")` returns `"JOM402"` and rejects invalid lengths.
    2. `computeRemainingSeconds` computes accurate positive countdown or `0` when expired.
    3. `createInitialDemoState()` returns clearly badged `"Sample Demo"` participants/wins with zero Supabase client calls, and `DemoRoomView` renders `"Demo Sandbox (Simulated Data)"` + `"Reset Demo"` without calling `fetch` or Supabase.
    4. When Supabase env vars are missing, `isSupabaseConfigured()` returns `false` without throwing.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npm test -- src/lib/__tests__/rooms-demo.test.ts`
  - Expected: FAIL with missing modules.

- [ ] **Step 3: Implement `supabase/schema.sql`, `src/lib/supabase.ts`, `src/lib/rooms.ts`, `src/lib/demo-sandbox.ts`, and Room UIs**
  - `DEMO26` route (`/room/DEMO26`): always renders `DemoRoomView` (client-isolated sandbox, "Sample Demo" badges, "1-Tap Launch Demo Rescue Flow", "Reset Demo").
  - Any other `/room/[code]`: renders `FriendRoomView` using Supabase Postgres + Realtime subscription on `sprints`, `wins`, and `nudges`. Shows graceful setup banner if `isSupabaseConfigured()` is false.
  - `"Sprint Together"` button launches a fresh independent 5:00 timer for the user while listing each active friend's live remaining time; preset supportive nudges broadcast as in-room toast banners + 15-min recent banner.
  - Wire `RescueFlow` Step 4 so if user joined a room and kept sharing ON, starting/completing/extending a sprint syncs to `sprints` & `wins`.

- [ ] **Step 4: Run full test suite & typecheck**
  - Run: `npm test && npx tsc --noEmit`
  - Expected: PASS all unit/component tests, 0 TypeScript errors.

- [ ] **Step 5: Commit**
  - `git add supabase/ src/lib/ src/components/ src/app/room/ && git commit -m "feat: add Supabase Friend Body-Double rooms and isolated Judge Demo sandbox"`

---

### Task 6: Polish, Production Build Verification & Deployment Prep

**Files:**
- Create: `README.md`, `public/icon-192.png`, `public/icon-512.png` (or clean SVG PWA icons referenced by `manifest.json`)
- Modify: `src/components/BottomNav.tsx` (if shared nav extracted), `src/app/globals.css`

- [ ] **Step 1: Add bottom navigation consistency, PWA icons, and clear `README.md` (with setup, science citations, and real-user testing instructions)**
- [ ] **Step 2: Run full verification suite**
  - Run: `npm run lint && npm test && npm run build`
  - Expected: Exit code 0 across lint, all Vitest suites, and production `next build` (with and without Supabase env vars set).
- [ ] **Step 3: Commit & verify clean git history**
  - `git status` clean, `git log --oneline` shows Build Week commits.
- [ ] **Step 4: Deploy to Vercel via Vercel MCP & smoke-test live URL**
  - Configure `ILMU_API_BASE_URL=https://api.ilmu.ai/v1`, `ILMU_API_KEY`, `ILMU_MODEL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel project env vars; deploy and verify `/`, `/?rescue=tiktok`, `/profile`, `/triggers`, and `/room/DEMO26` live!
