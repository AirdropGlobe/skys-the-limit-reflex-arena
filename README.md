# Sky's the Limit: Reflex Arena

**A Cloud9 event-booth mini game** — three professional-gamer skill drills packed into one
sub-3-minute run, built for the **Cloud9 × JetBrains "Sky's The Limit" Hackathon 2026,
Category 3 (Event Mini Game)**.

🎮 **Play it now:** https://airdropglobe.github.io/skys-the-limit-reflex-arena/
📺 **Demo video:** (YouTube link added at submission)

---

## The game

A fan walks up to the Cloud9 booth, grabs the mouse, and in one run tests the three skills
that separate pros from casuals:

| Trial | Skill | How it plays |
|---|---|---|
| **Flick Shot** (40 s) | Aim / flick accuracy | Cloud targets pop up all over the sky. Click them before they vanish — smaller and faster as the round goes on. Consecutive hits build a **combo multiplier (up to ×5)**; letting a target escape or clicking empty sky breaks it. Golden targets pay out big. |
| **Reaction Rush** (5 rounds) | Reaction time | The panel turns red — *wait for green* — then CLICK as fast as you can. Clicking early is a fault. Every round is timed in milliseconds and scored against a 180 ms pro benchmark. |
| **Cloud Catch** (40 s) | Tracking & dodging | Steer the cloud platform (mouse, touch, or arrow keys) to catch falling stars and build a streak — while storm clouds cost you 150 points and your streak. Speed ramps up throughout. |

At the end: a full results screen with per-trial breakdowns (accuracy, best combo, average
reaction time, stars caught), a pilot rank title, and an arcade-style name entry for the
leaderboard.

## Built for the booth floor

- **Under 3 minutes per run**, zero tutorial — one big ▶ button and you're playing.
- **Local live leaderboard** — scores are stored in `localStorage` on the booth machine:
  no Wi-Fi, no accounts, no server. Open `?display=1` on a second monitor for a
  always-on "Today / All Time" board that drives the line to beat the daily crown.
- **Clean resets** — after 30 s idle the game falls back to its animated attract screen,
  ready for the next fan; ESC bails out of any run instantly.
- **Any input** — mouse, touch, or keyboard; big hit targets and high-contrast art keep it
  playable on a bright show floor.
- **Fully offline & dependency-free** — one HTML page, one stylesheet, and compiled
  TypeScript. All art is drawn in code (canvas), all sound is synthesized with Web Audio.
  It even runs from `file://`.

## Built with JetBrains tools

- **WebStorm 2026.3** — the project was opened, indexed and version-controlled in
  WebStorm (npm/TypeScript project model, Git integration), and the codebase was
  verified with the IDE's own engines: the **headless Formatter** (`format.sh`) ran
  over all source files, and two **headless Inspection passes** (`inspect.sh`)
  audited the code — the first pass flagged real dead code (an unused helper, an
  unused type alias, a no-op assignment, an unused storage method) plus spelling
  issues; all findings were fixed and the second pass came back clean. The
  first-pass reports are kept in `docs/webstorm-inspections/`.
- The game code itself was authored by an AI coding agent in an agentic
  build–playtest–fix loop, with WebStorm as the independent verification layer —
  the full story is in `AI_SHOWCASE.md`.
- The project is plain **TypeScript + HTML5 Canvas** — `tsc` is the only build step.

## Run it locally

```bash
npm install     # only installs the TypeScript compiler
npm run build   # compiles src/ -> dist/
npm run dev     # same, in watch mode
```

Then serve the folder with any static server, e.g.:

```bash
python3 -m http.server 4173
# open http://localhost:4173  (add ?display=1 for the booth leaderboard screen)
```

## Project layout

```
index.html        entry page
style.css         page chrome (the game itself is canvas-rendered)
src/main.ts       game engine: screens, the three trials, particles, input
src/audio.ts      synthesized Web Audio sound effects (no audio files)
src/storage.ts    local leaderboard (localStorage, offline-first)
dist/             compiled JavaScript (committed so the demo runs anywhere)
AI_SHOWCASE.md    how JetBrains AI tooling accelerated this build (bonus entry)
```

## Methodology

See the "Methodology" section of our Devpost submission and `AI_SHOWCASE.md`. In short:
we designed backwards from the booth — a 3-minute attention budget, one-button start,
skills that map to real pro play (flick aim, reaction speed, tracking), and an offline
leaderboard as the retention hook — then tuned difficulty curves against the scoring
model so a first-timer finishes with a respectable score and a pro can still chase ×5
combos and sub-200 ms reactions.

## License

MIT — see [LICENSE](LICENSE).
