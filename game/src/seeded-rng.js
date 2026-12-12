// Deterministic pseudo-random numbers: the same seed always grows the same
// maze, which keeps screenshots reproducible and lets players retry a depth.

export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function rngInt(rng, bound) {
  return Math.floor(rng() * bound);
}

export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = rngInt(rng, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pick(rng, items) {
  return items[rngInt(rng, items.length)];
}

// A fresh seed for the "new maze" button, mixed from the clock so two
// presses in the same second still grow different mazes.
export function freshSeed(counter) {
  return (Date.now() ^ (counter * 2654435761)) >>> 0;
}
