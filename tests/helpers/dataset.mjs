// Loads the compiled dataset the tests run against (src/generated/dataset.mjs).
// "npm test" runs scripts/ensure-dataset.mjs first, so the file exists: the real
// lists after "npm run build:data", otherwise the synthetic fixture.
import { readFile } from 'node:fs/promises';
import { createDataset } from '../../src/lib/dataset.js';

let module;
try {
  module = await import(new URL('../../src/generated/dataset.mjs', import.meta.url).href);
} catch {
  console.error('\nNo compiled dataset found. Run "npm test" (it compiles a fixture) or "npm run build:data" (real lists, needs network).\n');
  process.exit(1);
}

if (module.META.fixture === true) {
  console.warn(
    '[tests] The dataset under test is the synthetic fixture, not the real upstream lists. ' +
      'Run "npm run build:data" (needs network) to test the real lists.',
  );
}

export const DATA = module;
export const MIT_TEXT = await readFile(new URL('../../src/generated/license-medium.txt', import.meta.url), 'utf8');
export const dataset = createDataset(module);
export const isFixture = module.META.fixture === true;

// Every domain of a bucketed set.
export function domainsOf(buckets) {
  const out = [];
  for (const key of Object.keys(buckets)) {
    for (const domain of buckets[key].split('\n')) if (domain) out.push(domain);
  }
  return out;
}

// A medium-tier domain whose own verdict is "medium".
export function mediumExample() {
  for (const domain of domainsOf(module.MEDIUM)) {
    if (dataset.check(domain).verdict === 'medium') return domain;
  }
  throw new Error('The dataset has no medium-tier domain');
}
