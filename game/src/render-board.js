// Draws the maze itself: night corridors, inked-in charted floors, the
// keeper's lantern glow, keys, gates, flasks, moths and the green exit
// arch. Unexplored corridors stay visible but dim, so the maze always
// reads at a glance while the bright charted trail shows where you have been.

import { PALETTE } from "./depth-table.js";
import { cellKey } from "./pathfinding.js";
import { effectiveRadius } from "./game-state.js";

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 20, y: 90, width: 864, height: 584 };
export const PANEL = { x: 900, y: 90, width: 360, height: 584 };

export function cellSize(run) {
  return Math.min(
    BOARD.width / run.world.maze.cols,
    BOARD.height / run.world.maze.rows,
  );
}

export function boardOrigin(run) {
  const size = cellSize(run);
  return {
    x: BOARD.x + (BOARD.width - size * run.world.maze.cols) / 2,
    y: BOARD.y + (BOARD.height - size * run.world.maze.rows) / 2,
    size,
  };
}

export function cellCenter(run, x, y) {
  const origin = boardOrigin(run);
  return {
    x: origin.x + (x + 0.5) * origin.size,
    y: origin.y + (y + 0.5) * origin.size,
    size: origin.size,
  };
}

export function pixelToCell(run, px, py) {
  const origin = boardOrigin(run);
  const x = Math.floor((px - origin.x) / origin.size);
  const y = Math.floor((py - origin.y) / origin.size);
  if (x < 0 || y < 0 || x >= run.world.maze.cols || y >= run.world.maze.rows) return null;
  return { x, y };
}

export function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawFloors(ctx, run, nowMs) {
  const { maze } = run.world;
  const origin = boardOrigin(run);
  const size = origin.size;
  const radius = effectiveRadius(run);
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const px = origin.x + x * size;
      const py = origin.y + y * size;
      const charted = run.charted.has(cellKey(x, y));
      const dx = x - run.visual.x;
      const dy = y - run.visual.y;
      const lit = Math.sqrt(dx * dx + dy * dy) <= radius;
      ctx.fillStyle = lit ? PALETTE.floorLit : charted ? PALETTE.floorSeen : PALETTE.floorDark;
      ctx.fillRect(px, py, size + 0.5, size + 0.5);
      if (charted && (x + y) % 2 === 0) {
        ctx.fillStyle = "rgba(90,64,20,0.10)";
        ctx.fillRect(px, py, size + 0.5, size + 0.5);
      }
    }
  }
  // The walked trail: small ink dots so backtracking reads instantly.
  ctx.fillStyle = "rgba(70,44,10,0.55)";
  for (const step of run.trail) {
    const c = cellCenter(run, step.x, step.y);
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(2, size * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  void nowMs;
}

function drawWalls(ctx, run) {
  const { maze } = run.world;
  const origin = boardOrigin(run);
  const size = origin.size;
  ctx.lineCap = "round";
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? PALETTE.wall : PALETTE.wallTop;
    ctx.lineWidth = pass === 0 ? Math.max(5, size * 0.24) : Math.max(2, size * 0.09);
    const lift = pass === 0 ? 0 : -size * 0.055;
    ctx.beginPath();
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const cell = maze.cells[y][x];
        const px = origin.x + x * size;
        const py = origin.y + y * size;
        if (cell.walls.n) { ctx.moveTo(px, py + lift); ctx.lineTo(px + size, py + lift); }
        if (cell.walls.w) { ctx.moveTo(px, py + lift); ctx.lineTo(px, py + size + lift); }
        if (y === maze.rows - 1 && cell.walls.s) { ctx.moveTo(px, py + size + lift); ctx.lineTo(px + size, py + size + lift); }
        if (x === maze.cols - 1 && cell.walls.e) { ctx.moveTo(px + size, py + lift); ctx.lineTo(px + size, py + size + lift); }
      }
    }
    ctx.stroke();
  }
}

function drawHintThread(ctx, run, nowMs) {
  if (!run.hintPath || nowMs > run.hintUntil) return;
  const fade = Math.min(1, (run.hintUntil - nowMs) / 900);
  ctx.save();
  ctx.globalAlpha = 0.9 * fade;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.setLineDash([2, 11]);
  ctx.lineCap = "round";
  ctx.beginPath();
  run.hintPath.forEach((step, i) => {
    const c = cellCenter(run, step.x, step.y);
    if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
  });
  ctx.stroke();
  ctx.restore();
}

export function drawKeyShape(ctx, cx, cy, scale, colour = PALETTE.gold) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = 3.4 * scale;
  ctx.beginPath();
  ctx.arc(cx - 6 * scale, cy, 6 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 13 * scale, cy);
  ctx.moveTo(cx + 9 * scale, cy);
  ctx.lineTo(cx + 9 * scale, cy + 6 * scale);
  ctx.moveTo(cx + 13 * scale, cy);
  ctx.lineTo(cx + 13 * scale, cy + 7 * scale);
  ctx.stroke();
  ctx.restore();
}

