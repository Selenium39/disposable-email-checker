// End-to-end test of scripts/build-data.mjs against a local HTTP server, so the
// download -> hash -> parse -> validate -> compile path runs without the internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeFixture } from '../scripts/lib/fixture.mjs';
import { inBuckets } from '../src/lib/buckets.js';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'scripts/build-data.mjs');
const MIT = [
  'MIT License',
  '',
  'Copyright (c) 2026 Example',
  '',
  'Permission is hereby granted, free of charge, to any person obtaining a copy of this software.',
  '',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.',
].join('\n');

function startServer(routes) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const route = routes[req.url];
      if (!route) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(route.status || 200, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(route.body);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, origin: 'http://127.0.0.1:' + server.address().port }));
  });
}

async function build(routes) {
  const { server, origin } = await startServer(routes);
  const outDir = await mkdtemp(path.join(os.tmpdir(), 'dec-build-'));
  const env = {
    ...process.env,
    DEC_HIGH_URL: origin + '/high.txt',
    DEC_MEDIUM_URL: origin + '/medium.txt',
    DEC_MEDIUM_LICENSE_URL: origin + '/LICENSE',
  };
  let result;
  try {
    const ok = await run(process.execPath, [BUILD, '--out', outDir], { cwd: ROOT, env });
    result = { code: 0, stdout: ok.stdout, stderr: ok.stderr };
  } catch (error) {
    result = { code: typeof error.code === 'number' ? error.code : 1, stdout: error.stdout || '', stderr: error.stderr || '' };
  } finally {
    server.close();
  }
  return { ...result, outDir };
}

function routesFor(made, overrides) {
  return {
    '/high.txt': { body: made.highText },
    '/medium.txt': { body: made.mediumText },
    '/LICENSE': { body: MIT },
    ...overrides,
  };
}

test('build succeeds when the lists pass the gate', async (t) => {
  const made = makeFixture({ highCount: 5100, mediumCount: 46000, seed: 7 });
  const result = await build(routesFor(made));
  t.after(() => rm(result.outDir, { recursive: true, force: true }));

  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /total \d+ \(gate: high >= 5000, total >= 50000\) OK/);

  const meta = JSON.parse(await readFile(path.join(result.outDir, 'meta.json'), 'utf8'));
  assert.equal(meta.fixture, false);
  assert.equal(meta.sources[0].sha256, createHash('sha256').update(made.highText).digest('hex'));
  assert.equal(meta.sources[1].sha256, createHash('sha256').update(made.mediumText).digest('hex'));
  assert.ok(meta.tiers.high >= 5000);
  assert.ok(meta.total >= 50000);
  assert.equal(meta.total, meta.tiers.high + meta.tiers.medium + meta.tiers.ours);

  const module = await import(pathToFileURL(path.join(result.outDir, 'dataset.mjs')).href);
  assert.ok(inBuckets(module.HIGH, 'mailinator.com'));
  assert.equal(inBuckets(module.HIGH, 'gmail.com'), false);
  assert.equal(inBuckets(module.MEDIUM, 'mailinator.com'), false, 'medium excludes the high tier');
  assert.ok(inBuckets(module.OURS, 'chat-tempmail.com'));

  const lines = (await readFile(path.join(result.outDir, 'domains.txt'), 'utf8')).trimEnd().split('\n');
  const body = lines.filter((line) => !line.startsWith('#'));
  const header = lines.filter((line) => line.startsWith('#'));
  assert.equal(body.length, meta.total);
  assert.equal(new Set(body).size, meta.total, 'de-duplicated');
  assert.ok(header.includes('# Copyright (c) 2026 Example'), 'MIT notice in the header');
  assert.ok(header.includes('# THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.'));
});

test('build fails and writes nothing when the high tier is too small', async (t) => {
  const made = makeFixture({ highCount: 100, mediumCount: 46000, seed: 8 });
  const result = await build(routesFor(made));
  t.after(() => rm(result.outDir, { recursive: true, force: true }));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /high tier has \d+ entries, minimum is 5000/);
  assert.deepEqual(await readdir(result.outDir), []);
});

test('build fails and writes nothing when the total is too small', async (t) => {
  const made = makeFixture({ highCount: 5100, mediumCount: 1000, seed: 9 });
  const result = await build(routesFor(made));
  t.after(() => rm(result.outDir, { recursive: true, force: true }));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /total has \d+ entries, minimum is 50000/);
  assert.deepEqual(await readdir(result.outDir), []);
});

test('build fails on an empty list', async (t) => {
  const made = makeFixture({ highCount: 5100, mediumCount: 46000, seed: 10 });
  const result = await build(routesFor(made, { '/high.txt': { body: '' } }));
  t.after(() => rm(result.outDir, { recursive: true, force: true }));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /empty body/);
  assert.deepEqual(await readdir(result.outDir), []);
});

test('build fails when an upstream file is missing', async (t) => {
  const made = makeFixture({ highCount: 5100, mediumCount: 46000, seed: 11 });
  const routes = routesFor(made);
  delete routes['/medium.txt'];
  const result = await build(routes);
  t.after(() => rm(result.outDir, { recursive: true, force: true }));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /Could not download the medium list/);
  assert.deepEqual(await readdir(result.outDir), []);
});

test('build fails without a valid MIT license', async (t) => {
  const made = makeFixture({ highCount: 5100, mediumCount: 46000, seed: 12 });
  const result = await build(routesFor(made, { '/LICENSE': { body: 'Apache License 2.0' } }));
  t.after(() => rm(result.outDir, { recursive: true, force: true }));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /MIT permission notice/);
  assert.deepEqual(await readdir(result.outDir), []);
});
