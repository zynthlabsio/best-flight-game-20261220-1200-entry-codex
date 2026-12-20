// BANDA SEA MAIL — entry program (Node 22, standard library only).
//
// Hands the game in: copies game/ and screenshots/ from beside this file
// into /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The grader runs this twice; both runs must write the same bytes.

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, so a local run refuses exactly what the gate refuses.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Recursively add owner-write so a tree copied from a read-only checkout
// can be removed. Never touches the directory passed in by the caller.
function makeWritable(p: string): void {
  const st = lstatSync(p);
  if (st.isSymbolicLink()) return;
  if (st.isDirectory()) {
    for (const e of readdirSync(p)) makeWritable(join(p, e));
    chmodSync(p, 0o755);
  } else {
    chmodSync(p, 0o644);
  }
}

function handIn(): void {
  // The grader's /output is a root-owned mount point: the program may not
  // remove, rename, recreate or chmod /output itself (EACCES, exit 1).
  // It starts empty, so clearing means removing only the entries INSIDE
  // it — never the directory itself. Entries copied from a read-only
  // checkout arrive read-only, so make each child writable first or the
  // second run cannot clear the first run's output.
  mkdirSync(outDir, { recursive: true });
  for (const entry of readdirSync(outDir)) {
    const p = join(outDir, entry);
    makeWritable(p);
    rmSync(p, { recursive: true, force: true });
  }
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(root, 'screenshots'))) {
    cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`wrote ${outDir} (dossier.json ${dossier.length} bytes)`);
}

handIn();
