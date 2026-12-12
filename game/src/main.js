// Lantern Atlas boot and frame loop: owns the current run, advances the
// timer and the keeper's smooth glide between cells, and paints the board
// and panel every frame. Screenshot modes (?shot=cover and friends) walk a
// seeded route first so each capture shows a real moment of play.

import { DEPTHS, PALETTE } from "./depth-table.js";
import {
  blockedCells, createRun, queueWalkTo, spendHint, tryStep,
} from "./game-state.js";
import { shortestPath } from "./pathfinding.js";
import { drawBoard, VIEW } from "./render-board.js";
import {
  drawFinishOverlay, drawMessageStrip, drawSidePanel, drawStartBanner, drawTopHud,
} from "./render-panel.js";
import { attachInput } from "./input-controls.js";
import { isMuted, setMuted } from "./audio-synth.js";

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
let seed = Number(params.get("seed")) || 20261212;
let depthIndex = 0;
let run = createRun(depthIndex, seed);
let lastFrameMs = performance.now();
let lastStepMs = 0;
let lastWalkMs = 0;

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function freshRun(nextDepth, nextSeed) {
  depthIndex = nextDepth;
  seed = nextSeed;
  run = createRun(depthIndex, seed);
  run.nowMs = performance.now();
  announce(`Depth ${depthIndex + 1}: ${run.depth.name}. ${run.depth.lesson}`);
}

function advanceDepth() {
  if (!run.finished) return;
  const next = depthIndex + 1 >= DEPTHS.length ? 0 : depthIndex + 1;
  freshRun(next, next === 0 ? seed + 104729 : seed);
}

const input = attachInput(canvas, {
  currentRun: () => run,
  isFinished: () => run.finished,
  onStep: (dir) => {
    run.walkQueue = [];
    tryStep(run, dir.dx, dir.dy);
    lastStepMs = performance.now();
  },
  onWalkTo: (cell) => queueWalkTo(run, cell),
  onHint: () => spendHint(run),
  onRestart: () => freshRun(depthIndex, seed),
  onNewMaze: () => freshRun(depthIndex, seed + 31337),
  onToggleSound: () => setMuted(!isMuted()),
  onConfirm: () => advanceDepth(),
  onButton: (id) => {
    if (id === "hint") spendHint(run);
    else if (id === "restart") freshRun(depthIndex, seed);
    else if (id === "newmaze") freshRun(depthIndex, seed + 31337);
    else if (id === "sound") setMuted(!isMuted());
  },
});

// Walk a real route cell by cell for screenshots: detour to the brass key
// first when a gate blocks the way, then press on toward the exit.
function walkRouteForShot(fraction) {
  // Goals in order: each brass key a locked gate needs, then the exit.
  // Each leg is routed fresh from wherever the previous leg ended, because
  // picking up a key is what makes the gate on the exit route passable.
  const goals = run.world.keys
    .filter((key) => !key.taken)
    .concat([run.world.exit]);
  const estimate = goals.reduce((sum, goal) => {
    const leg = shortestPath(run.world.maze, run.player, goal, blockedCells(run));
    return sum + (leg ? leg.length : 40);
  }, 0);
  let budget = fraction < 1 ? Math.max(6, Math.floor(estimate * fraction)) : Infinity;
  for (const goal of goals) {
    if (budget <= 0 || run.finished) break;
    const leg = shortestPath(
      run.world.maze, run.player, goal,
      blockedCells(run, { gatePassableWithKey: true }),
    );
    if (!leg) continue;
    for (const cell of leg.slice(1)) {
      if (budget <= 0) break;
      run.nowMs += 420;
      if (!tryStep(run, cell.x - run.player.x, cell.y - run.player.y)) break;
      budget -= 1;
    }
  }
  run.visual = { ...run.player };
  run.particles = [];
  // The staged walk runs on a simulated clock (nowMs += 420 per step); clear
  // the transient effect stamps so the first real frame, timed by
  // performance.now(), does not read them as effects from the future.
  run.flashAt = -10000;
  run.bumpAt = -10000;
}

function stageScreenshot(name) {
  if (name === "cover") {
    freshRun(2, 481516);
    walkRouteForShot(0.8);
    run.elapsedMs = 75400;
    spendHint(run);
    run.nowMs = performance.now();
    run.hintUntil = run.nowMs + 60000;
    run.message = run.keysHeld > 0 || run.world.gates.some((gate) => gate.open)
      ? "Gate open — follow the gold thread to the glowing EXIT arch."
      : "Follow the gold thread to the brass key, then unlock the copper gate.";
    run.messageUntil = run.nowMs + 60000;
  } else if (name === "deep") {
    freshRun(5, 90210);
    walkRouteForShot(0.45);
    run.elapsedMs = 187000;
    run.nowMs = performance.now();
    run.message = "Atlas Heart: four moths patrol the dark. Oil is precious here.";
    run.messageUntil = run.nowMs + 60000;
  } else if (name === "finish") {
    freshRun(1, 13579);
    walkRouteForShot(1);
    run.elapsedMs = 96800;
    run.nowMs = performance.now();
    run.particles = [];
  } else if (name === "start") {
    freshRun(0, 24680);
    run.nowMs = performance.now();
  }
}

const shotName = params.get("shot");
if (shotName) stageScreenshot(shotName);

function frame(nowMs) {
  const deltaMs = Math.min(80, nowMs - lastFrameMs);
  lastFrameMs = nowMs;
  run.nowMs = nowMs;

  if (run.started && !run.finished && !shotName) run.elapsedMs += deltaMs;

  const held = input.heldDirection();
  if (held && nowMs - lastStepMs > 155 && !run.finished) {
    run.walkQueue = [];
    tryStep(run, held.dx, held.dy);
    lastStepMs = nowMs;
  }
  if (run.walkQueue.length > 0 && nowMs - lastWalkMs > 135) {
    const next = run.walkQueue.shift();
    tryStep(run, next.x - run.player.x, next.y - run.player.y);
    lastWalkMs = nowMs;
  }

  // Glide the keeper toward its cell so movement answers at once but lands softly.
  const glide = 1 - Math.pow(0.0001, deltaMs / 1000);
  run.visual.x += (run.player.x - run.visual.x) * Math.min(1, glide * 1.6);
  run.visual.y += (run.player.y - run.visual.y) * Math.min(1, glide * 1.6);
  if (Math.abs(run.player.x - run.visual.x) < 0.002) run.visual.x = run.player.x;
  if (Math.abs(run.player.y - run.visual.y) < 0.002) run.visual.y = run.player.y;

  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTopHud(ctx, run);
  drawBoard(ctx, run, nowMs);
  drawSidePanel(ctx, run, nowMs, input.hoverId());
  drawMessageStrip(ctx, run, nowMs);
  drawStartBanner(ctx, run);
  if (run.finished) drawFinishOverlay(ctx, run, depthIndex === DEPTHS.length - 1);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