function drawPickups(ctx, run, nowMs) {
  const bob = Math.sin(nowMs / 280) * 2.2;
  for (const key of run.world.keys) {
    if (key.taken) continue;
    const c = cellCenter(run, key.x, key.y);
    ctx.fillStyle = "rgba(255,201,60,0.28)";
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, c.size * 0.42, 0, Math.PI * 2); ctx.fill();
    drawKeyShape(ctx, c.x, c.y + bob, Math.max(0.7, c.size / 34));
  }
  for (const flask of run.world.flasks) {
    if (flask.taken) continue;
    const c = cellCenter(run, flask.x, flask.y);
    const s = c.size;
    ctx.fillStyle = PALETTE.flask;
    roundedRect(ctx, c.x - s * 0.16, c.y - s * 0.24 + bob, s * 0.32, s * 0.48, s * 0.12);
    ctx.fill();
    ctx.fillStyle = "#dff7ff";
    ctx.fillRect(c.x - s * 0.07, c.y - s * 0.36 + bob, s * 0.14, s * 0.14);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath(); ctx.arc(c.x - s * 0.05, c.y - s * 0.05 + bob, s * 0.06, 0, Math.PI * 2); ctx.fill();
  }
  for (const torch of run.world.torches) {
    if (torch.taken) continue;
    const c = cellCenter(run, torch.x, torch.y);
    const s = c.size;
    const flicker = 1 + Math.sin(nowMs / 90 + torch.x) * 0.14;
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineWidth = Math.max(3, s * 0.13);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + s * 0.34);
    ctx.lineTo(c.x, c.y - s * 0.05);
    ctx.stroke();
    ctx.fillStyle = "#ff8a3c";
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - s * 0.2, s * 0.17 * flicker, s * 0.27 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd23c";
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - s * 0.16, s * 0.09, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGates(ctx, run) {
  for (const gate of run.world.gates) {
    const c = cellCenter(run, gate.x, gate.y);
    const s = c.size;
    if (gate.open) {
      ctx.strokeStyle = "rgba(255,138,92,0.5)";
      ctx.lineWidth = 3;
      ctx.strokeRect(c.x - s * 0.4, c.y - s * 0.4, s * 0.8, s * 0.8);
      continue;
    }
    ctx.fillStyle = "#5a2d1a";
    roundedRect(ctx, c.x - s * 0.44, c.y - s * 0.44, s * 0.88, s * 0.88, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.copper;
    ctx.lineWidth = Math.max(3, s * 0.11);
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * s * 0.26, c.y - s * 0.4);
      ctx.lineTo(c.x + i * s * 0.26, c.y + s * 0.4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(c.x - s * 0.42, c.y);
    ctx.lineTo(c.x + s * 0.42, c.y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5a2d1a";
    ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.03, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(c.x - s * 0.025, c.y, s * 0.05, s * 0.09);
  }
}

function drawExit(ctx, run, nowMs) {
  const { exit } = run.world;
  const c = cellCenter(run, exit.x, exit.y);
  const s = c.size;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs / 320);
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * (1.5 + pulse * 0.5));
  glow.addColorStop(0, "rgba(47,224,138,0.75)");
  glow.addColorStop(1, "rgba(47,224,138,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(c.x, c.y, s * 2, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = PALETTE.exitDark;
  roundedRect(ctx, c.x - s * 0.4, c.y - s * 0.44, s * 0.8, s * 0.88, s * 0.34);
  ctx.fill();
  ctx.fillStyle = PALETTE.exit;
  roundedRect(ctx, c.x - s * 0.3, c.y - s * 0.36, s * 0.6, s * 0.8, s * 0.26);
  ctx.fill();
  ctx.fillStyle = "#eafff3";
  roundedRect(ctx, c.x - s * 0.18, c.y - s * 0.26, s * 0.36, s * 0.7, s * 0.18);
  ctx.fill();
  // Flag so the goal reads even when the maze is shrunk to a thumbnail.
  ctx.strokeStyle = "#eafff3";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - s * 0.4);
  ctx.lineTo(c.x, c.y - s * 0.95);
  ctx.stroke();
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - s * 0.95);
  ctx.lineTo(c.x + s * 0.52, c.y - s * 0.8);
  ctx.lineTo(c.x, c.y - s * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#06351d";
  ctx.font = `900 ${Math.max(10, s * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", c.x, c.y + s * 0.08);
}

function drawMoths(ctx, run, nowMs) {
  for (const moth of run.world.moths) {
    const c = cellCenter(run, moth.x, moth.y);
    const s = c.size;
    const flap = Math.sin(nowMs / 70 + moth.flap) * 0.5;
    const hover = Math.sin(nowMs / 240 + moth.flap) * s * 0.07;
    ctx.save();
    ctx.translate(c.x, c.y + hover);
    ctx.fillStyle = "rgba(255,93,162,0.85)";
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * (0.5 + flap * 0.45));
      ctx.beginPath();
      ctx.ellipse(side * s * 0.24, -s * 0.05, s * 0.26, s * 0.13, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#3d1030";
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.11, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe3f0";
    ctx.beginPath(); ctx.arc(-s * 0.05, -s * 0.16, s * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.05, -s * 0.16, s * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawKeeper(ctx, run, nowMs) {
  const origin = boardOrigin(run);
  const size = origin.size;
  let px = origin.x + (run.visual.x + 0.5) * size;
  let py = origin.y + (run.visual.y + 0.5) * size;
  const bumpAge = nowMs - run.bumpAt;
  if (bumpAge >= 0 && bumpAge < 180) {
    const shove = Math.sin((bumpAge / 180) * Math.PI) * size * 0.16;
    px += run.bumpDir.dx * shove;
    py += run.bumpDir.dy * shove;
  }
  const radius = effectiveRadius(run) * size;
  const glow = ctx.createRadialGradient(px, py, 4, px, py, radius);
  glow.addColorStop(0, run.oil > 0 ? "rgba(255,190,80,0.42)" : "rgba(160,170,220,0.20)");
  glow.addColorStop(1, "rgba(255,190,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI * 2); ctx.fill();

  const s = size;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.36, s * 0.3, s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = "#1f7a8c";
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.42);
  ctx.quadraticCurveTo(px + s * 0.38, py - s * 0.1, px + s * 0.3, py + s * 0.38);
  ctx.lineTo(px - s * 0.3, py + s * 0.38);
  ctx.quadraticCurveTo(px - s * 0.38, py - s * 0.1, px, py - s * 0.42);
  ctx.fill();
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(px, py - s * 0.24, s * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#14505e";
  ctx.beginPath(); ctx.arc(px, py - s * 0.33, s * 0.23, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#20304a";
  const lookX = run.facing.dx * s * 0.05;
  const lookY = run.facing.dy * s * 0.04;
  ctx.beginPath(); ctx.arc(px - s * 0.07 + lookX, py - s * 0.24 + lookY, s * 0.032, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + s * 0.07 + lookX, py - s * 0.24 + lookY, s * 0.032, 0, Math.PI * 2); ctx.fill();
  // Lantern held toward the facing direction.
  const lx = px + run.facing.dx * s * 0.34 + s * 0.2;
  const ly = py + run.facing.dy * s * 0.2 + s * 0.08;
  ctx.strokeStyle = "#6b4a1f";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + s * 0.16, py + s * 0.05); ctx.lineTo(lx, ly - s * 0.16); ctx.stroke();
  ctx.fillStyle = run.oil > 0 ? "#ffd23c" : "#5a6278";
  roundedRect(ctx, lx - s * 0.13, ly - s * 0.16, s * 0.26, s * 0.34, 4);
  ctx.fill();
  ctx.strokeStyle = "#6b4a1f";
  ctx.lineWidth = 2.4;
  roundedRect(ctx, lx - s * 0.13, ly - s * 0.16, s * 0.26, s * 0.34, 4);
  ctx.stroke();
}

function drawParticles(ctx, run, nowMs) {
  run.particles = run.particles.filter((p) => nowMs - p.born < p.life);
  for (const p of run.particles) {
    const age = nowMs - p.born;
    const c = cellCenter(run, p.x + p.vx * age * 0.06, p.y + p.vy * age * 0.06 + age * age * 0.0000012);
    ctx.save();
    ctx.globalAlpha = 1 - age / p.life;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(2.4, c.size * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawBoard(ctx, run, nowMs) {
  ctx.save();
  roundedRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 18);
  ctx.fillStyle = "#101736";
  ctx.fill();
  ctx.clip();
  drawFloors(ctx, run, nowMs);
  drawHintThread(ctx, run, nowMs);
  drawGates(ctx, run);
  drawPickups(ctx, run, nowMs);
  drawExit(ctx, run, nowMs);
  drawWalls(ctx, run);
  drawMoths(ctx, run, nowMs);
  drawKeeper(ctx, run, nowMs);
  drawParticles(ctx, run, nowMs);
  const flashAge = nowMs - run.flashAt;
  // Guard the lower bound too: screenshot staging mixes a simulated clock
  // with performance.now(), and a negative age would push the alpha past 1
  // and paint the whole board solid pink.
  if (flashAge >= 0 && flashAge < 260) {
    ctx.fillStyle = `rgba(255,93,162,${0.22 * (1 - flashAge / 260)})`;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundedRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 18);
  ctx.stroke();
}
