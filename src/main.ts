// Sky's the Limit: Reflex Arena — a Cloud9 booth mini game.
// Three pro-gamer skill drills in one sub-3-minute session:
//   1. Flick Shot  — aim trainer (click targets fast, build combos)
//   2. Reaction Rush — reaction-time drill (wait for green, click!)
//   3. Cloud Catch — tracking & dodging (catch stars, dodge storms)
// Built for event booths: mouse / touch / keyboard, fully offline,
// local leaderboard, clean auto-reset attract loop.

import { SoundFX } from "./audio.js";
import { Leaderboard } from "./storage.js";

// ---------------------------------------------------------------- helpers

const TAU = Math.PI * 2;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

// ---------------------------------------------------------------- canvas

const canvas = document.getElementById("game") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;

let W = 0;
let H = 0;
let DPR = 1;

function resize(): void {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener("resize", resize);
resize();

// ---------------------------------------------------------------- audio + boards

const sfx = new SoundFX();
const boards = {
  grand: new Leaderboard("grand"),
  flick: new Leaderboard("flick"),
  reaction: new Leaderboard("reaction"),
  catch: new Leaderboard("catch"),
};
type BoardName = keyof typeof boards;

// ---------------------------------------------------------------- particles

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "puff" | "spark" | "ring";
}

const particles: Particle[] = [];

function burst(x: number, y: number, color: string, n = 10, kind: Particle["kind"] = "puff"): void {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const sp = rand(30, 190);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0,
      maxLife: rand(0.35, 0.8),
      size: rand(3, 9),
      color,
      kind,
    });
  }
}

function updateParticles(dt: number): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.kind === "puff" ? -12 : 130) * dt;
    p.vx *= 0.98;
  }
}

function drawParticles(): void {
  for (const p of particles) {
    const t = p.life / p.maxLife;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === "puff" ? 1 + t : 1 - t * 0.5), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- scenery

interface CloudBlob {
  x: number;
  y: number;
  s: number;
  speed: number;
  alpha: number;
}

const clouds: CloudBlob[] = [];
for (let i = 0; i < 14; i++) {
  clouds.push({
    x: rand(0, 1600),
    y: rand(0, 900),
    s: rand(0.5, 1.6),
    speed: rand(4, 16),
    alpha: rand(0.05, 0.16),
  });
}

function drawCloudShape(x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, TAU);
  ctx.arc(x + 24 * s, y + 4 * s, 20 * s, 0, TAU);
  ctx.arc(x - 25 * s, y + 5 * s, 18 * s, 0, TAU);
  ctx.arc(x + 2 * s, y - 12 * s, 19 * s, 0, TAU);
  ctx.fill();
}

