# Why Later?

> "You're not a procrastinator, you have a HABIT of procrastinating" - Mel Robbins

Live app: https://why-later.vercel.app

A mobile-first web app (PWA) made for the **ILMUcode: Jom Bina Hackathon** to help friends stop doomscrolling and start the tasks they keep putting off. No login required.

I built the codebase with ILMUcode (`ilmu-glm-5.3`). At runtime, the app calls [api.ilmu.ai/v1](https://api.ilmu.ai/v1) (defaulting to `ilmu-mini-v3.3`) to generate small starter steps and profile suggestions, with built-in EN/BM/Manglish fallbacks if the API key is missing or slow.

## What it does

When you catch yourself scrolling instead of starting an assignment, opening Why Later? walks you through four short steps:

1. Scroll Breaker: a 5-second (or 10-second, depending on your profile) 5-4-3-2-1 countdown to pause autopilot.
2. Emotion Triage: pick what is making the task hard right now (overwhelmed, blank, bored, anxious, or exhausted) and read a short, non-judgmental reframe.
3. Micro-Step: type what you are avoiding in English, Bahasa Malaysia, or Manglish. ILMU AI shrinks it into one concrete 5-minute starter step, with a "Too big? Shrink more" button for a 2-minute version.
4. Sprint Timer: a 5:00 countdown calculated from an end timestamp so it stays accurate even if your phone screen turns off. When time is up, you can add 10 minutes to keep going or log a quick concrete win.

There are also shared Body-Double Rooms for friend groups. Create a room to get a 6-character code, watch each other's live sprint timers, send short preset nudges, and see everyone's logged wins in real time.

## Quick walkthrough

| Route | What to try |
|-------|-------------|
| `/` | Home screen. Tap "Rescue Me Now" to go straight into the flow without signing up or taking a quiz. |
| `/?rescue=tiktok` | Jumps directly to the 5-4-3-2-1 Scroll Breaker. This is the URL used by iPhone Shortcuts and Android Routines. |
| `/profile` | Optional 3-tap check-in (your scroll trap, your usual blocker, and your preferred tone). ILMU AI assigns an archetype and adjusts the breaker length, highlighted emotion, tone, and micro-step style. |
| `/triggers` | Manage personal When-Then cards, copy your `/?rescue=<app>` link, and follow the 3-step setup guide for iOS or Android. |
| `/room/DEMO26` | Simulated demo room labeled "Demo Sandbox (Simulated Data)". You can tap "1-Tap Launch Demo Rescue Flow" to try the full walk-through inside local browser state without touching Supabase or `localStorage`. |

## Research behind the features

Every step comes from procrastination studies and habit-loop research:

| Idea | Source | How the app uses it |
|------|--------|---------------------|
| A 5-second countdown interrupts habitual hesitation, and a 5-minute start is easier than waiting for motivation | Mel Robbins, *The 5 Second Rule* | 5-4-3-2-1 Scroll Breaker and default 5-minute sprint |
| Procrastination is about regulating uncomfortable feelings, not laziness | Sirois & Pychyl (2013) | Emotion Triage lets you name the feeling and get a calm reframe before looking at the task |
| Self-forgiveness and self-compassion reduce repeat procrastination | Wohl, Pychyl & Bennett (2010); Neff (2003) | No broken streaks, harsh red alerts, or guilt copy ("ugly first draft counts as a full win") |
| Task aversiveness drives avoidance (Temporal Motivation Theory) | Steel (2007), *The Nature of Procrastination* | Shrinking a vague task to a 5-minute or 2-minute step lowers the barrier to starting |
| Implementation intentions ("When X, I will Y") improve follow-through | Gollwitzer & Sheeran (2006) | When-Then cards on `/triggers` and phone auto-open hooks |
| Social support and tracking concrete progress help people stick with goals | Schouwenburg (2004); Harkin et al. (2016) | Friend Body-Double Rooms with live timers, gentle nudges, and a Concrete Wins feed |

## Routes

| Route | Purpose |
|-------|---------|
| `/` | Home screen with 1-tap rescue, recent solo wins, and navigation. |
| `/?rescue=<app>` | Opens straight into the Scroll Breaker (for example `/?rescue=tiktok`). |
| `/?task=<text>` | Pre-fills the avoided task and opens Emotion Triage. |
| `/profile` | Optional 3-tap check-in that tunes the app via ILMU AI. |
| `/triggers` | When-Then cards, Rescue URL builder, and iOS/Android shortcut steps. |
| `/room` | Create a room (random 6-character code) or join with a friend's code. |
| `/room/[code]` | Live Friend Body-Double Room backed by Supabase Realtime. |
| `/room/DEMO26` | Isolated client-side Judge Demo sandbox. |
| `/api/micro-step` | Server route that turns a task and emotion into a 5-minute or 2-minute step via ILMU AI (or fallback). |
| `/api/profile-analyze` | Server route that converts the 3 check-in taps into an adaptive profile via ILMU AI (or fallback). |

Both API routes time out after 5 seconds using `AbortSignal.timeout(5000)`. If the upstream API returns an error, times out, or sends invalid JSON, the route returns HTTP 200 with a deterministic fallback (`source: "fallback"`) instead of failing. Empty, whitespace-only, or over-300-character tasks return HTTP 400 before calling the API. If Supabase environment variables are not set, solo rescue, `/profile`, `/triggers`, and `/room/DEMO26` still work normally, and real room pages show a setup notice.

## Privacy and demo isolation

The app does not ask for emails, passwords, or accounts. The database only stores display nicknames, room codes, short task labels, micro-steps, concrete win notes, and preset nudge messages.

Steps 1 to 3 (Scroll Breaker, Emotion Triage, and Micro-Step) never send anything to Supabase, even if you previously joined a room. A sprint only broadcasts when you leave the room-sharing toggle on and start Step 4. Your adaptive profile, When-Then cards, and solo wins stay in `localStorage` on your device.

The Judge Demo room at `/room/DEMO26` runs inside client React state. It makes zero Supabase calls, skips writing to your `localStorage`, and is blocked at the database level with `code <> 'DEMO26'` so simulated data stays separate from real usage. Clicking "Shrink to 5-min step" inside the inline demo rescue flow only calls the stateless `/api/micro-step` route.

## Stack

- Next.js 15 (App Router, TypeScript) and Tailwind CSS 4, packaged as a PWA (`public/manifest.json` and icons)
- ILMU AI (`https://api.ilmu.ai/v1`) called from Next.js Route Handlers with deterministic EN/BM/Manglish fallbacks
- Supabase (Postgres and Realtime) for Friend Body-Double Rooms
- Vitest and `@testing-library/react` (66 unit and component tests)
- `lucide-react` icons, Fraunces and Plus Jakarta Sans fonts

## Running locally

```bash
git clone https://github.com/ejafee/why-later.git
cd why-later
npm install
cp .env.example .env
```

Environment variables (see `.env.example`):

| Variable | Description |
|----------|-------------|
| `ILMU_API_BASE_URL` | ILMU AI base URL (defaults to `https://api.ilmu.ai/v1`). |
| `ILMU_API_KEY` | Server-side ILMU AI API key. Leave blank to use built-in fallbacks. |
| `ILMU_MODEL` | Model ID (defaults to `ilmu-mini-v3.3`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for real Friend Rooms. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key. |

To turn on live Friend Rooms, paste `supabase/schema.sql` into your Supabase SQL Editor and run it. The script is idempotent and works on the free tier. You can skip Supabase completely if you only want solo rescue, `/profile`, `/triggers`, and `/room/DEMO26`.

```bash
npm run dev       # start dev server
npm test          # run Vitest suite
npm run lint      # run ESLint
npm run build     # production build
npx tsc --noEmit  # type check
```

## Setting up phone auto-open

To actually interrupt phone scrolling, set your phone to open your Rescue URL whenever you tap a social app. The `/triggers` page builds the exact link for you.

On iPhone (Shortcuts):
1. Open the Shortcuts app, go to Automation, tap `+`, and choose Create Personal Automation.
2. Select App, pick TikTok (or Instagram), set it to Is Opened, and choose Run Immediately.
3. Add an Open URLs action with `https://why-later.vercel.app/?rescue=tiktok`.

On Android (Modes and Routines):
1. Open Settings, go to Modes and Routines (Samsung) or your phone's routine flow, and create a new routine.
2. Set the trigger to "When an app is opened" and pick TikTok (or Instagram).
3. Add an action to open a link and paste `https://why-later.vercel.app/?rescue=tiktok`.

## Deployment

Import `ejafee/why-later` in [vercel.com/new](https://vercel.com/new), add the environment variables listed above, and deploy. Once live, verify `/`, `/?rescue=tiktok`, `/profile`, `/triggers`, and `/room/DEMO26`.

Production URL: https://why-later.vercel.app

## License

MIT License. See [LICENSE](LICENSE).
