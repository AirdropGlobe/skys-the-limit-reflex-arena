# AI Showcase — how this game was built

**Sky's the Limit: Reflex Arena** was built with an AI-powered workflow in which a
coding agent and JetBrains tooling each did what they are best at.

## The workflow

1. **Design from the judging criteria.** The Category 3 brief (Event Mini Game) was
   analysed first: sub-3-minute sessions, simple controls, replayability, booth
   robustness, and the organizers' explicit "next level" hints — a useful gamer skill
   and a *local* leaderboard that works without Wi-Fi. The game design (three pro
   drills + offline leaderboard + attract mode) comes straight from that analysis.

2. **Agentic authoring.** An AI coding agent wrote the TypeScript codebase
   (engine, three game modes, storage layer, synthesized audio) in small increments,
   compiling with `tsc --strict` after every change.

3. **Automated playtesting.** A vision-driven bot played the real game through real
   input events (pointer + keyboard), reading the screen from screenshots. It caught
   two genuine booth-critical bugs that static review had missed:
   - the results screen was being eaten by the booth idle-reset, because mouse-only
     steering didn't count as "activity";
   - name entry could be interrupted by that same idle timer.
   Both were fixed, re-verified end-to-end (a full Grand Trial run, score saved,
   leaderboard updated), and only then was the demo video recorded — the video *is*
   the bot's verified playthrough.

4. **JetBrains verification layer.** The project was opened and indexed in
   **WebStorm 2026.3** (npm/TypeScript project model, Git integration). Its engines
   then audited the agent's code independently:
   - `format.sh` (the IDE's headless Formatter) ran over all source files;
   - `inspect.sh` (the IDE's headless Inspection engine) ran a full pass — and found
     real issues the agent had left behind: an unused helper function (`randInt`),
     an unused type alias (`BoardName`), a no-op assignment (`y += 0`), an unused
     storage method (`ScoreBoard.clear`), and two spelling problems (Grazie).
     Every finding was fixed, the build re-verified, and a second inspection pass
     came back **clean**. The first-pass reports are preserved in
     `docs/webstorm-inspections/`.

## Why this pairing works

The agent is fast at generating and iterating; the IDE is authoritative at checking.
Neither alone gives both speed and trust: the agent's self-review missed dead code
that WebStorm's inspections caught immediately, and the IDE alone doesn't design a
booth game or playtest it at 3 a.m. The loop — *agent builds → bot plays → IDE
verifies → agent fixes* — is the workflow this entry is showcasing.

## Honesty note

Tool claims here are exactly what was used: WebStorm 2026.3 (GUI session + headless
Formatter + headless Inspections) and an AI coding agent. No other JetBrains tools
are claimed.