function drawBackground(time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#04122e");
  g.addColorStop(0.55, "#0a2a5e");
  g.addColorStop(1, "#0e4d8f");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // faint stars
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 197.3) % 100) / 100 * W;
    const sy = ((i * 89.7) % 55) / 100 * H;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = 0.35 * tw;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  for (const c of clouds) {
    const cx = ((c.x + time * c.speed) % (W + 260)) - 130;
    const cy = (c.y / 900) * H;
    ctx.globalAlpha = c.alpha;
    drawCloudShape(cx, cy, c.s * (W / 1100 + 0.4), "#bfe3ff");
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- UI buttons

interface Button {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  primary?: boolean;
}

let buttons: Button[] = [];
let hoverId: string | null = null;
const pointer = { x: -999, y: -999, down: false };

function drawButton(b: Button): void {
  const hover = hoverId === b.id;
  const r = 14;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, r);
  if (b.primary) {
    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    g.addColorStop(0, hover ? "#38c6ff" : "#14a8ec");
    g.addColorStop(1, hover ? "#0e8fd6" : "#0077c8");
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = hover ? "rgba(120,200,255,0.28)" : "rgba(90,160,230,0.16)";
  }
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hover ? "#9fdcff" : "rgba(160,215,255,0.55)";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (b.sub) {
    ctx.font = "700 21px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 - 12);
    ctx.font = "400 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(230,245,255,0.85)";
    ctx.fillText(b.sub, b.x + b.w / 2, b.y + b.h / 2 + 15);
  } else {
    ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  ctx.restore();
}

function text(str: string, x: number, y: number, size: number, color = "#ffffff", weight = 700, align: CanvasTextAlign = "center"): void {
  ctx.font = `${weight} ${size}px 'Segoe UI', system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- game state

type Screen =
  | "attract"
  | "countdown"
  | "flick"
  | "reaction"
  | "catch"
  | "results"
  | "board";

type Mode = "flick" | "reaction" | "catch";

interface RunStats {
  flickScore: number;
  flickHits: number;
  flickShots: number;
  flickBestCombo: number;
  reactionScore: number;
  reactionTimes: number[]; // ms per round, -1 = fault
  catchScore: number;
  catchStars: number;
  catchStorms: number;
}

function freshStats(): RunStats {
  return {
    flickScore: 0,
    flickHits: 0,
    flickShots: 0,
    flickBestCombo: 0,
    reactionScore: 0,
    reactionTimes: [],
    catchScore: 0,
    catchStars: 0,
    catchStorms: 0,
  };
}

let screen: Screen = "attract";
let queue: Mode[] = []; // modes left in the current run
let runKind: "grand" | Mode = "grand";
let stats: RunStats = freshStats();
let countdownT = 0;
let countdownLabel = "";
let lastInteract = performance.now();
let resultsRank = -1;
let savedScore = false;
let nameEntry = "";
let nameActive = false;

const params = new URLSearchParams(location.search);
if (params.get("display") === "1") screen = "board";

function totalScore(): number {
  return Math.round(stats.flickScore + stats.reactionScore + stats.catchScore);
}

function boardForCurrentRun(): Leaderboard {
  return runKind === "grand" ? boards.grand : boards[runKind];
}

function startRun(kind: "grand" | Mode): void {
  sfx.unlock();
  sfx.click();
  stats = freshStats();
  resultsRank = -1;
  savedScore = false;
  nameEntry = "";
  nameActive = false;
  runKind = kind;
  queue = kind === "grand" ? ["flick", "reaction", "catch"] : [kind];
  nextMode();
}

function nextMode(): void {
  const m = queue.shift();
  if (!m) {
    finishRun();
    return;
  }
  countdownLabel =
    m === "flick" ? "FLICK SHOT — pop the targets!" : m === "reaction" ? "REACTION RUSH — wait for GREEN…" : "CLOUD CATCH — catch stars, dodge storms!";
  countdownT = 3.999;
  screen = "countdown";
  currentMode = m;
  if (m === "flick") resetFlick();
  if (m === "reaction") resetReaction();
  if (m === "catch") resetCatch();
}

function finishRun(): void {
  screen = "results";
  lastInteract = performance.now(); // the idle clock restarts on the results screen
  sfx.fanfare();
  nameActive = boardForCurrentRun().qualifies(totalScore()) && totalScore() > 0;
}

function goHome(): void {
  screen = params.get("display") === "1" ? "board" : "attract";
  queue = [];
}

// ================================================================ FLICK SHOT

interface Target {
  x: number;
  y: number;
  r: number;
  born: number;
  life: number;
  golden: boolean;
}

const FLICK_DURATION = 40;
let flickTargets: Target[] = [];
let flickTime = 0;
let flickCombo = 0;
let flickSpawnIn = 0;
let modeTime = 0; // time inside the current mode
let currentMode: Mode = "flick";

function resetFlick(): void {
  flickTargets = [];
  flickTime = FLICK_DURATION;
  flickCombo = 0;
  flickSpawnIn = 0.3;
  modeTime = 0;
}

function flickRadius(): number {
  // targets shrink as the round progresses: 46px -> 27px
  const t = 1 - flickTime / FLICK_DURATION;
  return 46 - 19 * t;
}

function flickLifetime(): number {
  const t = 1 - flickTime / FLICK_DURATION;
  return 1150 - 420 * t; // ms a target stays up
}

function updateFlick(dt: number): void {
  modeTime += dt;
  flickTime -= dt;
  flickSpawnIn -= dt;
  const now = performance.now();
  // expire targets
  for (let i = flickTargets.length - 1; i >= 0; i--) {
    if (now - flickTargets[i].born > flickTargets[i].life) {
      flickTargets.splice(i, 1);
      flickCombo = 0; // letting a target escape breaks the combo
    }
  }
  if (flickSpawnIn <= 0 && flickTargets.length < 4) {
    const r = flickRadius() * rand(0.85, 1.15);
    flickTargets.push({
      x: rand(r + 30, W - r - 30),
      y: rand(r + 110, H - r - 40),
      r,
      born: now,
      life: flickLifetime() * rand(0.9, 1.1),
      golden: Math.random() < 0.1,
    });
    flickSpawnIn = rand(0.28, 0.55) * (flickTime / FLICK_DURATION * 0.5 + 0.6);
  }
  if (flickTime <= 0) {
    flickTargets = [];
    nextMode();
  }
}

function drawTarget(t: Target, now: number): void {
  const age = (now - t.born) / t.life;
  const pop = easeOut(Math.min(1, (now - t.born) / 120));
  const r = t.r * pop;
  const urgency = age > 0.7 ? 1 + Math.sin(now / 40) * 0.05 : 1;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(urgency, urgency);
  // outer ring (life indicator)
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - age));
  ctx.lineWidth = 4;
  ctx.strokeStyle = t.golden ? "#ffd94d" : "rgba(140,220,255,0.8)";
  ctx.stroke();
  // body
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
  if (t.golden) {
    g.addColorStop(0, "#fff3b0");
    g.addColorStop(1, "#f5a623");
  } else {
    g.addColorStop(0, "#eaf7ff");
    g.addColorStop(1, "#27a9e8");
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.golden ? "#ffec99" : "#bfe9ff";
  ctx.stroke();
  // cloud core
  drawCloudShape(0, 2, r / 34, t.golden ? "#fff8d6" : "#ffffff");
  ctx.restore();
}

function drawFlick(): void {
  const now = performance.now();
  for (const t of flickTargets) drawTarget(t, now);
  drawModeHud("FLICK SHOT", flickTime, stats.flickScore);
  if (flickCombo >= 2) {
    text(`COMBO ×${comboMult()}`, W / 2, 118, 26, "#ffd94d");
    text(`${flickCombo} streak`, W / 2, 146, 15, "rgba(255,255,255,0.8)", 400);
  }
}

function comboMult(): number {
  return 1 + Math.min(4, Math.floor(flickCombo / 4));
}

function flickClick(x: number, y: number): void {
  stats.flickShots++;
  const now = performance.now();
  // topmost = most recently spawned
  for (let i = flickTargets.length - 1; i >= 0; i--) {
    const t = flickTargets[i];
    const d = Math.hypot(x - t.x, y - t.y);
    if (d <= t.r + 6) {
      const ageMs = now - t.born;
      const speedBonus = clamp(160 - ageMs * 0.12, 0, 140);
      const sizeBonus = (46 - t.r) * 4;
      let pts = (100 + speedBonus + sizeBonus) * comboMult();
      if (t.golden) pts = 300 * comboMult();
      stats.flickScore += Math.round(pts);
      stats.flickHits++;
      flickCombo++;
      stats.flickBestCombo = Math.max(stats.flickBestCombo, flickCombo);
      burst(t.x, t.y, t.golden ? "#ffd94d" : "#7fd4ff", t.golden ? 18 : 12);
      if (t.golden) sfx.golden();
      else sfx.pop(flickCombo);
      flickTargets.splice(i, 1);
      return;
    }
  }
  // clicked empty sky
  flickCombo = 0;
  sfx.miss();
  burst(x, y, "rgba(255,120,120,0.9)", 5, "spark");
}

// ================================================================ REACTION RUSH

const REACTION_ROUNDS = 5;
type ReactionPhase = "wait" | "ready" | "go" | "done";
let reactionPhase: ReactionPhase = "wait";
let reactionRound = 0;
let reactionAt = 0; // timestamp when green appears / appeared
let reactionMsg = "";

function resetReaction(): void {
  reactionPhase = "wait";
  reactionRound = 0;
  modeTime = 0;
  scheduleReaction();
}

function scheduleReaction(): void {
  reactionPhase = "ready";
  reactionAt = performance.now() + rand(1200, 3400);
  reactionMsg = "Wait for GREEN…";
}

function updateReaction(): void {
  if (reactionPhase === "ready" && performance.now() >= reactionAt) {
    reactionPhase = "go";
    reactionAt = performance.now();
  }
}

function reactionPoints(ms: number): number {
  // 180ms or faster = full 600; scales down to 0 at 700ms
  return Math.round(clamp(((700 - ms) / (700 - 180)) * 600, 0, 600));
}

function reactionClick(): void {
  const now = performance.now();
  if (reactionPhase === "ready") {
    // too soon!
    stats.reactionTimes.push(-1);
    reactionMsg = "TOO SOON! +0";
    sfx.fault();
    reactionPhase = "done";
    reactionAt = now + 1100;
    setTimeout(() => advanceReaction(), 1150);
  } else if (reactionPhase === "go") {
    const ms = now - reactionAt;
    stats.reactionTimes.push(ms);
    stats.reactionScore += reactionPoints(ms);
    reactionMsg = `${Math.round(ms)} ms  (+${reactionPoints(ms)})`;
    sfx.golden();
    burst(W / 2, H / 2, "#5dff8f", 22);
    reactionPhase = "done";
    setTimeout(() => advanceReaction(), 1150);
  }
}

function advanceReaction(): void {
  if (screen !== "reaction") return;
  reactionRound++;
  if (reactionRound >= REACTION_ROUNDS) {
    nextMode();
  } else {
    scheduleReaction();
  }
}

function drawReaction(): void {
  const now = performance.now();
  // big signal panel
  const pw = Math.min(W * 0.72, 760);
  const ph = Math.min(H * 0.52, 420);
  const px = (W - pw) / 2;
  const py = (H - ph) / 2 + 20;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 24);
  if (reactionPhase === "go") ctx.fillStyle = "#17b978";
  else if (reactionPhase === "ready") ctx.fillStyle = "#8f1f2f";
  else ctx.fillStyle = "#274b73";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.stroke();
  ctx.restore();

  if (reactionPhase === "ready") {
    text("WAIT FOR GREEN…", W / 2, py + ph / 2 - 14, 40);
    text("clicking now = fault", W / 2, py + ph / 2 + 34, 18, "rgba(255,255,255,0.85)", 400);
  } else if (reactionPhase === "go") {
    text("CLICK!", W / 2, py + ph / 2, 64);
  } else {
    text(reactionMsg, W / 2, py + ph / 2, 44, reactionMsg.includes("SOON") ? "#ff9d9d" : "#b8ffd2");
  }
  drawModeHud("REACTION RUSH", -1, stats.reactionScore);
  text(`Round ${Math.min(reactionRound + 1, REACTION_ROUNDS)} / ${REACTION_ROUNDS}`, W / 2, 118, 20, "rgba(255,255,255,0.9)", 400);
  // round history dots
  stats.reactionTimes.forEach((t, i) => {
    ctx.beginPath();
    ctx.arc(W / 2 + (i - (REACTION_ROUNDS - 1) / 2) * 34, 152, 9, 0, TAU);
    ctx.fillStyle = t === -1 ? "#ff5d5d" : "#5dff8f";
    ctx.fill();
  });
  void now;
}

// ================================================================ CLOUD CATCH

const CATCH_DURATION = 40;

interface Falling {
  x: number;
  y: number;
  vy: number;
  kind: "star" | "gold" | "storm";
  rot: number;
  vr: number;
}

let catchItems: Falling[] = [];
let catchTime = 0;
let catchSpawnIn = 0;
let paddleX = 0;
let paddleW = 130;
let catchCombo = 0;
let catchShake = 0;

function resetCatch(): void {
  catchItems = [];
  catchTime = CATCH_DURATION;
  catchSpawnIn = 0.4;
  paddleX = W / 2;
  catchCombo = 0;
  catchShake = 0;
  modeTime = 0;
}

function updateCatch(dt: number): void {
  modeTime += dt;
  catchTime -= dt;
  catchSpawnIn -= dt;
  catchShake = Math.max(0, catchShake - dt * 3);
  const elapsed = 1 - catchTime / CATCH_DURATION;
  if (catchSpawnIn <= 0) {
    const roll = Math.random();
    const kind: Falling["kind"] = roll < 0.12 ? "gold" : roll < 0.12 + 0.24 + elapsed * 0.1 ? "storm" : "star";
    catchItems.push({
      x: rand(40, W - 40),
      y: -30,
      vy: rand(190, 260) * (1 + elapsed * 0.9),
      kind,
      rot: rand(0, TAU),
      vr: rand(-1.5, 1.5),
    });
    catchSpawnIn = rand(0.34, 0.6) * (1 - elapsed * 0.35);
  }
  const paddleY = H - 92;
  for (let i = catchItems.length - 1; i >= 0; i--) {
    const it = catchItems[i];
    it.y += it.vy * dt;
    it.rot += it.vr * dt;
    if (it.y > paddleY - 14 && it.y < paddleY + 30 && Math.abs(it.x - paddleX) < paddleW / 2 + 12) {
      if (it.kind === "storm") {
        stats.catchScore = Math.max(0, stats.catchScore - 150);
        stats.catchStorms++;
        catchCombo = 0;
        catchShake = 1;
        sfx.stormHit();
        burst(it.x, it.y, "#8d9bb5", 14);
      } else {
        const pts = it.kind === "gold" ? 250 : 60 + Math.min(catchCombo, 10) * 6;
        stats.catchScore += pts;
        stats.catchStars++;
        catchCombo++;
        burst(it.x, it.y, it.kind === "gold" ? "#ffd94d" : "#ffe97a", 10, "spark");
        if (it.kind === "gold") sfx.golden();
        else sfx.catchStar();
      }
      catchItems.splice(i, 1);
      continue;
    }
    if (it.y > H + 40) {
      if (it.kind === "star" || it.kind === "gold") catchCombo = 0;
      catchItems.splice(i, 1);
    }
  }
  // keyboard steering
  const speed = 620;
  if (keys.has("ArrowLeft")) paddleX -= speed * dt;
  if (keys.has("ArrowRight")) paddleX += speed * dt;
  paddleX = clamp(paddleX, paddleW / 2, W - paddleW / 2);
  if (catchTime <= 0) {
    catchItems = [];
    nextMode();
  }
}

function drawStar(x: number, y: number, r: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * TAU - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.stroke();
  ctx.restore();
}

function drawCatch(): void {
  const shakeX = catchShake > 0 ? rand(-6, 6) * catchShake : 0;
  ctx.save();
  ctx.translate(shakeX, 0);
  for (const it of catchItems) {
    if (it.kind === "storm") {
      drawCloudShape(it.x, it.y, 0.85, "#5a6a86");
      ctx.fillStyle = "#ffd94d";
      ctx.beginPath();
      ctx.moveTo(it.x + 2, it.y + 8);
      ctx.lineTo(it.x - 6, it.y + 22);
      ctx.lineTo(it.x + 1, it.y + 22);
      ctx.lineTo(it.x - 3, it.y + 34);
      ctx.lineTo(it.x + 8, it.y + 18);
      ctx.lineTo(it.x + 1, it.y + 18);
      ctx.closePath();
      ctx.fill();
    } else {
      drawStar(it.x, it.y, it.kind === "gold" ? 21 : 16, it.rot, it.kind === "gold" ? "#ffd94d" : "#ffe97a");
    }
  }
  // paddle: a friendly cloud platform
  const paddleY = H - 92;
  ctx.save();
  ctx.shadowColor = "rgba(0,180,255,0.55)";
  ctx.shadowBlur = 18;
  drawCloudShape(paddleX - 30, paddleY, 1.15, "#eaf7ff");
  drawCloudShape(paddleX + 30, paddleY, 1.15, "#eaf7ff");
  drawCloudShape(paddleX, paddleY - 4, 1.3, "#ffffff");
  ctx.restore();
  ctx.fillStyle = "rgba(4,30,60,0.85)";
  ctx.beginPath();
  ctx.roundRect(paddleX - paddleW / 2, paddleY + 16, paddleW, 8, 4);
  ctx.fill();
  ctx.restore();
  drawModeHud("CLOUD CATCH", catchTime, stats.catchScore);
  if (catchCombo >= 3) text(`CATCH STREAK ×${catchCombo}`, W / 2, 118, 20, "#ffe97a");
}

// shared HUD for timed modes
function drawModeHud(label: string, timeLeft: number, score: number): void {
  ctx.fillStyle = "rgba(3,18,40,0.55)";
  ctx.fillRect(0, 0, W, 74);
  text(label, 24, 38, 22, "#9fdcff", 700, "left");
  if (timeLeft >= 0) {
    const urgent = timeLeft <= 5.5;
    text(`${Math.ceil(timeLeft)}`, W / 2, 38, 34, urgent ? "#ff8f8f" : "#ffffff");
  }
  text(`SCORE ${Math.round(score)}`, W - 24, 38, 22, "#ffffff", 700, "right");
  if (runKind === "grand") {
    const idx = ["flick", "reaction", "catch"].indexOf(currentMode);
    text(`TRIAL ${idx + 1} OF 3`, W / 2, 96, 14, "rgba(255,255,255,0.65)", 400);
  }
}

// ================================================================ SCREENS

function drawAttract(time: number): void {
  const cx = W / 2;
  // big cloud emblem
  const bob = Math.sin(time * 1.2) * 6;
  ctx.save();
  ctx.shadowColor = "rgba(0,174,239,0.8)";
  ctx.shadowBlur = 34;
  drawCloudShape(cx - 46, 128 + bob, 2.0, "#ffffff");
  drawCloudShape(cx + 48, 128 + bob, 2.0, "#ffffff");
  drawCloudShape(cx, 112 + bob, 2.4, "#ffffff");
  ctx.restore();

  text("SKY'S THE LIMIT", cx, 218, Math.min(64, W / 11), "#ffffff", 800);
  text("R E F L E X   A R E N A", cx, 262, 24, "#7fd4ff", 700);
  text("The Cloud9 booth game — three pro skills, one 2-minute run.", cx, 300, 18, "rgba(235,248,255,0.9)", 400);

  const bw = Math.min(430, W * 0.86);
  const bx = cx - bw / 2;
  let y = 336;
  buttons = [
    { id: "grand", x: bx, y, w: bw, h: 74, label: "▶  GRAND TRIAL", sub: "Flick Shot · Reaction Rush · Cloud Catch", primary: true },
    { id: "flick", x: bx, y: y + 92, w: bw / 2 - 6, h: 62, label: "Flick Shot", sub: "aim trainer · 40s" },
    { id: "reaction", x: bx + bw / 2 + 6, y: y + 92, w: bw / 2 - 6, h: 62, label: "Reaction Rush", sub: "5 rounds" },
    { id: "catch", x: bx, y: y + 166, w: bw / 2 - 6, h: 62, label: "Cloud Catch", sub: "track & dodge · 40s" },
    { id: "board", x: bx + bw / 2 + 6, y: y + 166, w: bw / 2 - 6, h: 62, label: "Leaderboard", sub: "today's best" },
  ];
  y += 0;
  for (const b of buttons) drawButton(b);

  const lb = boards.grand.topToday(3);
  const ly = Math.min(H - 118, 336 + 258);
  if (lb.length > 0) {
    text("— TODAY'S TOP PILOTS —", cx, ly, 15, "#ffd94d", 700);
    lb.forEach((e, i) => {
      text(`${i + 1}.  ${e.name}   ${e.score.toLocaleString()}`, cx, ly + 26 + i * 22, 16, "rgba(255,255,255,0.92)", 400);
    });
  }
  text("Mouse · Touch · Arrow keys — no sign-up, no Wi-Fi. Press M to mute.", cx, H - 26, 14, "rgba(255,255,255,0.55)", 400);
}

function drawCountdown(): void {
  text(countdownLabel, W / 2, H / 2 - 90, Math.min(34, W / 16), "#ffffff", 800);
  const n = Math.ceil(countdownT);
  const frac = countdownT - Math.floor(countdownT);
  const scale = 1 + (1 - frac) * 0.6;
  ctx.save();
  ctx.translate(W / 2, H / 2 + 30);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(frac * 1.6, 0, 1);
  text(countdownT > 0.999 ? String(n) : "GO!", 0, 0, 110, "#7fd4ff", 800);
  ctx.restore();
  const idx = ["flick", "reaction", "catch"].indexOf(currentMode);
  if (runKind === "grand") text(`TRIAL ${idx + 1} OF 3`, W / 2, H / 2 + 130, 17, "rgba(255,255,255,0.7)", 400);
}

function avgReaction(): number {
  const ok = stats.reactionTimes.filter((t) => t > 0);
  if (ok.length === 0) return -1;
  return ok.reduce((a, b) => a + b, 0) / ok.length;
}

function rankTitle(score: number): string {
  if (score >= 15000) return "☁ CLOUD CHAMPION";
  if (score >= 10000) return "⚡ STORM PILOT";
  if (score >= 6500) return "🎯 SKY MARKSMAN";
  if (score >= 3500) return "🌤 CLOUD HOPPER";
  return "🐣 ROOKIE PILOT";
}

function drawResults(): void {
  const cx = W / 2;
  const total = totalScore();
  text("RUN COMPLETE!", cx, 92, 44, "#ffffff", 800);
  text(rankTitle(total), cx, 138, 24, "#ffd94d", 700);
  text(total.toLocaleString(), cx, 196, 68, "#7fd4ff", 800);
  text("TOTAL SCORE", cx, 238, 15, "rgba(255,255,255,0.7)", 400);

  const rows: Array<[string, string]> = [];
  if (runKind === "grand" || runKind === "flick") {
    const acc = stats.flickShots > 0 ? Math.round((stats.flickHits / stats.flickShots) * 100) : 0;
    rows.push(["Flick Shot", `${Math.round(stats.flickScore).toLocaleString()}  ·  ${stats.flickHits} hits · ${acc}% acc · best streak ${stats.flickBestCombo}`]);
  }
  if (runKind === "grand" || runKind === "reaction") {
    const avg = avgReaction();
    rows.push(["Reaction Rush", `${Math.round(stats.reactionScore).toLocaleString()}  ·  avg ${avg > 0 ? Math.round(avg) + " ms" : "—"}`]);
  }
  if (runKind === "grand" || runKind === "catch") {
    rows.push(["Cloud Catch", `${Math.round(stats.catchScore).toLocaleString()}  ·  ${stats.catchStars} stars · ${stats.catchStorms} storms hit`]);
  }
  rows.forEach(([k, v], i) => {
    const y = 292 + i * 34;
    text(k, cx - 16, y, 17, "#9fdcff", 700, "right");
    text(v, cx + 16, y, 17, "#ffffff", 400, "left");
  });

  let by = 292 + rows.length * 34 + 26;
  if (savedScore) {
    text(`★ Saved to the leaderboard — rank #${resultsRank} all-time!`, cx, by, 19, "#5dff8f");
    by += 40;
  } else if (nameActive) {
    text("NEW HIGH SCORE! Enter your pilot name:", cx, by, 18, "#ffd94d");
    // name box
    ctx.beginPath();
    ctx.roundRect(cx - 170, by + 14, 340, 52, 10);
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#7fd4ff";
    ctx.stroke();
    const shown = nameEntry + (Math.floor(performance.now() / 500) % 2 === 0 ? "|" : "");
    text(shown || " ", cx, by + 41, 24, "#ffffff", 700);
    by += 88;
  }

  const bw = 240;
  buttons = [];
  if (nameActive && !savedScore) {
    buttons.push({ id: "save", x: cx - bw - 8, y: by, w: bw, h: 56, label: "SAVE SCORE", primary: true });
    buttons.push({ id: "skip", x: cx + 8, y: by, w: bw, h: 56, label: "Skip" });
  } else {
    buttons.push({ id: "again", x: cx - bw - 8, y: by, w: bw, h: 56, label: "↻  PLAY AGAIN", primary: true });
    buttons.push({ id: "home", x: cx + 8, y: by, w: bw, h: 56, label: "Home" });
  }
  for (const b of buttons) drawButton(b);
  text("The board resets its daily crown at midnight — all scores stay on this machine.", cx, H - 26, 13, "rgba(255,255,255,0.5)", 400);
}

