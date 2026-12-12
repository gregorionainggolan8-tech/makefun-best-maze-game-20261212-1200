// Lantern Atlas hand-in program.
//
// Copies the playable game and its screenshots from this repository into the
// output directory, then asks the vendored make.fun library to describe them
// in dossier.json. The copy is a plain recursive walk so the output bytes are
// identical on every run: no timestamps, no absolute paths, no randomness.

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Start from a clean slate so a stale file from an earlier run can never
// sneak into the hand-in and break the byte-for-byte dossier comparison.
for (const part of ["game", "screenshots"]) {
  rmSync(join(outputDir, part), { recursive: true, force: true });
}
rmSync(join(outputDir, "dossier.json"), { force: true });
mkdirSync(outputDir, { recursive: true });

cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), {
  recursive: true,
});

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(
  `Lantern Atlas handed in: game/ + screenshots/ copied, dossier.json is ${dossier.length} bytes.`,
);
