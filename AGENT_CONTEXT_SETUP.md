# Agent Context Setup — Why Later?

> **How to use this file (works with any AI coding agent):**
> Paste this file into your first prompt, attach it (`@AGENT_CONTEXT_SETUP.md`), or tell your agent: *"Read `AGENT_CONTEXT_SETUP.md` first before making any edits."* It gives a zero-context agent everything it needs to work safely on UX/UI improvements without breaking existing features, tests, or hackathon rules.

---

## 1. Project Snapshot

- **App Name:** Why Later?
- **Live URL:** https://why-later.vercel.app (auto-deploys from `main` on Vercel)
- **Repository:** https://github.com/ejafee/why-later
- **Hackathon:** ILMUcode: Jom Bina Hackathon
  - **Submission deadline:** 8 Dec 2026, 12:00pm MYT (aim to freeze by 7 Dec, 11:00pm MYT)
  - **Judging rubric:** 40% Working Product, 30% Real-World Usefulness (real friend outside the team actually used it), 20% Creativity, 10% Demo Video ($\le 2$ min)
- **What is already done:** Full MVP is built, deployed live, and passing **66/66 Vitest tests**, ESLint (`0` errors), TypeScript (`0` errors), and `next build`.
- **Current priority for this handoff:** **UX and UI polish** — navigation clarity, flow ergonomics, visual hierarchy, mobile feel (`375px`–`430px` phone screens), micro-interactions, and making every screen intuitive for first-time university students and hackathon judges.

For full background, you can also read:
- `README.md` (overview, routes, setup)
- `docs/superpowers/specs/2026-12-05-anti-procrastination-design.md` (original design spec)
- `docs/superpowers/plans/2026-12-05-why-later-app.md` (original build plan)

---

## 2. Core Product Concept & Behavioral Science

Why Later? is a mobile-first anti-doomscroll PWA for university friends who know what they need to do, end up scrolling TikTok/Reels/Shorts instead, and then cram right before deadlines.

