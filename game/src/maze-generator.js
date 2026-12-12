// Grows one depth of the Hollow: a recursive-backtracker maze, lightly
// braided so shortcuts exist, then dressed with an exit at the far end of
// the longest walk, locked gates on the solution route, and the keys,
// oil flasks, torches and moths that make detours worth taking.

import { makeRng, pick, shuffled } from "./seeded-rng.js";
import {
  DIRECTIONS, cellKey, farthestCell, floodDistances, inBounds, shortestPath,
} from "./pathfinding.js";

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    const row = [];
    for (let x = 0; x < cols; x += 1) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
    }
    cells.push(row);
  }
  return cells;
}

function carvePassages(maze, rng) {
  const visited = new Set([cellKey(0, maze.rows - 1)]);
  const stack = [{ x: 0, y: maze.rows - 1 }];
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRECTIONS.filter((dir) => {
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      return inBounds(maze, nx, ny) && !visited.has(cellKey(nx, ny));
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = pick(rng, options);
    const nx = here.x + dir.dx;
    const ny = here.y + dir.dy;
    maze.cells[here.y][here.x].walls[dir.wall] = false;
    maze.cells[ny][nx].walls[dir.opposite] = false;
    visited.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
}

// Knocking through a few extra walls turns some dead ends into loops, so a
// moth can be dodged and a wrong turn sometimes becomes a shortcut.
function braidLoops(maze, rng, braid) {
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const cell = maze.cells[y][x];
      const degree = DIRECTIONS.filter((d) => !cell.walls[d.wall]).length;
      if (degree > 1 || rng() > braid) continue;
      const closed = DIRECTIONS.filter((d) =>
        cell.walls[d.wall] && inBounds(maze, x + d.dx, y + d.dy));
      if (closed.length === 0) continue;
      const dir = pick(rng, closed);
      cell.walls[dir.wall] = false;
      maze.cells[y + dir.dy][x + dir.dx].walls[dir.opposite] = false;
    }
  }
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const cell = maze.cells[y][x];
      const degree = DIRECTIONS.filter((d) => !cell.walls[d.wall]).length;
      if (degree === 1) ends.push({ x, y });
    }
  }
  return ends;
}

// Gates sit on the solution route so they cannot be walked around for free;
// each key hides in a dead end reachable before its gate, so the depth is
// always solvable in order: key first, then the gate it opens.
function placeGatesAndKeys(maze, rng, gateCount, start, exit, taken) {
  const gates = [];
  const keys = [];
  if (gateCount === 0) return { gates, keys };
  const route = shortestPath(maze, start, exit);
  const fractions = gateCount === 1 ? [0.55] : [0.38, 0.72];
  const blockedSoFar = new Set();
  for (const fraction of fractions) {
    const at = Math.min(route.length - 2, Math.max(2, Math.floor(route.length * fraction)));
    let gateCell = route[at];
    let guard = 0;
    while ((taken.has(cellKey(gateCell.x, gateCell.y)) || blockedSoFar.has(cellKey(gateCell.x, gateCell.y))) && guard < route.length) {
      gateCell = route[Math.min(route.length - 2, at + guard + 1)];
      guard += 1;
    }
    const gate = { x: gateCell.x, y: gateCell.y, open: false };
    gates.push(gate);
    taken.add(cellKey(gate.x, gate.y));

    const reachable = floodDistances(maze, start, new Set([...blockedSoFar, cellKey(gate.x, gate.y)])).dist;
    const hidingSpots = shuffled(rng, deadEnds(maze)).filter((spot) => {
      const key = cellKey(spot.x, spot.y);
      return reachable.has(key) && !taken.has(key) && reachable.get(key) > 4;
    });
    const spot = hidingSpots[0] ?? route[Math.max(1, at - 3)];
    keys.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(cellKey(spot.x, spot.y));
    blockedSoFar.add(cellKey(gate.x, gate.y));
  }
  return { gates, keys };
}

function scatterPickups(maze, rng, count, start, taken, minDistance) {
  const { dist } = floodDistances(maze, start);
  const spots = shuffled(rng, deadEnds(maze)).concat(
    shuffled(rng, maze.cells.flat().map((c) => ({ x: c.x, y: c.y }))),
  );
  const placed = [];
  for (const spot of spots) {
    if (placed.length >= count) break;
    const key = cellKey(spot.x, spot.y);
    if (taken.has(key)) continue;
    if ((dist.get(key) ?? 0) < minDistance) continue;
    if (placed.some((p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) < 4)) continue;
    placed.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(key);
  }
  return placed;
}

export function generateDepth(depth, seed) {
  const rng = makeRng(seed);
  const maze = { cols: depth.cols, rows: depth.rows, cells: blankCells(depth.cols, depth.rows) };
  carvePassages(maze, rng);
  braidLoops(maze, rng, depth.braid);

  const start = { x: 0, y: depth.rows - 1 };
  const exit = farthestCell(maze, start).cell;
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);

  const { gates, keys } = placeGatesAndKeys(maze, rng, depth.gates, start, exit, taken);
  const flasks = scatterPickups(maze, rng, depth.flasks, start, taken, 5);
  const torches = scatterPickups(maze, rng, depth.torches, start, taken, 8);

  const { dist } = floodDistances(maze, start);
  const mothSpawns = shuffled(rng, maze.cells.flat().map((c) => ({ x: c.x, y: c.y })))
    .filter((spot) => (dist.get(cellKey(spot.x, spot.y)) ?? 0) > depth.cols * 0.7
      && !taken.has(cellKey(spot.x, spot.y)))
    .slice(0, depth.moths)
    .map((spot) => ({ x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y, flap: rng() * 6.28 }));

  const solution = shortestPath(maze, start, exit);
  // Budget for the route plus each key detour, then tighten by depth: a
  // careful keeper finishes lit, a wandering one feels the flame shrink.
  const oilBudget = Math.round(solution.length * depth.oilSlack) + gates.length * 42 + 24;

  return {
    maze, start, exit, gates, keys, flasks, torches, moths: mothSpawns,
    solutionLength: solution.length, oilBudget, seed,
  };
}