function drawBoard(): void {
  const cx = W / 2;
  text("🏆  REFLEX ARENA — LEADERBOARD", cx, 70, Math.min(38, W / 14), "#ffffff", 800);
  const grand = boards.grand;
  const todayTop = grand.topToday(8);
  const allTop = grand.top(8);
  const colW = Math.min(400, W * 0.42);
  const drawList = (title: string, entries: Array<{ name: string; score: number }>, x: number, color: string): void => {
    text(title, x, 128, 19, color, 700);
    if (entries.length === 0) {
      text("No scores yet — be the first!", x, 168, 16, "rgba(255,255,255,0.7)", 400);
      return;
    }
    entries.forEach((e, i) => {
      const y = 168 + i * 40;
      if (i === 0) {
        ctx.fillStyle = "rgba(255,217,77,0.14)";
        ctx.beginPath();
        ctx.roundRect(x - colW / 2, y - 17, colW, 34, 8);
        ctx.fill();
      }
      text(`${i + 1}.`, x - colW / 2 + 14, y, 19, i === 0 ? "#ffd94d" : "#9fdcff", 700, "left");
      text(e.name, x - colW / 2 + 58, y, 19, "#ffffff", 600, "left");
      text(e.score.toLocaleString(), x + colW / 2 - 14, y, 19, "#ffffff", 700, "right");
    });
  };
  drawList("— TODAY —", todayTop, cx - colW / 2 - 24, "#ffd94d");
  drawList("— ALL TIME —", allTop, cx + colW / 2 + 24, "#7fd4ff");
  if (params.get("display") !== "1") {
    buttons = [{ id: "home", x: cx - 110, y: H - 96, w: 220, h: 54, label: "← Back" }];
    for (const b of buttons) drawButton(b);
  } else {
    text("Step up and play — scan the booth screen, grab the mouse, beat the board!", cx, H - 40, 16, "rgba(255,255,255,0.75)", 400);
  }
}

