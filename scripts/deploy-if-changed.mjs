#!/usr/bin/env node
// Decides whether the freshly built dataset needs to be deployed.
// Compares the upstream SHA-256 values with the ones the live /api/v1/dataset
// endpoint reports: unchanged -> skip the deploy. Unreachable live endpoint ->
// deploy (first deploy, or the site is down).
//
//   DATASET_URL   live dataset endpoint (default: production)
//   FORCE_DEPLOY  "true" to deploy regardless
//   GITHUB_OUTPUT / GITHUB_STEP_SUMMARY are written when set.
import { appendFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DATASET_URL = 'https://disposable.chat-tempmail.com/api/v1/dataset';

export function decideDeploy({ current, live, force }) {
  if (force) return { deploy: true, reason: 'forced by workflow input' };
  if (!live || !Array.isArray(live.sources)) {
    return { deploy: true, reason: 'live dataset endpoint is unreachable or malformed' };
  }
  const byTier = (body) => Object.fromEntries(body.sources.map((source) => [source.tier, source.sha256]));
  const currentHashes = byTier(current);
  const liveHashes = byTier(live);
  for (const tier of ['high', 'medium']) {
    if (currentHashes[tier] !== liveHashes[tier]) return { deploy: true, reason: tier + ' upstream sha256 changed' };
  }
  if (current.total !== live.total) return { deploy: true, reason: 'total entry count changed' };
  return { deploy: false, reason: 'upstream sha256 unchanged' };
}

export async function fetchLive(baseUrl) {
  try {
    // The query string busts the edge cache so the answer reflects the current deployment.
    const url = new URL(baseUrl);
    url.searchParams.set('t', Date.now().toString(36));
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
    if (!response.ok) return null;
    const body = await response.json();
    return body && Array.isArray(body.sources) ? body : null;
  } catch {
    return null;
  }
}

// The whole CLI as a function, so the tests can drive it with their own files.
export async function run({ metaPath, datasetUrl, force, outputPath, summaryPath }) {
  const current = JSON.parse(await readFile(metaPath, 'utf8'));
  if (current.fixture) throw new Error('Refusing to deploy a fixture dataset.');
  const live = force ? null : await fetchLive(datasetUrl);
  const decision = decideDeploy({ current, live, force });

  console.log('[deploy-if-changed] deploy=' + decision.deploy + ' (' + decision.reason + ')');
  if (outputPath) await appendFile(outputPath, 'deploy=' + decision.deploy + '\n');
  if (summaryPath) {
    await appendFile(summaryPath, '### Deploy decision\n\n- deploy: ' + decision.deploy + '\n- reason: ' + decision.reason + '\n');
  }
  return decision;
}

function main() {
  return run({
    metaPath: path.join(ROOT, 'src/generated/meta.json'),
    datasetUrl: process.env.DATASET_URL || DEFAULT_DATASET_URL,
    force: process.env.FORCE_DEPLOY === 'true',
    outputPath: process.env.GITHUB_OUTPUT,
    summaryPath: process.env.GITHUB_STEP_SUMMARY,
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('[deploy-if-changed] FAILED: ' + (error && error.message ? error.message : String(error)));
    process.exit(1);
  });
}
