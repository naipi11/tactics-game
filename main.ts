// main.ts — hand-in for Emberfall Tactics.
//
// The scorer rebuilds the dossier from a directory tree, so this program
// stages exactly that tree: it clears the pieces it owns in the output
// directory, mirrors game/ and screenshots/ across in sorted order, then
// asks the kit library to describe the result as dossier.json. Running it
// twice over the same repo produces byte-identical output.
//
// Output goes to $MAKEFUN_OUTPUT_DIR when set (local checks), else /output.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Mirror one directory into another. Names are sorted before walking so
// the staged tree never depends on filesystem enumeration order.
function mirror(sourceDir: string, targetDir: string): number {
  mkdirSync(targetDir, { recursive: true });
  let files = 0;
  for (const name of readdirSync(sourceDir).sort()) {
    const source = join(sourceDir, name);
    const target = join(targetDir, name);
    if (statSync(source).isDirectory()) {
      files += mirror(source, target);
    } else {
      copyFileSync(source, target);
      files += 1;
    }
  }
  return files;
}

function stage(): void {
  mkdirSync(destination, { recursive: true });
  // Remove only our own previous staging; anything else in the output
  // directory belongs to the harness and stays untouched.
  for (const owned of ['game', 'screenshots', 'dossier.json']) {
    const stale = join(destination, owned);
    if (existsSync(stale)) rmSync(stale, { recursive: true, force: true });
  }
  const gameCount = mirror(join(here, 'game'), join(destination, 'game'));
  const shotCount = mirror(join(here, 'screenshots'), join(destination, 'screenshots'));
  const dossier = buildDossier(destination, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(destination, 'dossier.json'), dossier);
  console.log(
    `Emberfall Tactics staged: ${gameCount} game files, `
    + `${shotCount} screenshots, dossier ${dossier.length} bytes -> ${destination}`,
  );
}

stage();
