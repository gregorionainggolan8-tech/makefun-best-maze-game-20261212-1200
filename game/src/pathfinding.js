// Breadth-first search over maze cells. One helper answers every routing
// question in the game: is the exit reachable, where does a click walk to,
// which cells can hold a key, and what does a hint draw.

export const DIRECTIONS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function openNeighbours(maze, x, y, blocked = null) {
  const cell = maze.cells[y][x];
  const result = [];
  for (const dir of DIRECTIONS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(cellKey(nx, ny))) continue;
    result.push({ x: nx, y: ny, dir });
  }
  return result;
}

// Returns a Map of cellKey -> distance, plus parent pointers for path rebuilds.
export function floodDistances(maze, start, blocked = null) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const parent = new Map();
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const hereDist = dist.get(cellKey(here.x, here.y));
    for (const next of openNeighbours(maze, here.x, here.y, blocked)) {
      const key = cellKey(next.x, next.y);
      if (dist.has(key)) continue;
      dist.set(key, hereDist + 1);
      parent.set(key, here);
      queue.push(next);
    }
  }
  return { dist, parent };
}

export function shortestPath(maze, start, goal, blocked = null) {
  if (start.x === goal.x && start.y === goal.y) return [{ ...start }];
  const { dist, parent } = floodDistances(maze, start, blocked);
  const goalKey = cellKey(goal.x, goal.y);
  if (!dist.has(goalKey)) return null;
  const path = [{ x: goal.x, y: goal.y }];
  let cursor = goalKey;
  while (parent.has(cursor)) {
    const prev = parent.get(cursor);
    path.push({ x: prev.x, y: prev.y });
    cursor = cellKey(prev.x, prev.y);
  }
  return path.reverse();
}

// The exit sits at the far end of the longest walk from the start, so the
// route crosses most of the maze instead of ending in a nearby corner.
export function farthestCell(maze, start, blocked = null) {
  const { dist } = floodDistances(maze, start, blocked);
  let best = { x: start.x, y: start.y };
  let bestDist = -1;
  for (const [key, d] of dist) {
    if (d <= bestDist) continue;
    const [x, y] = key.split(",").map(Number);
    best = { x, y };
    bestDist = d;
  }
  return { cell: best, distance: bestDist };
}