// ================================================================ INPUT

const keys = new Set<string>();

function pressButton(id: string): void {
  lastInteract = performance.now();
  sfx.unlock();
  if (screen === "attract") {
    if (id === "grand") startRun("grand");
    else if (id === "flick") startRun("flick");
    else if (id === "reaction") startRun("reaction");
    else if (id === "catch") startRun("catch");
    else if (id === "board") {
      sfx.click();
      screen = "board";
    }
  } else if (screen === "results") {
    if (id === "save") {
      resultsRank = boardForCurrentRun().add(nameEntry || "PLAYER", totalScore());
      savedScore = true;
      nameActive = false;
      sfx.golden();
    } else if (id === "skip") {
      nameActive = false;
    } else if (id === "again") {
      startRun(runKind);
    } else if (id === "home") {
      sfx.click();
      goHome();
    }
  } else if (screen === "board" && id === "home") {
    sfx.click();
    goHome();
  }
}

function onPress(x: number, y: number): void {
  lastInteract = performance.now();
  sfx.unlock();
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (screen === "flick") flickClick(x, y);
  else if (screen === "reaction") reactionClick();
  else if (screen === "catch") paddleX = clamp(x, paddleW / 2, W - paddleW / 2);
}

canvas.addEventListener("pointerdown", (e) => {
  pointer.down = true;
  onPress(e.clientX, e.clientY);
});
canvas.addEventListener("pointermove", (e) => {
  lastInteract = performance.now(); // steering the paddle counts as activity
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  hoverId = null;
  for (const b of buttons) {
    if (e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) {
      hoverId = b.id;
    }
  }
  if (screen === "catch") paddleX = clamp(e.clientX, paddleW / 2, W - paddleW / 2);
});
window.addEventListener("pointerup", () => (pointer.down = false));
canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

