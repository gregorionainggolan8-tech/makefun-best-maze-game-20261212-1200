// The run itself: where the keeper stands, what the lantern has charted,
// how much oil is left, and what happens on every step. Rendering reads
// this state; input mutates it only through the functions below.

import { DEPTHS } from "./depth-table.js";
import { generateDepth } from "./maze-generator.js";
import { cellKey, openNeighbours, shortestPath } from "./pathfinding.js";
import { makeRng, pick } from "./seeded-rng.js";
import { sfx } from "./audio-synth.js";

export const HINT_OIL_COST = 8;
export const MOTH_OIL_COST = 12;
export const FLASK_OIL = 26;

export function createRun(depthIndex, seed) {
  const depth = DEPTHS[depthIndex];
  const world = generateDepth(depth, seed + depthIndex * 7919);
  const run = {
    depthIndex,
    depth,
    seed,
    world,
    player: { x: world.start.x, y: world.start.y },
    visual: { x: world.start.x, y: world.start.y },
    facing: { dx: 1, dy: 0 },
    charted: new Set(),
    trail: [],
    steps: 0,
    elapsedMs: 0,
    started: false,
    finished: false,
    oil: world.oilBudget,
    oilMax: world.oilBudget,
    keysHeld: 0,
    lightRadius: 2.2,
    torchesLit: 0,
    mothHits: 0,
    hintsUsed: 0,
    message: depth.lesson,
    messageUntil: 0,
    hintPath: null,
    hintUntil: 0,
    bumpAt: 0,
    bumpDir: { dx: 0, dy: 0 },
    flashAt: 0,
    particles: [],
    walkQueue: [],
    mothRng: makeRng(seed ^ 0x51ab),
    nowMs: 0,
  };
  chartAround(run);
  return run;
}

export function chartedPercent(run) {
  const total = run.world.maze.cols * run.world.maze.rows;
  return Math.round((run.charted.size / total) * 100);
}

export function effectiveRadius(run) {
  return run.oil > 0 ? run.lightRadius : 1.15;
}

// The map fills as you go: every cell inside the lantern light is inked
// onto the atlas, permanently, even after you walk away from it.
export function chartAround(run) {
  const radius = effectiveRadius(run);
  const { cols, rows } = run.world.maze;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const dx = x - run.player.x;
      const dy = y - run.player.y;
      if (dx * dx + dy * dy <= radius * radius) run.charted.add(cellKey(x, y));
    }
  }
}

function say(run, text, holdMs = 3400) {
  run.message = text;
  run.messageUntil = run.nowMs + holdMs;
}

function burst(run, x, y, colour, count = 14) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    run.particles.push({
      x, y,
      vx: Math.cos(angle) * (0.02 + (i % 5) * 0.008),
      vy: Math.sin(angle) * (0.02 + (i % 5) * 0.008) - 0.015,
      born: run.nowMs, life: 620, colour,
    });
  }
}

function closedGateAt(run, x, y) {
  return run.world.gates.find((gate) => !gate.open && gate.x === x && gate.y === y);
}

export function blockedCells(run, { gatePassableWithKey = false } = {}) {
  const blocked = new Set();
  for (const gate of run.world.gates) {
    if (gate.open) continue;
    if (gatePassableWithKey && run.keysHeld > 0) continue;
    blocked.add(cellKey(gate.x, gate.y));
  }
  return blocked;
}

function collectAt(run) {
  const { x, y } = run.player;
  for (const key of run.world.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      run.keysHeld += 1;
      say(run, "Brass key in hand. A copper gate will open for it.");
      burst(run, x, y, "#ffc93c");
      sfx.key();
    }
  }
  for (const flask of run.world.flasks) {
    if (!flask.taken && flask.x === x && flask.y === y) {
      flask.taken = true;
      run.oil = Math.min(run.oilMax + FLASK_OIL, run.oil + FLASK_OIL);
      say(run, `Oil flask: +${FLASK_OIL} lantern oil. Dead ends pay.`);
      burst(run, x, y, "#53d8fb");
      sfx.flask();
    }
  }
  for (const torch of run.world.torches) {
    if (!torch.taken && torch.x === x && torch.y === y) {
      torch.taken = true;
      run.torchesLit += 1;
      run.lightRadius += 0.7;
      say(run, "Torch lit: your light reaches further, the map fills faster.");
      burst(run, x, y, "#ff8a5c", 18);
      sfx.torch();
    }
  }
}

