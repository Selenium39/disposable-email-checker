import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { decideDeploy, run } from '../scripts/deploy-if-changed.mjs';

const current = { total: 100, sources: [{ tier: 'high', sha256: 'h1' }, { tier: 'medium', sha256: 'm1' }, { tier: 'ours', sha256: 'o1' }] };
const live = (high, medium, total) => ({
  total: total === undefined ? 100 : total,
  sources: [{ tier: 'high', sha256: high }, { tier: 'medium', sha256: medium }, { tier: 'ours', sha256: 'o1' }],
});

test('skips the deploy when the upstream hashes are unchanged', () => {
  assert.deepEqual(decideDeploy({ current, live: live('h1', 'm1'), force: false }), {
    deploy: false,
    reason: 'upstream sha256 unchanged',
  });
});

test('deploys when either upstream hash changed', () => {
  assert.equal(decideDeploy({ current, live: live('h2', 'm1'), force: false }).deploy, true);
  assert.equal(decideDeploy({ current, live: live('h1', 'm2'), force: false }).deploy, true);
});

test('deploys when the live endpoint cannot be read', () => {
  assert.equal(decideDeploy({ current, live: null, force: false }).deploy, true);
  assert.equal(decideDeploy({ current, live: {}, force: false }).deploy, true);
});

test('deploys when the total changed (ours.txt or allowlist edited)', () => {
  assert.equal(decideDeploy({ current, live: live('h1', 'm1', 101), force: false }).deploy, true);
});

test('force always deploys', () => {
  assert.equal(decideDeploy({ current, live: live('h1', 'm1'), force: true }).deploy, true);
});

function startLive(body) {
  return new Promise((resolve) => {
    const seen = [];
    const server = createServer((req, res) => {
      seen.push(req.url);
      if (body === null) {
        res.writeHead(500);
        res.end('boom');
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, seen, origin: 'http://127.0.0.1:' + server.address().port }));
  });
}

test('run(): reads the live endpoint, writes the GitHub output, refuses fixtures', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dec-deploy-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const metaPath = path.join(dir, 'meta.json');
  const outputPath = path.join(dir, 'github-output.txt');
  const summaryPath = path.join(dir, 'summary.md');
  const current = { fixture: false, total: 100, sources: [{ tier: 'high', sha256: 'h1' }, { tier: 'medium', sha256: 'm1' }] };
  await writeFile(metaPath, JSON.stringify(current));

  const same = await startLive({ total: 100, sources: current.sources });
  t.after(() => same.server.close());
  const unchanged = await run({ metaPath, datasetUrl: same.origin + '/api/v1/dataset', force: false, outputPath, summaryPath });
  assert.equal(unchanged.deploy, false);
  assert.equal(await readFile(outputPath, 'utf8'), 'deploy=false\n');
  assert.match(await readFile(summaryPath, 'utf8'), /upstream sha256 unchanged/);
  assert.match(same.seen[0], /^\/api\/v1\/dataset\?t=/, 'the request busts the edge cache');

  const changed = await startLive({ total: 100, sources: [{ tier: 'high', sha256: 'h2' }, { tier: 'medium', sha256: 'm1' }] });
  t.after(() => changed.server.close());
  assert.equal((await run({ metaPath, datasetUrl: changed.origin + '/api/v1/dataset', force: false })).deploy, true);

  const broken = await startLive(null);
  t.after(() => broken.server.close());
  assert.equal((await run({ metaPath, datasetUrl: broken.origin + '/api/v1/dataset', force: false })).deploy, true);

  // nothing listening: the first deploy (or a down site) still deploys
  assert.equal((await run({ metaPath, datasetUrl: 'http://127.0.0.1:1/api/v1/dataset', force: false })).deploy, true);

  const fixturePath = path.join(dir, 'fixture-meta.json');
  await writeFile(fixturePath, JSON.stringify({ ...current, fixture: true }));
  await assert.rejects(run({ metaPath: fixturePath, datasetUrl: same.origin + '/api/v1/dataset', force: true }), /fixture/);
});
