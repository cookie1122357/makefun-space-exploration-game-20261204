// Stardrift Survey — entry program (Node 22, standard library only).
//
// What it does: takes the repository's game/ and screenshots/ and hands
// them to /output (or $MAKEFUN_OUTPUT_DIR when run locally), then writes
// /output/dossier.json with the kit's vendored buildDossier.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program must write the same bytes on every run, so it sorts nothing
// by hand here — buildDossier walks the directories deterministically.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = resolve(new URL('.', import.meta.url).pathname);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, from the kit's RULES.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function screenshotProblems(dir) {
  const problems = [];
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    return ['screenshots/ is missing'];
  }
  const names = readdirSync(dir).filter((n) => !n.startsWith('.'));
  if (names.length < 3) problems.push(`screenshots/ holds ${names.length} image(s), need 3 or 4`);
  if (names.length > 4) problems.push(`screenshots/ holds ${names.length} images, at most 4`);
  for (const name of names) {
    const size = statSync(join(dir, name)).size;
    if (size > dossierCaps.screenshots.max_bytes) {
      problems.push(`screenshots/${name} is ${size} bytes (cap 262144)`);
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: name breaks the gate's pattern`);
    }
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — nothing to hand in.');
  process.exitCode = 1;
  process.exit(1);
}
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

try {
  const bytes = buildDossier(outDir, dossierCaps);
  writeFileSync(join(outDir, 'dossier.json'), bytes);
  const shotCount = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`dossier.json written: ${bytes.length} bytes (${shotCount} screenshots)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: buildDossier refused this entry:');
    console.error(`  ${err.message}`);
    for (const p of screenshotProblems(join(repoRoot, 'screenshots'))) {
      console.error(`  hint: ${p}`);
    }
    process.exitCode = 1;
  } else {
    throw err;
  }
}
