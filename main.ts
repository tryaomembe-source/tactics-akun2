// Aurelion Tactics — Ember Crown: submission entrypoint.
// Copies the playable game and its screenshots into the output directory
// and writes dossier.json describing the entry for the judges.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });

for (const folder of ["game", "screenshots"]) {
  const src = join(root, folder);
  if (existsSync(src)) {
    cpSync(src, join(outDir, folder), { recursive: true });
  }
}

const screenshots = existsSync(join(root, "screenshots"))
  ? readdirSync(join(root, "screenshots"))
      .filter((name) => /\.(png|jpe?g)$/i.test(name))
      .sort()
      .map((name) => `screenshots/${name}`)
  : [];

// The vendored dossier builder scans game/ + screenshots/ under the repo
// root and returns the dossier document as UTF-8 JSON bytes. The text cap
// is sized to carry the full game source outline for the judges.
const dossier = await buildDossier(root, { text_max_bytes: 200_000 });
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`Aurelion Tactics packaged into ${outDir}`);
console.log(`Screenshots: ${screenshots.join(", ") || "none"}`);
