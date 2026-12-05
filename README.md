# Why Later?

> **"You're not a procrastinator, you have a HABIT of procrastinating" — Mel Robbins**

A calm, mobile-first anti-doomscroll PWA that interrupts the scroll, names the feeling behind the avoidance, shrinks the avoided task to a 5-minute micro-step, and lets friends sprint side by side — with zero login, zero survey gates, and zero sensitive PII.

Built for **ILMUcode: Jom Bina Hackathon** using **`ilmu-glm-5.3`** via OpenCode CLI. At runtime, AI micro-steps and adaptive profile insights are generated with **ILMU AI** (defaulting to `ilmu-mini-v3.3` via [api.ilmu.ai/v1](https://api.ilmu.ai/v1)), with deterministic EN/BM/Manglish fallbacks.

---

## What it does

**Why Later?** meets you exactly where procrastination starts: mid-scroll, feeling awful about a task. One tap runs a 4-step rescue flow grounded in behavioral science:

1. **Scroll Breaker** — a calm 5-second (or 10-second) 5-4-3-2-1 countdown that interrupts autopilot.
2. **Emotion Triage** — name what's really going on (overwhelmed / blank / bored / anxious / exhausted) and get a zero-guilt reframe.
3. **Micro-Step** — ILMU AI shrinks the avoided task into a silly-small 5-minute (or 2-minute) step, in English, Bahasa Malaysia, or Manglish.
4. **Sprint Timer** — a 5:00 timer driven by end-timestamp math (accurate even if your phone screen sleeps), with a "+10 min" continuation option and concrete micro-win logging.

Friends can create **Body-Double Rooms** — share a 6-character code, see each other's live sprint countdowns, send gentle preset nudges, and celebrate concrete wins together in real time.

### Quick 30-second judge walkthrough

| # | Try this | What happens |
|---|----------|--------------|
| 1 | Open **`/`** | The ungated home screen. Tap **Rescue Me Now** — no signup, no survey. |
| 2 | Open **`/?rescue=tiktok`** | Auto-enters the 5-4-3-2-1 Scroll Breaker directly — this is the URL your phone hook opens (see below). |
| 3 | Open **`/profile`** | The 3-tap adaptive check-in: pick your scroll trap, your emotional blocker, and your tone. ILMU AI reveals your archetype and tunes the app (breaker length, default emotion, tone, micro-step style). |
| 4 | Open **`/triggers`** | The iOS/Android **Phone Hook guide**: copy your personal `/?rescue=<app>` URL and follow the 3-step Shortcuts / Modes & Routines setup so Why Later? auto-opens the moment you tap TikTok or Instagram. |
| 5 | Open **`/room/DEMO26`** | The **Judge Demo Sandbox** — a fully simulated room ("Demo Sandbox (Simulated Data)" badge) with zero signup. **1-Tap Launch Demo Rescue Flow** runs the full 5-4-3-2-1 walk-through inside the sandbox; everything is client-side state and never touches Supabase, your `localStorage`, or real users' data. |

---

## Behavioral Science → Feature Mapping

Every feature maps to published procrastination research:

| Finding | Source | Why Later? feature |
|---------|--------|--------------------|
| The **5-second rule** interrupts habitual hesitation; a tiny 5-minute start beats waiting for motivation | Mel Robbins, *The 5 Second Rule* | 5-4-3-2-1 Scroll Breaker + the 5-minute default micro-step sprint |
| Procrastination is **emotion regulation**, not laziness — we avoid tasks to avoid feelings | Sirois & Pychyl (2013) | Emotion Triage step: name the feeling, get a compassionate reframe, then shrink the task |
| **Self-forgiveness** for past procrastination reduces future procrastination; self-compassion lowers avoidance | Wohl, Pychyl & Bennett (2010); Neff (2003) | Zero-guilt tone throughout — "ugly first draft counts as a full win", no streaks, no shame |
| Procrastination is driven by **task aversiveness**; motivation rises as deadlines near and tasks feel smaller | Steel (2007), *The Nature of Procrastination* (Temporal Motivation Theory) | Micro-step shrinking (5-min → 2-min "Too big? Shrink more") makes the task ridiculously small so starting is easy |
| **Implementation intentions** ("When X, I will Y") dramatically raise follow-through | Gollwitzer & Sheeran (2006) | When-Then trigger cards on `/triggers` + the phone auto-intercept hook |
| **Social support** and **progress monitoring** strengthen goal pursuit | Schouwenburg (2004); Harkin et al. (2016) meta-analysis | Friend Body-Double Rooms: live shared sprint timers, gentle nudges, and a Concrete Wins feed |

---

## Key Features & Routes

| Route | What it is |
|-------|------------|
| `/` | The ungated solo Rescue Flow home — 1-tap rescue, recent wins, links to everything. |
| `/?rescue=<app>` | Auto-entry straight into the Scroll Breaker (e.g. `/?rescue=tiktok`), skipping home. Used by the phone hook. |
| `/?task=<text>` | Deep link that pre-fills the avoided task and jumps to Emotion Triage. |
| `/profile` | 3-tap adaptive check-in (trap / blocker / tone) → ILMU AI archetype + tuned app behavior. |
| `/triggers` | When-Then rule cards, a copyable Rescue URL, and the iPhone/Android phone hook guide. |
| `/room` | Create a Friend Room (random 6-char code) or join one by code. |
| `/room/[code]` | A real Friend Body-Double Room: live sprinters, gentle nudges, concrete wins (Supabase Realtime). |
| `/room/DEMO26` | The isolated Judge Demo Sandbox — fully simulated, client-only, zero signup. |
| `/api/micro-step` | Server route: shrinks a task to a 5/2-minute micro-step via ILMU AI (with deterministic EN/BM/Manglish fallbacks). |
| `/api/profile-analyze` | Server route: turns the 3 check-in taps into an adaptive profile via ILMU AI (with fallbacks). |

**Resilience built in:** both AI routes use `AbortSignal.timeout(5000)` and never crash — a timeout, HTTP 5xx, or malformed JSON returns a deterministic fallback (`source: "fallback"`) with HTTP 200. Empty/whitespace/>300-char tasks are rejected with HTTP 400 before any AI call. Without Supabase env vars, solo features and the demo sandbox work fully, and real rooms show a calm setup notice.

---

## Privacy & Real-User Integrity

- **Zero sensitive PII.** No email, no password, no accounts — display nicknames and room codes only. The Supabase schema stores nothing but nicknames, room codes, short task labels, and supportive messages.
- **Steps 1–3 are strictly private.** The Scroll Breaker, Emotion Triage, and Micro-Step steps never write to Supabase — no rows, no realtime events — even when you've joined a room. Only an explicitly opt-in Step 4 sprint (share toggle ON) ever broadcasts.
- **Solo history stays on your phone.** Your adaptive profile, When-Then rules, and solo wins live in `localStorage` only.
- **The Judge Demo Sandbox is completely isolated.** `/room/DEMO26` runs purely in client React state: it makes zero Supabase calls, never writes your `localStorage`, and the `rooms` table has a database constraint (`code <> 'DEMO26'`) so DEMO26 can never exist as a real room. (Tapping *Shrink to 5-min step* inside the inline demo rescue flow only calls the stateless `/api/micro-step` route.) Judges' sandbox wins never pollute real-user proof.

---

## Tech Stack

- **Next.js 15** (App Router, TypeScript) + **Tailwind CSS 4** — mobile-first, PWA (`public/manifest.json` + icons)
- **ILMU AI** (`https://api.ilmu.ai/v1`) for micro-step generation and profile analysis, via server-side Route Handlers with 5s timeouts and deterministic EN/BM/Manglish fallbacks
- **Supabase** (Postgres + Realtime) for Friend Body-Double Rooms
- **Vitest** + **@testing-library/react** — 66 unit & component tests
- **lucide-react** icons, **Fraunces** + **Plus Jakarta Sans** fonts

## Local Setup

```bash
git clone https://github.com/ejafee/why-later.git
cd why-later
npm install
```

Create your `.env` from the template (see `.env.example`):

```bash
cp .env.example .env
```

| Variable | Purpose |
|----------|---------|
| `ILMU_API_BASE_URL` | ILMU AI base URL (defaults to `https://api.ilmu.ai/v1`). |
| `ILMU_API_KEY` | ILMU AI API key (server-side only). Without it, routes return deterministic fallbacks. |
| `ILMU_MODEL` | Model id (defaults to `ilmu-mini-v3.3`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for Friend Rooms. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key. |

For real friend rooms, paste `supabase/schema.sql` into the Supabase SQL Editor (idempotent, free tier is plenty). The app runs fine without it — solo rescue, `/profile`, `/triggers`, and the demo sandbox all work with no env vars at all.

```bash
npm run dev    # start dev server
npm test       # run the full Vitest suite
npm run lint   # ESLint
npm run build  # production build
npx tsc --noEmit  # type check
```

---

## Setting Up Phone Auto-Intercept

The trick that makes Why Later? actually catch you: have your phone open your rescue URL the moment you tap a scroll app. `/triggers` walks you through it and generates the exact URL to copy.

**iPhone (Shortcuts):**
1. Open the **Shortcuts** app → **Automation** → **+** → **Create Personal Automation**.
2. Choose **App** → select TikTok (or Instagram) → **Is Opened** → **Run Immediately**.
3. Add an **Open URLs** action and paste your Rescue URL (`https://your-url/?rescue=tiktok`). Now tapping the app opens Why Later? first.

**Android (Modes & Routines):**
1. In **Settings**, find **Modes and Routines** (Samsung) or Routine flow → start a **New routine**.
2. Trigger: **When an app is opened** → select TikTok (or Instagram).
3. Action: **open a link** → paste your Rescue URL → save the routine.

---

## Deployment (Vercel)

The app is a standard Next.js project — deploy straight from the GitHub repo:

1. Import the repo at [vercel.com/new](https://vercel.com/new).
2. Set the environment variables from the table above (`ILMU_API_BASE_URL`, `ILMU_API_KEY`, `ILMU_MODEL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
3. Deploy, then verify `/`, `/?rescue=tiktok`, `/profile`, `/triggers`, and `/room/DEMO26`.

**Live URL:** _to be filled in right after deployment — placeholder._

---

## Repository

- **GitHub:** https://github.com/ejafee/why-later
- Built with **ILMU AI** (`ilmu-glm-5.3` via OpenCode CLI) for the **ILMUcode: Jom Bina Hackathon**.

> You're not lazy. Your brain just needs a smaller door. 🌿
