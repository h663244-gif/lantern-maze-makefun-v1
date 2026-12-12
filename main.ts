// Lantern Maze hand-in (Node 22, standard library only).
// The game is plain static files under game/ plus screenshots/ beside
// this file. This program copies both into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with the kit's buildDossier library, so the judge can read the game.
// It never deletes /output itself and never touches the network. Before
// copying, it clears only the game/ and screenshots/ subtrees it is
// about to replace inside the output directory, so a re-run over an
// older output cannot leave stale files behind and the two grader runs
// always write the same bytes.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
// Clear only the two subtrees this program owns inside the output dir.
rmSync(join(outputDir, 'game'), { recursive: true, force: true });
rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps: text is capped at 160 KiB, screenshots at 4 files of
// 256 KiB, game/ at 993 entries / 48 MiB / 1000-byte paths.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(allRefusals(outputDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting: every reason buildDossier would refuse, listed ----

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, problems: string[], shown: string) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function collectRefusals(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let totalBytes = 0;
    let indexBytes: number | undefined;
    const stack: string[] = [''];
    const longPaths: string[] = [];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const entriesHere = readDir(rel === '' ? gameDir : join(gameDir, rel), problems, `game/${rel}`);
      for (const entry of entriesHere) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          longPaths.push(`dossier cap: game/${relPath} path is too long`);
        }
        entries += 1;
        const full = join(gameDir, relPath);
        const stat = lstatSync(full);
        if (stat.isDirectory()) stack.push(relPath);
        else if (stat.isFile()) {
          totalBytes += stat.size;
          if (relPath === 'index.html') indexBytes = stat.size;
        } else {
          problems.push(`dossier: game/${relPath} is a link or special file, not a plain file`);
        }
      }
    }
    problems.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) problems.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more over-long paths under game/`);
    if (entries > (caps.game_max_files ?? 993)) {
      problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files ?? 993)})`);
    }
    if (totalBytes > (caps.game_max_bytes ?? 50331648)) {
      problems.push(`dossier cap: game/ files total ${fmt(totalBytes)} bytes (max ${fmt(caps.game_max_bytes ?? 50331648)})`);
    }
    if (indexBytes === undefined) problems.push('dossier: game/index.html is missing');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const names = readDir(shotsDir, problems, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (names.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const shotPath = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name} has an invalid name`);
      }
      const size = lstatSync(shotPath).size;
      if (size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(shotPath, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

function allRefusals(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(dir, caps);
  } catch {
    // Fall through to buildDossier's own message below.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
