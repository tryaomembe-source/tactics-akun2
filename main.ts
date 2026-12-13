// main.ts — hand-in program for Emberfall Tactics (Node 22, stdlib only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, so the
// judge sees exactly the game and screenshots in this repo. Deterministic:
// two runs write the same bytes.

import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });

for (const part of ['game', 'screenshots']) {
  const from = join(repoDir, part);
  if (!existsSync(from)) {
    throw new Error('missing ' + part + '/ in repository');
  }
  cpSync(from, join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(repoDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log('Emberfall Tactics handed in: game/, screenshots/, dossier.json (' +
  dossier.length + ' bytes) -> ' + outputDir);
