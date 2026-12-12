// Everything around the maze: the top HUD (depth, timer, steps, oil,
// charted percent), the atlas minimap that inks in as you explore, the
// exit compass, the tool satchel, the legend and the mouse buttons.

import { DEPTHS, PALETTE } from "./depth-table.js";
import { cellKey } from "./pathfinding.js";
import {
  chartedPercent, compassAngle, formatTime, runScore,
} from "./game-state.js";
import { PANEL, VIEW, drawKeyShape, roundedRect } from "./render-board.js";

export const BUTTONS = [
  { id: "hint", label: "Hint  (H)  −8 oil", x: PANEL.x + 16, y: 596, width: 158, height: 40 },
  { id: "restart", label: "Restart  (R)", x: PANEL.x + 186, y: 596, width: 158, height: 40 },
  { id: "newmaze", label: "New maze  (N)", x: PANEL.x + 16, y: 644, width: 158, height: 40 },
  { id: "sound", label: "Sound  (M)", x: PANEL.x + 186, y: 644, width: 158, height: 40 },
];

export function buttonAt(px, py) {
  return BUTTONS.find((b) =>
    px >= b.x && px <= b.x + b.width && py >= b.y && py <= b.y + b.height) ?? null;
}

function panelBox(ctx, x, y, width, height) {
  roundedRect(ctx, x, y, width, height, 16);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx, text, x, y, size, colour = PALETTE.muted, align = "left", weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

export function drawTopHud(ctx, run) {
  ctx.fillStyle = "#0e1433";
  ctx.fillRect(0, 0, VIEW.width, 76);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(38, 38, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6b4a1f";
  roundedRect(ctx, 30, 26, 16, 24, 4); ctx.fill();
  ctx.fillStyle = "#fff3c4";
  roundedRect(ctx, 34, 31, 8, 14, 3); ctx.fill();
  label(ctx, "LANTERN ATLAS", 66, 30, 27, PALETTE.ink, "left", 900);
  label(ctx, `Depth ${run.depthIndex + 1} of ${DEPTHS.length} · ${run.depth.name}`, 67, 56, 16, PALETTE.muted);

  const stats = [
    ["TIME", formatTime(run.elapsedMs)],
    ["STEPS", String(run.steps)],
    ["CHARTED", `${chartedPercent(run)}%`],
    ["KEYS", String(run.keysHeld)],
  ];
  stats.forEach(([name, value], i) => {
    const x = 470 + i * 128;
    label(ctx, name, x, 24, 13, PALETTE.muted, "center", 800);
    label(ctx, value, x, 52, 30, PALETTE.ink, "center", 900);
  });

  // Oil bar: the price of every wrong turn, always in sight.
  const barX = 1004;
  const barWidth = 252;
  label(ctx, "LANTERN OIL", barX, 22, 13, PALETTE.muted, "left", 800);
  label(ctx, String(run.oil), barX + barWidth, 22, 17, PALETTE.ink, "right", 900);
  roundedRect(ctx, barX, 36, barWidth, 20, 10);
  ctx.fillStyle = "#232b57";
  ctx.fill();
  const fraction = Math.max(0, Math.min(1, run.oil / run.oilMax));
  if (fraction > 0) {
    roundedRect(ctx, barX, 36, Math.max(20, barWidth * fraction), 20, 10);
    ctx.fillStyle = fraction < 0.22 ? PALETTE.danger : fraction < 0.45 ? "#ff9f43" : PALETTE.gold;
    ctx.fill();
  }
  label(ctx, "every step burns 1 oil", barX, 66, 12.5, PALETTE.muted);
}

// The atlas page: unexplored cells are blank parchment-dark, charted cells
// ink in, and the keeper and exit are always pinned so the map is worth
// glancing at even before it is complete.
function drawMinimap(ctx, run) {
  const x = PANEL.x + 16;
  const y = PANEL.y + 44;
  const width = PANEL.width - 32;
  const height = 178;
  label(ctx, "ATLAS — MAP FILLS AS YOU EXPLORE", PANEL.x + 16, PANEL.y + 22, 14, PALETTE.ink, "left", 900);
  roundedRect(ctx, x, y, width, height, 12);
  ctx.fillStyle = "#0d1230";
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();

  const { maze } = run.world;
  const size = Math.min(width / maze.cols, height / maze.rows);
  const ox = x + (width - size * maze.cols) / 2;
  const oy = y + (height - size * maze.rows) / 2;
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      if (!run.charted.has(cellKey(cx, cy))) continue;
      ctx.fillStyle = "#c9a86a";
      ctx.fillRect(ox + cx * size, oy + cy * size, size + 0.4, size + 0.4);
    }
  }
  ctx.strokeStyle = "rgba(20,16,48,0.85)";
  ctx.lineWidth = Math.max(1.4, size * 0.22);
  ctx.beginPath();
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      if (!run.charted.has(cellKey(cx, cy))) continue;
      const cell = maze.cells[cy][cx];
      const px = ox + cx * size;
      const py = oy + cy * size;
      if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + size, py); }
      if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + size); }
      if (cell.walls.s) { ctx.moveTo(px, py + size); ctx.lineTo(px + size, py + size); }
      if (cell.walls.e) { ctx.moveTo(px + size, py); ctx.lineTo(px + size, py + size); }
    }
  }
  ctx.stroke();

  const exitPx = ox + (run.world.exit.x + 0.5) * size;
  const exitPy = oy + (run.world.exit.y + 0.5) * size;
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath(); ctx.arc(exitPx, exitPy, Math.max(5, size * 0.55), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#eafff3";
  ctx.lineWidth = 2;
  ctx.stroke();
  const keeperPx = ox + (run.player.x + 0.5) * size;
  const keeperPy = oy + (run.player.y + 0.5) * size;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(keeperPx, keeperPy, Math.max(4.4, size * 0.48), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#1f7a8c";
  ctx.lineWidth = 2.6;
  ctx.stroke();
  label(ctx, `${chartedPercent(run)}% charted`, x + width - 8, y + height - 14, 14, PALETTE.ink, "right", 900);
}

function drawCompassAndSatchel(ctx, run, nowMs) {
  const cx = PANEL.x + 72;
  const cy = 398;
  label(ctx, "EXIT COMPASS", cx, 334, 13, PALETTE.muted, "center", 800);
  ctx.fillStyle = "#0d1230";
  ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, "N", cx, cy - 34, 14, PALETTE.muted, "center", 900);
  const angle = compassAngle(run) + Math.sin(nowMs / 500) * 0.05;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.lineTo(-8, -9); ctx.lineTo(-2, 0); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.danger;
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();

  const sx = PANEL.x + 140;
  label(ctx, "SATCHEL", sx, 334, 13, PALETTE.muted, "left", 800);
  drawKeyShape(ctx, sx + 16, 366, 1.05);
  label(ctx, `brass keys × ${run.keysHeld}`, sx + 44, 366, 17, PALETTE.ink);
  ctx.fillStyle = PALETTE.flask;
  roundedRect(ctx, sx + 8, 388, 15, 24, 5); ctx.fill();
  const flasksLeft = run.world.flasks.filter((f) => !f.taken).length;
  label(ctx, `oil flasks left × ${flasksLeft}`, sx + 44, 400, 17, PALETTE.ink);
  ctx.fillStyle = "#ff8a3c";
  ctx.beginPath(); ctx.ellipse(sx + 16, 434, 9, 14, 0, 0, Math.PI * 2); ctx.fill();
  label(ctx, `torches lit × ${run.torchesLit}`, sx + 44, 436, 17, PALETTE.ink);
  const gatesLeft = run.world.gates.filter((g) => !g.open).length;
  label(ctx, `locked gates × ${gatesLeft}`, sx + 44, 468, 17, gatesLeft > 0 ? PALETTE.copper : PALETTE.muted);
  ctx.strokeStyle = PALETTE.copper;
  ctx.lineWidth = 3.4;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(sx + 6 + i * 9, 456);
    ctx.lineTo(sx + 6 + i * 9, 480);
    ctx.stroke();
  }
}

