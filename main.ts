// SKYLINE COURIER: Archipelago Rescue & Firewatch (R5) — offline entry bundler.
// Copies static game/ files and deterministic screenshots/ into the output directory,
// then emits dossier.json via the vendored makefun-game.ts helper (Node 22+, stdlib only).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function bundleEntry(rootDir: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(rootDir, 'game'), join(outDir, 'game'), { recursive: true });
  const shotSrc = join(rootDir, 'screenshots');
  const shotDst = join(outDir, 'screenshots');
  mkdirSync(shotDst, { recursive: true });
  if (existsSync(shotSrc)) cpSync(shotSrc, shotDst, { recursive: true });
  const dossierBytes = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
}

bundleEntry(REPO_ROOT, OUTPUT_DIR);
