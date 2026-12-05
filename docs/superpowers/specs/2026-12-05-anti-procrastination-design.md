# Why Later? — Anti-Doomscroll & Anti-Procrastination App Design Spec

**Date:** 2026-12-05  
**Target Hackathon:** ILMUcode: Jom Bina Hackathon (`https://hackathon.ilmu.ai/competitions/2`)  
**Submission Deadline:** 8 Dec 2026, 12:00pm MYT (internal feature-freeze target: 7 Dec 2026, 11:00pm MYT)  
**App Name:** **Why Later?**  
**GitHub Repository:** `https://github.com/ejafee/why-later` (cloned at `C:\Users\ashir\Documents\hackathon\ILMUcode hackathon\why-later`)  
**Hero Slogan:** *"You're not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins*

---

## 1. Intent & Why
University students and young builders regularly delay real tasks until right before deadlines—not out of laziness, but because tasks trigger stress, overwhelm, boredom, or ambiguity. In that moment of discomfort, they reach for their phones and fall into **doomscrolling** (TikTok, Instagram Reels, X, YouTube Shorts) for instant mood repair. Once trapped in the scroll, guilt and time blindness feed back into more avoidance.

This project breaks that cycle at the exact moment of phone doomscrolling, built specifically for the **ILMUcode: Jom Bina Hackathon**, where:
- **40%** of the score is a **working live product** (live URL + GitHub repo with Build Week commits).
- **30%** is **real-world usefulness** (proof that **Real Users outside the team**—here, the user's university friends—actually used it).
- **20%** is **creativity** (emotion-regulation + scroll-interception design rather than a generic to-do/Pomodoro clone).
- **10%** is **demo & presentation** ($\le 2$-minute demo video + finals pitch).

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Break the phone scroll autopilot in <20 seconds:** Instant **5-4-3-2-1 Scroll Breaker** + calming breath to re-engage rational decision-making (Mel Robbins' 5-Second Rule / prefrontal cortex reset).
2. **Treat the emotion, not just the calendar (Sirois & Pychyl, 2013; Neff, 2003):** Zero-guilt emotion check-in (*Too big / Don't know where to start / Boring / Scared to mess up / Drained*) with a calm, self-compassionate reframe instead of shaming red overdue alerts.
3. **Shrink the avoided task into a painless 5-minute starter step (Steel, 2007):** User types or vents what they're avoiding (supporting **English, Bahasa Malaysia, and Manglish**); ILMU AI generates **one concrete 5-minute micro-action** tailored to their emotional blocker and launches a **5-minute sprint timer** (with a one-tap *"Keep going (+10m)"* extension once momentum kicks in).
4. **Pre-commit phone triggers via Implementation Intentions (Gollwitzer & Sheeran, 2006):** Users create `"When [I open TikTok / it's 9pm], I will [5-min action]"` trigger cards and can follow a **3-step iOS Shortcut / Android Routine guide** so tapping TikTok or Instagram automatically bounces them to `/?rescue=tiktok` first.
5. **Frictionless Friend Body-Double Rooms (Schouwenburg, 2004; Harkin et al., 2016):** Friends join a shared sprint room via a 6-character code/link (nickname only—no heavy account wall) to see live friends resisting doomscrolling, start their own 5-minute sprint alongside friends, send gentle in-room nudges, and log concrete micro-wins (e.g., *"Wrote 120 words of FYP intro"*).
6. **Optional 30-Second Adaptive Profile (Zero-Gate):** A fast 3-tap check-in (never blocking `/?rescue=<app>` or Judge Demo) reviewed by ILMU AI to classify the user's procrastination archetype and customize the app's tone, Scroll Breaker pacing, micro-step strategy, and default `"When-Then"` trigger card.
7. **Zero-friction Judge Testability:** A **1-tap Judge Demo mode** on the landing page opens an isolated demo sandbox with simulated sample activity (clearly labeled so it never fakes real-user evidence under §15.2) and lets judges test the full Rescue Flow in <30 seconds without creating an account.

### Non-Goals (Cut for the 48-Hour Deadline)
- Native iOS (Swift) or Android (Kotlin) app store builds, Screen Time APIs, or Accessibility-service OS lockouts.
- Full user authentication (passwords, email verification, OAuth), friend requests, or private 1-on-1 DMs.
- Web Push / VAPID notifications (brittle on iOS Safari; in-room live banners are used instead).
- Multi-week calendar sync, Kanban boards, or streak punishment systems.

### Anti-Goals (Failure Modes to Avoid)
- Feeling like a generic ChatGPT wrapper or standard Pomodoro timer.
- Shame-based UX (broken streak counters, harsh red warnings) that triggers more avoidance.
- Blocking judges or friends behind a signup screen.
- App crashes or hanging UI if the external LLM API is slow or unreachable.
- Mixing simulated Judge Demo data with real-user proof/rooms (Terms §15.2 compliance).

---

## 3. Constraints & Execution Workflow
- **Hackathon Rules (`ILMUcode: Jom_Bina_Terms of Competition.pdf`):**
  - Build must be made using **ILMUcode / ILMU coding model** (Terms §8.2).
  - **Execution Workflow (Confirmed by CEO):** Lead Senior Dev dispatches all coding tasks to **OpenCode CLI** using **`9router/ilmu/ilmu-glm-5.3`** (with mandatory Lead-Dev diff inspection, fresh verification checks, and CEO approval after every OpenCode run).
  - Must be deployed at a **live URL** (Vercel, via connected Vercel MCP) that remains operational through **14 Dec 2026** (and Finals Day in Jan 2027 if shortlisted).
  - Code must live in a **GitHub repository** with commit history created during Build Week (**1–8 Dec 2026**).
  - **Real User Privacy (§16.2 & §17.6):** Collect zero sensitive PII (no IC, health, financial, or email/phone data—display nicknames + room codes only). Never commit API keys or secrets to GitHub.

---

## 4. Approaches Considered & Selected Approach

1. **Approach 1: Next.js Mobile-First PWA + Supabase (Auth-lite & Realtime) on Vercel *(Selected)***
   - *How it works:* Next.js App Router mobile-first web app (`max-w-md` phone-native feel) deployed on Vercel, using Supabase Postgres + Realtime for persistent friend rooms, live sprint presence, and concrete win logs, plus a Next.js server route calling public ILMU API (`https://api.ilmu.ai/v1`) with deterministic fallback for emotion-aware micro-steps.
   - *Trade-offs:* ~15 minutes of free-tier Supabase setup (one SQL script + 2 env vars; no Supabase MCP required), in exchange for persistent multi-device friend rooms, zero cold-start data loss during judging week, and native-feeling phone Shortcut redirects.
2. **Approach 2: Vite React SPA + Minimal Serverless API + LocalStorage *(Rejected)***
   - *Trade-offs:* Faster initial frontend, but personal data is trapped on one device and ephemeral serverless rooms risk losing state or breaking during judging.
3. **Approach 3: Approach 1 + Telegram Bot Companion *(Rejected for MVP)***
   - *Trade-offs:* Strong viral loop in student group chats, but Telegram webhook/Mini-App debugging adds 4–8 hours of risk to the 40% Working Product score.

---

## 5. System & UX Design (What Gets Built)

### 5.1 Core User Flows

#### Flow A: The Scroll-to-Action Rescue (`/` and `/?rescue=<app>`)
1. **Trigger / Entry:** Home screen displays the zero-guilt slogan (*"You're not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins*) alongside **"Rescue Me Now"**, **"Personalize in 30s (3 Taps)"**, and **"Try Judge Demo"**. Tapping **"Rescue Me Now"** or landing directly on `/?rescue=tiktok` (or `instagram`, `shorts`, etc.) via iOS Shortcut / Android Routine bypasses any survey and enters Step 1 immediately.
2. **Step 1 — Scroll Breaker (~15s):**
   - Full-screen calm overlay. Visual **5 $\rightarrow$ 4 $\rightarrow$ 3 $\rightarrow$ 2 $\rightarrow$ 1** pulse + breath pause (default 5s countdown, or 10s calm breath if adapted by the user's profile) with *"Autopilot interrupted. No guilt—let's get your brain back online."*
   - **Privacy Call (Lead Dev):** Steps 1–3 stay **100% private/solo**—landing on `/?rescue=tiktok` never auto-notifies friends.
3. **Step 2 — Emotion Triage (5s):**
   - Single-tap selection (pre-highlighting the user's profile default if personalized): *"Why does starting feel hard right now?"*
     - `Overwhelmed (too big)`
     - `Blank brain (don't know where to start)`
     - `Bored / zero dopamine`
     - `Anxious (scared it won't be good enough)`
     - `Exhausted / low battery`
   - Displays a 1-sentence science-backed compassionate reframe tailored to that emotion and their preferred tone.
4. **Step 3 — Task Input & AI 5-Min Micro-Step (5s):**
   - User types/pastes the avoided task (or taps a quick preset / saved When-Then card), supporting EN / BM / Manglish (e.g., *"kena siapkan slides presentation esok, malas gila"*).
   - Server calls `/api/micro-step` (`https://api.ilmu.ai/v1`) with the task, chosen emotion, and any saved `AdaptiveProfile` (`archetype`, `tone`, `microStepStyle`) and returns:
     - **One tiny 5-minute starter action** shaped to their blocker & profile (e.g., *"write 3 ugly bullet points"* for perfectionists).
     - **1-line why this matches their feeling**.
     - **"Too big? Shrink more"** 1-tap button that cuts the step even smaller.
   - **Room Broadcast Call (Lead Dev):** If the user previously joined a Friend Room (stored in `localStorage`), Step 3 shows a simple toggle pill (`Share sprint with Room JOM402` vs `Solo only`) before they tap **Start 5-Min Sprint**.
5. **Step 4 — 5-Minute Starter Sprint & Momentum Capture:**
   - Clean 5:00 countdown timer.
   - Solo sprints/wins save locally in `localStorage` (zero orphan DB rows). If shared with a Friend Room, the active sprint writes to Supabase `sprints` and broadcasts live to the room.
   - At 0:00: gentle non-shaming completion screen with two clear choices:
     - **"Keep going (+10 min)"** (updates sprint status to `extended` / adds 10m), or
     - **"Done! Log this micro-win"** (records concrete output, e.g., *"Saved ~15 mins from TikTok • Drafted 3 slide titles"*), and if they haven't personalized yet, offers a gentle 1-tap **"Personalize my mode in 30s"** prompt.

#### Flow E: Optional 3-Tap Adaptive Profile (`/profile` or Home Entry)
- **3 fast scenario taps (no long text forms):**
  1. *Where do you lose time most?* (`TikTok / Reels / Shorts` | `YouTube / X rabbit holes` | `Jumping between apps every 2 mins`)
  2. *What usually stops you from starting?* (`Task feels too huge` | `Scared it won't be good enough` | `Just bored / zero mood` | `Don't know step 1`)
  3. *What tone actually moves you?* (`Calm & gentle` | `Direct & firm` | `Chill Manglish / BM`)
- **AI Analysis (`/api/profile-analyze`):** Sends the 3 answers to ILMU AI (`https://api.ilmu.ai/v1` with deterministic fallback) and returns a JSON `AdaptiveProfile` stored in `localStorage`:
  - `archetype` (e.g., *The Autopilot Scroller*, *The Overwhelmed Perfectionist*, *The Dopamine Drifter*) + 2-sentence habit-loop insight
  - `scrollBreakerSeconds` (`5` or `10`)
  - `defaultEmotion` (mapped emotion chip)
  - `tone` (`calm` | `direct` | `manglish`)
  - `microStepStyle` (prompt hint, e.g., `ugly-first-draft`, `novelty-challenge`, `tiny-checklist`)
  - `starterIntention` (pre-filled `"When-Then"` card automatically added to `/triggers` if user accepts)
- **Visible Specialization:** Home screen and Rescue Flow show a subtle badge (e.g., *"Tuned for: Overwhelmed Perfectionist • Chill Manglish"*) with a 1-tap reset/edit option.

#### Flow B: "When-Then" Trigger Cards & Phone Shortcut Hook (`/triggers`)
- Users save personal Implementation Intention cards (`When [I tap TikTok / it's after dinner], I will [do 5 mins of X]`) in `localStorage` and can launch directly from a card into Step 4.
- Built-in **1-Minute Phone Hook Guide**:
  - **iPhone (iOS Shortcuts):** 3-step illustrated guide (*Automation $\rightarrow$ App $\rightarrow$ TikTok/Instagram is Opened $\rightarrow$ Open URL `https://<live-url>/?rescue=tiktok`*) + 1-tap **"Copy Rescue URL"**.
  - **Android (Modes & Routines / App Timer):** Equivalent 3-step setup + PWA "Add to Home Screen" prompt.

#### Flow C: Friend Anti-Scroll Body-Double Room (`/room/[code]`)
- **Create or Join in 2 taps:** Enter a display nickname (stored in `localStorage`) and create a 6-character room (e.g. `JOM402`) or enter a friend's room code / invite link.
- **Room View shows:**
  - **Live Sprinters (Supabase Realtime + `sprints`):** Friends currently in a 5-min sprint with each friend's live remaining countdown computed from `started_at + duration_sec`.
  - **Independent "Sprint Together" Call (Lead Dev):** Tapping *"Sprint Together"* launches your own fresh **5:00 timer** (via Flow A or quick-start) alongside your friends rather than forcing you onto someone else's half-finished clock.
  - **In-Room Gentle Nudges Call (Lead Dev):** Preset supportive nudges (e.g., *"Put the phone down for 5 mins, jom start!"* / *"5 mins only, I'm starting with you"*) delivered via Supabase Realtime as live in-room toast banners (plus recent nudges from the last 15 minutes shown on room open). No Web Push.
  - **Concrete Wins Feed:** Chronological feed of tangible micro-wins completed by friends in that room.

#### Flow D: Isolated Judge Demo Sandbox (`/room/DEMO26` & Landing 1-Tap Demo)
- **Judge Demo Call (Lead Dev):** Clicking **"Try Judge Demo"** on `/` opens `/room/DEMO26` running in an **isolated client-side sandbox** (never touching real Supabase tables).
- Pre-populated with clearly badged **`Sample Demo`** friends and wins, a visible **"Demo Sandbox (Simulated Data)"** banner, a **"1-Tap Launch Demo Rescue Flow"** button, and a **"Reset Demo"** button—so multiple judges never collide and real-user evidence remains 100% authentic under Terms §15.2.

---

## 6. Technical Architecture

### 6.1 Stack
- **Framework:** Next.js (App Router, TypeScript) + Tailwind CSS (mobile-first PWA with `manifest.json`).
- **Database & Realtime:** Supabase (Postgres + Realtime Presence & Postgres Changes). Setup via a single `supabase/schema.sql` file + `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Hosting:** Vercel (deployed and env-configured via connected Vercel MCP).
- **AI Provider (`/api/micro-step` and `/api/profile-analyze`):**
  - Primary: Public ILMU API (`ILMU_API_BASE_URL=https://api.ilmu.ai/v1`, `ILMU_API_KEY`, `ILMU_MODEL=ilmu-mini-v3.3` or `ilmu-v3.1`) called server-side with strict JSON-extraction parsing and a **5-second timeout**.
  - Fallback: Deterministic emotion-mapped EN/BM/Manglish micro-step and archetype profile engine on the server so the app **never crashes or hangs** if the API is slow or rate-limited.

### 6.2 Database Schema (Supabase Postgres — Privacy-Safe)
1. `rooms`: `id (uuid PK)`, `code (text unique, 6 chars)`, `name (text)`, `created_at (timestamptz)`
2. `sprints`: `id (uuid PK)`, `room_code (text FK -> rooms.code)`, `nickname (text)`, `emotion (text)`, `task_label (text)`, `micro_step (text)`, `duration_sec (int)`, `status ('active' | 'completed' | 'extended')`, `started_at (timestamptz)`, `completed_at (timestamptz)`
3. `wins`: `id (uuid PK)`, `room_code (text FK -> rooms.code)`, `nickname (text)`, `concrete_note (text)`, `minutes_saved (int)`, `created_at (timestamptz)`
4. `nudges`: `id (uuid PK)`, `room_code (text FK -> rooms.code)`, `from_nickname (text)`, `to_nickname (text nullable)`, `message (text)`, `created_at (timestamptz)`

*Security:* Zero sensitive PII stored. Supabase RLS policies allow room-code-scoped read/insert. `/api/micro-step` enforces input length limits (max 300 chars) and keeps `ILMU_API_KEY` strictly server-side.

### 6.3 What's Left to the Builder
- Visual design & Tailwind palette (calm, low-anxiety tones rather than alarm reds), tactile 5-4-3-2-1 countdown animation, and PWA icon assets.
- Prompt engineering for crisp EN/BM/Manglish micro-step outputs and automated tests for `/api/micro-step` fallback, timer transitions, and demo-sandbox isolation.
