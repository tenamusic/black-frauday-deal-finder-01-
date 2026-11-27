// Honmono BF — handover program (Node 22, standard library only).
//
// The site itself lives in app/ as plain static files and needs no build.
// This program does two things before handing it in:
//   1. audit: re-checks the entry against the contest's own limits, the way
//      the scorer will — every screenshot named in shots.json exists, is at
//      most 256 KiB, and has sane dimensions; app/ stays under the file and
//      byte caps; the deals file is present. Anything wrong stops the run
//      with a named problem instead of handing in a broken entry.
//   2. handover: copies app/ and screenshots/ beside this file into the
//      output directory and writes dossier.json there with the vendored
//      make.fun library, byte for byte what the scorer's copy writes
//      (vendor/makefun-frontend.ts is left exactly as handed out).
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored here so the audit refuses what it would refuse.
const CAPS = { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, app_max_files: 993, app_max_bytes: 16777216 };

// Image dimensions from the file header alone: PNG keeps them in the IHDR
// chunk, JPEG in a start-of-frame segment. Enough to check a screenshot
// without decoding it.
function imageSize(buf) {
  if (buf.length > 24 && buf.toString('ascii', 12, 16) === 'IHDR') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let p = 2;
    while (p + 9 < buf.length) {
      if (buf[p] !== 0xff) break;
      const marker = buf[p + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: buf.readUInt16BE(p + 7), height: buf.readUInt16BE(p + 5) };
      }
      p += 2 + buf.readUInt16BE(p + 2);
    }
  }
  return null;
}

function audit() {
  const problems = [];
  const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
  if (shots.length > CAPS.screenshots.max) problems.push(`shots.json names ${shots.length} screenshots, over the cap of ${CAPS.screenshots.max}`);
  for (const shot of shots) {
    const file = join(here, 'screenshots', shot.file);
    if (!existsSync(file)) { problems.push(`missing screenshot ${shot.file}`); continue; }
    const buf = readFileSync(file);
    if (buf.length > CAPS.screenshots.max_bytes) problems.push(`${shot.file} is ${buf.length} bytes, over the 256 KiB cap`);
    const size = imageSize(buf);
    if (!size) { problems.push(`${shot.file}: could not read image dimensions`); continue; }
    const long = Math.max(size.width, size.height);
    const short = Math.min(size.width, size.height);
    if (long > 1280 || short < 360) problems.push(`${shot.file} is ${size.width}x${size.height}, outside the allowed frame`);
    if (size.width !== shot.viewport.width || size.height !== shot.viewport.height) {
      problems.push(`${shot.file} is ${size.width}x${size.height} but shots.json claims ${shot.viewport.width}x${shot.viewport.height}`);
    }
  }
  const listed = new Set(shots.map((shot) => shot.file));
  for (const name of readdirSync(join(here, 'screenshots'))) {
    if (!listed.has(name)) problems.push(`screenshots/${name} is in the folder but not in shots.json`);
  }
  let appFiles = 0;
  let appBytes = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else { appFiles += 1; appBytes += statSync(path).size; }
    }
  };
  walk(join(here, 'app'));
  if (appFiles > CAPS.app_max_files) problems.push(`app/ holds ${appFiles} files, over the cap of ${CAPS.app_max_files}`);
  if (appBytes > CAPS.app_max_bytes) problems.push(`app/ totals ${appBytes} bytes, over the 16 MiB cap`);
  if (!existsSync(join(here, 'app', 'data.js'))) problems.push('app/data.js (the checked deals) is missing');
  return { problems, shots: shots.length, appFiles, appBytes };
}

const report = audit();
if (report.problems.length > 0) {
  for (const problem of report.problems) console.error(`audit: ${problem}`);
  process.exit(1);
}
console.log(`audit ok: ${report.shots} screenshots, app/ ${report.appFiles} files / ${report.appBytes} bytes`);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
console.log(`handed in: dossier.json written to ${out}`);