function drawLegend(ctx, run) {
  const x = PANEL.x + 16;
  label(ctx, "HOW TO PLAY", x, 504, 13, PALETTE.muted, "left", 800);
  const lines = [
    "Arrows / WASD — walk the corridors",
    "Click a corridor — walk there by mouse",
    "H hint · R restart · N new maze · M sound",
    "Moths steal oil. Gates need brass keys.",
  ];
  lines.forEach((line, i) => label(ctx, line, x, 526 + i * 19, 15, PALETTE.ink));
  void run;
}

export function drawSidePanel(ctx, run, nowMs, hoverId) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height);
  drawMinimap(ctx, run);
  drawCompassAndSatchel(ctx, run, nowMs);
  drawLegend(ctx, run);
  for (const button of BUTTONS) {
    roundedRect(ctx, button.x, button.y, button.width, button.height, 11);
    ctx.fillStyle = hoverId === button.id ? "#2c3a7d" : "#1d2650";
    ctx.fill();
    ctx.strokeStyle = hoverId === button.id ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, button.label, button.x + button.width / 2, button.y + button.height / 2, 16, PALETTE.ink, "center", 800);
  }
}

export function drawMessageStrip(ctx, run, nowMs) {
  const text = nowMs <= run.messageUntil || !run.started
    ? run.message
    : "Find the green EXIT arch. The atlas inks in wherever your light has been.";
  roundedRect(ctx, 20, 682, 864, 32, 10);
  ctx.fillStyle = "#121a42";
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  label(ctx, text, 452, 698, 16.5, PALETTE.ink, "center", 700);
}

