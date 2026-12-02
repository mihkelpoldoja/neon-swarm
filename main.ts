// main.ts — Neon Swarm's hand-in program (Node 22, standard library only).
// The game is the static files under game/ (game/index.html opens in a desktop browser,
// offline, with no network request). This program copies game/ and screenshots/ from
// beside itself into the grader's output directory and writes dossier.json, the summary
// the judge reads, with the vendored make.fun library buildDossier.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Lay the entry out in the output directory exactly as the scorer expects: game/ and
// screenshots/ side by side, then the dossier built from them.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (the kit's reference gate.json): the dossier text is capped at
// 160 KiB, screenshots are at most 4 images of at most 256 KiB each, and game/ is at most
// 993 entries, 48 MiB and paths of 1000 UTF-8 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  console.error(err instanceof DossierError ? `dossier: ${err.message}` : err);
  process.exitCode = 1;
}
