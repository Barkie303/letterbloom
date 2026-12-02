// Letterbloom hands itself in: this program copies game/ and screenshots/ from beside
// itself to /output and writes /output/dossier.json with the vendored make.fun library,
// so the gate scorer reads exactly the bytes this program produced. Node 22+, standard
// library only, no build step and no install. Letterbloom is a cozy word-garden game:
// swipe words out of a letter grid and every word you find plants a flower, until the
// whole bed is in bloom; words from nature bloom golden, rare letters grow orchids, and
// a word that starts where the last one ended chains for double petals. Local check: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// The bee hint, the pollination chain and the four seasons all live in game/src/.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: text_max_bytes shapes the dossier text; the other caps refuse an entry
// the scorer would refuse (too many or too large screenshots, too many game files), so
// passing them here makes a local run fail the same way the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Letterbloom handed in: game/, screenshots/ and dossier.json are in ' + out + ' — may your garden bloom.');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this local message is where a
  // refusal is read before submitting: name the cap that refused, then fail the run.
  console.error('dossier refused: ' + err.message);
  if (err.limit) console.error('cap that refused: ' + err.limit);
  process.exitCode = 1;
}