export function drawFinishOverlay(ctx, run, isLastDepth) {
  ctx.fillStyle = "rgba(5,8,24,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 340;
  const y = 150;
  const width = 600;
  const height = 420;
  panelBox(ctx, x, y, width, height);
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 3;
  roundedRect(ctx, x, y, width, height, 16);
  ctx.stroke();
  label(ctx, isLastDepth ? "ATLAS COMPLETE!" : "DEPTH CHARTED!", VIEW.width / 2, y + 58, 42, PALETTE.exit, "center", 900);
  label(ctx, `${run.depth.name} — the exit arch glows behind you.`, VIEW.width / 2, y + 102, 18, PALETTE.muted, "center");
  const rows = [
    ["Time", formatTime(run.elapsedMs)],
    ["Steps", `${run.steps}  (shortest route ${run.world.solutionLength})`],
    ["Map charted", `${chartedPercent(run)}%`],
    ["Oil left", String(run.oil)],
    ["Moth bites / hints", `${run.mothHits} / ${run.hintsUsed}`],
    ["Score", String(runScore(run))],
  ];
  rows.forEach(([name, value], i) => {
    label(ctx, name, x + 90, y + 152 + i * 38, 19, PALETTE.muted);
    label(ctx, value, x + width - 90, y + 152 + i * 38, 21, PALETTE.ink, "right", 900);
  });
  label(
    ctx,
    isLastDepth ? "Press Enter to chart a fresh atlas from Depth 1." : "Press Enter or click for the next depth.",
    VIEW.width / 2, y + height - 34, 18, PALETTE.gold, "center", 800,
  );
}

export function drawStartBanner(ctx, run) {
  if (run.started || run.finished) return;
  const x = 190;
  const y = 300;
  ctx.fillStyle = "rgba(10,14,38,0.88)";
  roundedRect(ctx, x, y, 540, 128, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  label(ctx, `Depth ${run.depthIndex + 1}: ${run.depth.name}`, x + 270, y + 36, 27, PALETTE.ink, "center", 900);
  label(ctx, run.depth.lesson, x + 270, y + 70, 16.5, PALETTE.muted, "center");
  label(ctx, "Walk with arrows / WASD, or click a corridor.", x + 270, y + 100, 16.5, PALETTE.gold, "center", 800);
}
