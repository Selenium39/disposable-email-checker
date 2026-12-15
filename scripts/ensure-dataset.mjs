#!/usr/bin/env node
// Makes sure src/generated/dataset.mjs exists before the tests run.
//
// After "npm run build:data" the file holds the real lists and this script does
// nothing, so the tests cover the real data. Without a build output it compiles
// the synthetic fixture, so "npm test" works on a fresh checkout; the tests
// then do not cover the real upstream lists, and the warnings below say so.
import { execFileSync } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATASET = path.join(ROOT, 'src/generated/dataset.mjs');

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(DATASET))) {
  console.warn('[pretest] No compiled dataset in src/generated: compiling the synthetic fixture (offline).');
  console.warn('[pretest] The tests will NOT cover the real upstream lists. Run "npm run build:data" (needs network) for that.');
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-data.mjs'), '--fixture'], { cwd: ROOT, stdio: 'inherit' });
  } catch {
    console.error('[pretest] Could not compile the fixture dataset.');
    process.exit(1);
  }
}