Every screen maps to procrastination science:
1. **Scroll Breaker (Step 1):** 5-4-3-2-1 countdown (or 10s calm breath if adapted by `/profile`) to interrupt scrolling autopilot (Mel Robbins' 5-Second Rule).
2. **Emotion Triage (Step 2):** Name the uncomfortable feeling behind avoidance (`overwhelmed`, `blank`, `bored`, `anxious`, `exhausted`) and get a zero-guilt reframe (Sirois & Pychyl 2013; Neff 2003; Wohl et al. 2010).
3. **Micro-Step (Step 3):** Vent the avoided task in English, Bahasa Malaysia, or Manglish; ILMU AI shrinks it into one tiny 5-minute action (with `"Too big? Shrink more"` for a 2-minute version) (Steel 2007).
4. **Sprint Timer (Step 4):** Timestamp-driven 5:00 countdown (accurate even if the phone sleeps) with `"Keep going (+10 min)"` and concrete micro-win logging (Harkin et al. 2016).
5. **When-Then Triggers & Phone Hooks (`/triggers`):** Personal `"When X, I will Y"` cards (Gollwitzer & Sheeran 2006) + 3-step iOS Shortcuts / Android Modes & Routines setup so opening TikTok/IG auto-opens `/?rescue=tiktok`.
6. **Optional 3-Tap Adaptive Profile (`/profile`):** 3 taps (trap, blocker, tone: `calm` / `direct` / `manglish`) reviewed by ILMU AI to customize Scroll Breaker duration, highlighted emotion, tone, and micro-step style.
7. **Friend Body-Double Rooms (`/room`, `/room/[code]`):** Nickname-only 6-character rooms powered by Supabase Realtime (live friend countdowns, independent 5:00 Sprint Together, gentle preset nudges, concrete wins feed) (Schouwenburg 2004).
8. **Isolated Judge Demo Sandbox (`/room/DEMO26`):** Pure client-side simulated room so judges can test social features and launch the rescue flow with zero signup or database writes.

---

## 3. Non-Negotiable Constraints (Do NOT Break These)

1. **Keep the exact hero slogan on `/`:**
   `"You're not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins`
   (Existing tests assert on this text.)
2. **Never gate entry behind a login or mandatory survey:**
   - `/` must allow 1-tap **"Rescue Me Now"** immediately.
   - `/?rescue=tiktok` (or any `?rescue=<app>`) must skip Home and land directly on `ScrollBreaker`.
   - `/room/DEMO26` must work with zero login and zero Supabase setup.
3. **Zero-guilt tone & calm visual identity:**
   - Never add angry red "OVERDUE" badges, broken-streak shame counters, or harsh warning copy.
   - Keep accessibility intact (do not re-add `maximumScale: 1` to viewport; keep touch targets `min-h-12` / $\ge 48\text{px}$).
4. **Privacy & hackathon compliance (Terms §15.2 & §16.2):**
   - Collect zero sensitive PII (nicknames and room codes only; no email/password).
   - Steps 1–3 (`ScrollBreaker`, `EmotionTriage`, `MicroStepCard`) must **never** call Supabase or broadcast to a room — only Step 4 with the share toggle ON can broadcast.
   - `/room/DEMO26` (`DemoRoomView`) must stay 100% client-isolated: **zero Supabase calls**, `persistSoloWin={false}`, visible **"Demo Sandbox (Simulated Data)"** banner, `(Sample Demo)` labels, and working **"Reset Demo"** button.
5. **Graceful degradation without env vars:**
   - Never crash when `ILMU_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, or `NEXT_PUBLIC_SUPABASE_ANON_KEY` are missing.
   - Both `/api/micro-step` and `/api/profile-analyze` must keep their 5s timeout (`AbortSignal.timeout(5000)`) and deterministic EN/BM/Manglish fallbacks.
6. **Test compatibility:**
   - Load `next/font/google` (`Plus_Jakarta_Sans`, `Fraunces`) **only** in `src/app/layout.tsx` (never in client components, or Vitest jsdom tests fail).
   - Never commit `.env*` files or API keys.

---

## 4. Visual Design System ("Warm Paper Editorial Calm")

Keep edits cohesive with the existing tokens in `src/app/globals.css`:

| Token / Role | Value | Usage |
|--------------|-------|-------|
| Canvas background | `#f6f3ec` (`--whylater-bg`) | App background |
| Card surface | `#fffefb` (`--whylater-surface`) | Elevated cards, inputs (`border-[#1f2c27]/10`) |
| Primary ink | `#1f2c27` (`--whylater-ink`) | Headings, body text |
| Muted ink | `#576660` (`--whylater-ink-soft`) | Subtitles, hints, metadata |
| Primary CTA | `#2f5d50` (`--whylater-accent`), hover `#24493f`, text `#fffefb` | Main action buttons, active icons/rings |
| Warm sand surface | `#ece7dc` (`--whylater-sand`) | Secondary pills, chips, soft callouts |
| Fonts | `Plus Jakarta Sans` (`--font-sans`) + `Fraunces` (`--font-display`) | Clean UI sans + warm editorial serif titles/timers |
| Layout shell | `.app-shell` (`max-w-md` centered, mobile-first) | Phone-sized flow that also centers cleanly on desktop |

---

## 5. Codebase Map

```text
why-later/
├── public/
│   ├── manifest.json            # PWA manifest ("Why Later?")
│   ├── icon.svg, icon-192.png, icon-512.png
├── supabase/
│   └── schema.sql               # Idempotent Postgres + RLS + Realtime schema
├── src/
│   ├── app/
│   │   ├── layout.tsx           # Root layout, Google Fonts, PWA metadata
│   │   ├── globals.css          # Tailwind v4 + warm-paper CSS variables + .app-shell
│   │   ├── page.tsx             # `/` (reads ?rescue= and ?task= -> <RescueFlow />)
│   │   ├── profile/page.tsx     # `/profile` -> <ProfileSurvey /> + <BottomNav />
│   │   ├── triggers/page.tsx    # `/triggers` -> <TriggersManager /> + <PhoneHookGuide /> + <BottomNav />
│   │   ├── room/page.tsx        # `/room` -> <RoomHub /> + <BottomNav />
│   │   ├── room/[code]/page.tsx # `/room/DEMO26` -> <DemoRoomView />; others -> <FriendRoomView />
│   │   └── api/
│   │       ├── micro-step/route.ts       # POST { task, emotion, shrinkLevel, profile }
│   │       └── profile-analyze/route.ts  # POST { trap, blocker, tone }
│   ├── components/
│   │   ├── BottomNav.tsx        # Fixed 4-tab mobile nav (Rescue, Triggers, Room, Profile)
│   │   ├── RescueFlow.tsx       # Orchestrates home -> breaker -> emotion -> microstep -> sprint
│   │   ├── ScrollBreaker.tsx    # Step 1: 5s/10s SVG radial countdown ring + breath cue
│   │   ├── EmotionTriage.tsx    # Step 2: 5 emotion cards + tone-aware zero-guilt reframe
│   │   ├── MicroStepCard.tsx    # Step 3: task input, presets, When-Then chips, shrink more, share pill
│   │   ├── SprintTimer.tsx      # Step 4: timestamp MM:SS ring, pause, +10m extend, win logger
│   │   ├── ProfileSurvey.tsx    # 3-tap check-in + tuned profile card + starter rule add
│   │   ├── TriggersManager.tsx  # When-Then cards CRUD + direct launch to /?task=
│   │   ├── PhoneHookGuide.tsx   # Rescue URL builder + Copy + iOS/Android 3-step guides
│   │   ├── RoomHub.tsx          # Nickname, join by code, create room, resume, Demo link
│   │   ├── FriendRoomView.tsx   # Real Supabase Realtime room UI
│   │   ├── DemoRoomView.tsx     # Isolated client-side Judge Demo sandbox (/room/DEMO26)
│   │   └── __tests__/
│   │       ├── RescueFlow.test.tsx
│   │       └── ProfileAndTriggers.test.tsx
│   └── lib/
│       ├── types.ts             # Shared TypeScript types
│       ├── emotions.ts          # 5 emotions + calm/direct/manglish reframes
│       ├── storage.ts           # SSR-safe localStorage helpers (whylater:* keys)
│       ├── ilmu-ai.ts           # Server-only ILMU AI client + deterministic fallbacks
│       ├── triggers.ts          # buildRescueUrl(), HOOK_APPS, formatActionAfterIWill()
│       ├── supabase.ts          # Null-safe Supabase client & isSupabaseConfigured()
│       ├── rooms.ts             # Room code normalization, countdown math, Supabase ops
│       ├── demo-sandbox.ts      # Pure client-side DEMO26 initial state (no Supabase imports)
│       └── __tests__/
│           ├── emotions-storage.test.ts
│           ├── ilmu-ai.test.ts
│           └── rooms-demo.test.tsx
```

---

## 6. High-Value UX & UI Polish Opportunities

When working on user-friendliness and UI next, focus on changes that make the app feel effortless on a phone (`375px`–`430px`) and impressive in a 2-minute judge demo:

- **Navigation & orientation:** Add a subtle step progress indicator during Rescue Steps 1–4 (`Step 1 of 4`, `2 of 4`, etc.), clarify Back/Exit navigation so users never feel lost, and refine home screen hierarchy so the primary action stands out cleanly without visual clutter.
- **Mobile polish & ergonomics:** Check vertical spacing, above-the-fold layout on mobile screens, button states, smooth transitions between steps, and clear loading/empty/copied feedback states.
- **First-time clarity:** Make `/triggers` (Phone Hook setup), `/profile` (what actually changes once personalized), and `/room` (body-doubling concept) immediately obvious in 3 seconds of scanning.
- **Test on real mobile viewports:** Run `npm run dev` and inspect at `375x812` and `390x844` (plus desktop) across `/`, `/?rescue=tiktok`, `/profile`, `/triggers`, `/room`, and `/room/DEMO26`.

---

## 7. Local Workflow & Mandatory Checks

```bash
git pull origin main
npm install
cp .env.example .env      # optional: works without keys via fallbacks
npm run dev               # http://localhost:3000
```

**Before committing or pushing ANY change, run all 4 gates and confirm exit code 0:**

```bash
npm run lint              # ESLint (0 errors, 0 warnings)
npm test                  # Vitest (all 66+ tests passing)
npx tsc --noEmit          # TypeScript strict check
npm run build             # Next.js 15 production build
```

- If you intentionally change button labels or visible text that existing component tests query (`RescueFlow.test.tsx`, `ProfileAndTriggers.test.tsx`, `rooms-demo.test.tsx`), update the matching test assertions and verify the behavior still holds.
- Never commit `.env`, `.env.local`, or API keys.
- Pushing to `main` automatically deploys to **https://why-later.vercel.app**.

---

## 8. Copy-Paste Starter Prompt for Teammates

Copy this into any AI coding agent (Claude Code, Cursor, Codex, OpenCode, Windsurf, Antigravity, etc.):

```text
Read `AGENT_CONTEXT_SETUP.md` in the repo root first so you have full project context, design tokens, non-negotiable hackathon rules, and the file map.

We are focusing on UX and UI improvements (navigation, user-friendliness, layout hierarchy, and mobile polish on 375px–430px viewports) for "Why Later?".

Before editing:
1. Summarize your understanding of the non-negotiable constraints in 3 bullets.
2. Inspect the relevant components in `src/components/` and `src/app/`.
3. Propose concrete UX/UI improvements for: <DESCRIBE THE SCREEN OR UX ISSUE YOU WANT TO IMPROVE>.

After any code edits, always run `npm run lint`, `npm test`, `npx tsc --noEmit`, and `npm run build` and verify all pass.
```