window.addEventListener("keydown", (e) => {
  lastInteract = performance.now();
  keys.add(e.key);
  if (e.key === "m" || e.key === "M") {
    sfx.setMuted(!sfx.muted);
  }
  if (e.key === "Escape") {
    if (screen !== "attract" && screen !== "board") goHome();
    else if (screen === "board" && params.get("display") !== "1") goHome();
  }
  if (screen === "results" && nameActive && !savedScore) {
    if (e.key === "Backspace") {
      nameEntry = nameEntry.slice(0, -1);
      e.preventDefault();
    } else if (e.key === "Enter") {
      pressButton("save");
    } else if (e.key.length === 1 && nameEntry.length < 12) {
      nameEntry += e.key.toUpperCase();
    }
  }
  if (screen === "catch" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key));

// ================================================================ MAIN LOOP

let lastTs = performance.now();

function frame(ts: number): void {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const time = ts / 1000;

  // booth idle behaviour: fall back to attract after 60s without input —
  // but never while a player is entering their name for the leaderboard
  const enteringName = screen === "results" && nameActive && !savedScore;
  if ((screen === "results" || screen === "board") && !enteringName && params.get("display") !== "1" && ts - lastInteract > 60000) {
    goHome();
  }

  drawBackground(time);
  buttons = screen === "attract" || screen === "results" || screen === "board" ? buttons : [];

  switch (screen) {
    case "attract":
      drawAttract(time);
      break;
    case "board":
      drawBoard();
      break;
    case "countdown": {
      const prev = Math.ceil(countdownT);
      countdownT -= dt;
      const nowN = Math.ceil(countdownT);
      if (nowN !== prev && nowN >= 1) sfx.beep(false);
      if (countdownT <= 0) {
        sfx.beep(true);
        screen = currentMode;
        modeTime = 0;
      }
      drawCountdown();
      break;
    }
    case "flick":
      updateFlick(dt);
      drawFlick();
      break;
    case "reaction":
      updateReaction();
      drawReaction();
      break;
    case "catch":
      updateCatch(dt);
      drawCatch();
      break;
    case "results":
      drawResults();
      break;
  }

  updateParticles(dt);
  drawParticles();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// ------------------------------------------------- automated-test hook
// A tiny read-only bridge so smoke tests (and the demo-video recorder) can
// observe game state and play the game through real input events.
interface ArenaTestHook {
  screen: () => Screen;
  targets: () => Array<{ x: number; y: number; r: number }>;
  falling: () => Array<{ x: number; y: number; kind: string }>;
  reactionPhase: () => string;
  score: () => number;
}
const hook: ArenaTestHook = {
  screen: () => screen,
  targets: () => flickTargets.map((t) => ({ x: t.x, y: t.y, r: t.r })),
  falling: () => catchItems.map((i) => ({ x: i.x, y: i.y, kind: i.kind })),
  reactionPhase: () => reactionPhase,
  score: () => totalScore(),
};
(window as unknown as { __reflexArena: ArenaTestHook }).__reflexArena = hook;