function mothsDrift(run) {
  for (const moth of run.world.moths) {
    const options = openNeighbours(run.world.maze, moth.x, moth.y, blockedCells(run));
    if (options.length === 0) continue;
    const toward = options.filter((o) =>
      Math.abs(o.x - run.player.x) + Math.abs(o.y - run.player.y)
      < Math.abs(moth.x - run.player.x) + Math.abs(moth.y - run.player.y));
    const step = toward.length > 0 && run.mothRng() < 0.45
      ? pick(run.mothRng, toward)
      : pick(run.mothRng, options);
    moth.x = step.x;
    moth.y = step.y;
    if (moth.x === run.player.x && moth.y === run.player.y) {
      run.mothHits += 1;
      run.oil = Math.max(0, run.oil - MOTH_OIL_COST);
      run.flashAt = run.nowMs;
      moth.x = moth.homeX;
      moth.y = moth.homeY;
      say(run, `A lantern moth drank ${MOTH_OIL_COST} oil and fled home!`);
      burst(run, run.player.x, run.player.y, "#ff5da2", 18);
      sfx.moth();
    }
  }
}

// One attempted step. Returns true when the keeper actually moved, so the
// input layer knows whether to keep an auto-walk queue going.
export function tryStep(run, dx, dy) {
  if (run.finished) return false;
  run.facing = { dx, dy };
  const nx = run.player.x + dx;
  const ny = run.player.y + dy;
  const cell = run.world.maze.cells[run.player.y][run.player.x];
  const wall = dx === 1 ? "e" : dx === -1 ? "w" : dy === 1 ? "s" : "n";
  if (cell.walls[wall]) {
    run.bumpAt = run.nowMs;
    run.bumpDir = { dx, dy };
    run.walkQueue = [];
    sfx.bump();
    return false;
  }
  const gate = closedGateAt(run, nx, ny);
  if (gate) {
    if (run.keysHeld === 0) {
      run.bumpAt = run.nowMs;
      run.bumpDir = { dx, dy };
      run.walkQueue = [];
      say(run, "Locked copper gate. Find a brass key off the main route.");
      sfx.bump();
      return false;
    }
    run.keysHeld -= 1;
    gate.open = true;
    say(run, "The brass key turns. The copper gate swings open.");
    burst(run, nx, ny, "#ff8a5c", 20);
    sfx.gate();
  }

  run.started = true;
  run.trail.push({ x: run.player.x, y: run.player.y });
  if (run.trail.length > 400) run.trail.shift();
  run.player = { x: nx, y: ny };
  run.steps += 1;
  run.oil = Math.max(0, run.oil - 1);
  if (run.oil === 0) say(run, "The lantern is out. You can still feel your way — slowly, in the dark.");
  chartAround(run);
  collectAt(run);
  sfx.step();

  if (nx === run.world.exit.x && ny === run.world.exit.y) {
    run.finished = true;
    run.walkQueue = [];
    burst(run, nx, ny, "#2fe08a", 42);
    burst(run, nx, ny, "#ffc93c", 30);
    sfx.finish();
    return true;
  }
  mothsDrift(run);
  return true;
}

// Mouse play: click any corridor and the keeper walks the shortest known
// route there, one visible step at a time. Clicking a wall does nothing.
export function queueWalkTo(run, target) {
  if (run.finished) return false;
  const path = shortestPath(
    run.world.maze, run.player, target,
    blockedCells(run, { gatePassableWithKey: true }),
  );
  if (!path || path.length < 2) return false;
  run.walkQueue = path.slice(1);
  return true;
}

export function spendHint(run) {
  if (run.finished) return false;
  let path = shortestPath(
    run.world.maze, run.player, run.world.exit,
    blockedCells(run, { gatePassableWithKey: true }),
  );
  let goalName = "the EXIT arch";
  if (!path) {
    // A locked gate blocks the exit route, so the thread leads to the key
    // that opens it instead — the hint always points at the next real goal.
    const key = run.world.keys.find((candidate) => !candidate.taken);
    if (key) {
      path = shortestPath(run.world.maze, run.player, key, blockedCells(run));
      goalName = "the brass key";
    }
  }
  if (!path) {
    say(run, "The atlas is silent here. Keep charting and try again.");
    return false;
  }
  run.oil = Math.max(0, run.oil - HINT_OIL_COST);
  run.hintsUsed += 1;
  run.hintPath = path;
  run.hintUntil = run.nowMs + 3600;
  say(run, `The atlas whispers the route to ${goalName} for ${HINT_OIL_COST} oil. Follow the gold thread.`);
  sfx.hint();
  return true;
}

export function compassAngle(run) {
  return Math.atan2(
    run.world.exit.y - run.player.y,
    run.world.exit.x - run.player.x,
  );
}

export function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function runScore(run) {
  const oilBonus = run.oil * 4;
  const chartBonus = chartedPercent(run) * 6;
  const timePenalty = Math.floor(run.elapsedMs / 1000) * 2;
  const stepPenalty = Math.max(0, run.steps - run.world.solutionLength) * 3;
  return Math.max(0, 1000 + oilBonus + chartBonus - timePenalty - stepPenalty);
}
