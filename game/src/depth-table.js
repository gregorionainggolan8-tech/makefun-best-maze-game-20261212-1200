// The six depths of the Hollow. Each one is bigger for a reason: locked
// gates force a detour for a key, lantern moths patrol the shortcuts, and
// the oil budget tightens so a wrong turn is felt in the lantern flame.
// oilSlack multiplies the shortest route; key detours get their own allowance.

export const DEPTHS = [
  {
    name: "Ember Steps",
    cols: 15, rows: 11, braid: 0.10, gates: 0, moths: 0,
    flasks: 3, torches: 1, oilSlack: 1.6,
    lesson: "Chart the map. Reach the green exit arch.",
  },
  {
    name: "Copper Gate",
    cols: 17, rows: 13, braid: 0.08, gates: 1, moths: 1,
    flasks: 4, torches: 1, oilSlack: 1.52,
    lesson: "A brass key waits off the main route. Moths drink oil.",
  },
  {
    name: "Moth Hollow",
    cols: 19, rows: 13, braid: 0.07, gates: 1, moths: 2,
    flasks: 5, torches: 2, oilSlack: 1.46,
    lesson: "Torches widen your light. Dead ends hide oil flasks.",
  },
  {
    name: "Twin Locks",
    cols: 21, rows: 15, braid: 0.06, gates: 2, moths: 2,
    flasks: 6, torches: 2, oilSlack: 1.4,
    lesson: "Two gates, two keys, one thinning flame.",
  },
  {
    name: "The Long Dark",
    cols: 25, rows: 17, braid: 0.05, gates: 2, moths: 3,
    flasks: 7, torches: 2, oilSlack: 1.34,
    lesson: "Trust the compass. Spend hints only when lost.",
  },
  {
    name: "Atlas Heart",
    cols: 29, rows: 19, braid: 0.04, gates: 2, moths: 4,
    flasks: 8, torches: 3, oilSlack: 1.28,
    lesson: "The last page of the atlas. Chart it all.",
  },
];

export const PALETTE = {
  night: "#0b1026",
  panel: "#151b3d",
  panelEdge: "#2c3568",
  ink: "#f4ead2",
  muted: "#a9b2d8",
  wall: "#4a3f78",
  wallTop: "#7a6bc0",
  floorDark: "#1a2148",
  floorLit: "#e8cf9a",
  floorSeen: "#8f7f5e",
  exit: "#2fe08a",
  exitDark: "#0d6b40",
  gold: "#ffc93c",
  copper: "#ff8a5c",
  flask: "#53d8fb",
  moth: "#ff5da2",
  danger: "#ff5d5d",
};
