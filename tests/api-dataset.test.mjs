import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../functions/api/v1/dataset.js';
import { DATA, isFixture } from './helpers/dataset.mjs';
import { request } from './helpers/synthetic.mjs';

const ENDPOINT = 'https://disposable.chat-tempmail.com/api/v1/dataset';
const get = (headers) => onRequestGet({ request: request(ENDPOINT, headers) });

test('dataset endpoint: tiers, builtAt, upstream SHA-256, sources, license', async () => {
  const response = get();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /s-maxage=86400/);
  assert.ok(response.headers.get('etag'));
  assert.equal(response.headers.get('access-control-allow-origin'), '*');

  const body = await response.json();
  assert.equal(body.builtAt, DATA.META.builtAt);
  assert.ok(!Number.isNaN(Date.parse(body.builtAt)));
  assert.equal(body.total, DATA.META.total);
  assert.deepEqual(body.tiers, DATA.META.tiers);
  assert.equal(body.tiers.high + body.tiers.medium + body.tiers.ours, body.total);
  assert.ok(typeof body.license === 'string' && body.license.length > 0);
  assert.equal(body.download, '/data/domains.txt');

  const byTier = Object.fromEntries(body.sources.map((source) => [source.tier, source]));
  for (const tier of ['high', 'medium']) {
    assert.match(byTier[tier].sha256, /^[0-9a-f]{64}$/, tier + ' sha256');
    assert.ok(byTier[tier].url.startsWith(isFixture ? 'fixture://' : 'https://'), tier + ' url');
    assert.ok(byTier[tier].entries > 0, tier + ' entries');
  }
  assert.match(byTier.high.license, /^CC0-1\.0/);
  assert.match(byTier.medium.license, /^MIT/);
  assert.equal(byTier.ours.entries, DATA.META.tiers.ours);
});

test('the compiled dataset passes the build gate', () => {
  assert.ok(DATA.META.tiers.high >= 5000, 'high is ' + DATA.META.tiers.high);
  assert.ok(DATA.META.total >= 50000, 'total is ' + DATA.META.total);
});

test('dataset endpoint honours If-None-Match', () => {
  const etag = get().headers.get('etag');
  const response = get({ 'if-none-match': etag });
  assert.equal(response.status, 304);
  assert.equal(response.headers.get('etag'), etag);
});
