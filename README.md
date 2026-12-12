# Lantern Atlas — Chart the Hollow

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gregorionainggolan8-tech/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gregorionainggolan8-tech/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

You are the lantern keeper of the Hollow, a night maze that has never been
mapped. Every corridor your light touches is inked onto the atlas page beside
you, so the map fills in as you explore. Reach the glowing green EXIT arch
before your lantern oil runs dry — every step burns one drop, so a wrong turn
costs more than time.

## How to play

- **Arrow keys / WASD** — walk the corridors (hold to keep walking).
- **Mouse click** — click any corridor and the keeper walks the shortest
  route there; click the panel buttons for Hint, Restart, New maze, Sound.
- **H** — spend 8 oil on a hint: a gold thread shows the route to the exit.
- **R** — restart the depth with the same maze. **N** — a fresh maze.
  **M** — mute. **Enter** — next depth after finishing.

## The six depths

The Hollow deepens from Ember Steps (15×11) to Atlas Heart (29×19). Locked
copper gates block the main route and force a detour for a brass key hidden
off the path. Lantern moths patrol the shortcuts and drink 12 oil on contact.
Dead ends are worth checking: oil flasks refill the lantern and torches widen
your light so the map inks in faster. The exit compass always points home,
but it cannot tell you which wall is in the way. Each run is timed and step-
counted, and the finish page scores your time, steps, charted percent and
remaining oil.

The game is plain static files under `game/` — open `game/index.html` in a
desktop browser and it plays offline, with sounds synthesized in WebAudio.
