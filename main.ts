// Starforge Salvage — the hand-in program (Node 22, standard library only).
// The game itself is plain static files under game/ (index.html plus ES
// modules, no libraries, no network requests). This program copies game/
// and screenshots/ from beside this file into /output — or into the
// directory named by MAKEFUN_OUTPUT_DIR outside the grader — and writes
// /output/dossier.json with the vendored make.fun library, the summary
// the judge reads. It writes the same bytes on every run: nothing here
// depends on the clock, on randomness, or on the environment.
//
// Check it locally before entering:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's caps from the kit's gate: the dossier text is capped at
// 160 KiB, at most 4 screenshots of 256 KiB each, and game/ stays under
// 993 entries and 48 MiB with no path over 1000 bytes. The output as a
// whole shares the platform cap of 1000 entries and 64 MiB.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
