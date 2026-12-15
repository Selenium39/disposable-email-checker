import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_HIGH,
  MIN_TOTAL,
  assertMitLicense,
  buildEffectiveTiers,
  parseDomainList,
  renderDatasetModule,
  renderDomainsTxt,
  validateThresholds,
} from '../scripts/lib/compile.mjs';
import { bucketize, inBuckets } from '../src/lib/buckets.js';

test('parseDomainList normalises, drops and counts', () => {
  const text = [
    '# comment',
    '',
    'Example.COM',
    'example.com',
    '  spaced.example  ',
    'bad..example',
    'user@example.com',
    'co.uk',
    'MAILINATOR.COM.',
    'x'.repeat(64) + '.com',
  ].join('\r\n');
  const { domains, stats } = parseDomainList(text, (domain) => domain === 'co.uk');
  assert.deepEqual([...domains].sort(), ['example.com', 'mailinator.com', 'spaced.example']);
  assert.equal(stats.entries, 8);
  assert.equal(stats.comment, 1);
  assert.equal(stats.blank, 1);
  assert.equal(stats.invalid, 3);
  assert.equal(stats.publicSuffix, 1);
  assert.equal(stats.duplicates, 1);
});

test('buildEffectiveTiers: allowlist > ours > high > medium, disjoint', () => {
  const tiers = buildEffectiveTiers({
    high: ['a.example', 'shared.example', 'ours.example', 'gmail.com'],
    medium: ['b.example', 'shared.example', 'a.example', 'ours.example', 'duck.com'],
    ours: ['ours.example'],
    allowlist: ['gmail.com', 'duck.com'],
  });
  assert.deepEqual([...tiers.high].sort(), ['a.example', 'shared.example']);
  assert.deepEqual([...tiers.medium].sort(), ['b.example']);
  assert.deepEqual([...tiers.ours], ['ours.example']);
  assert.equal(tiers.allowlist.size, 2);
});

test('validateThresholds enforces high >= 5000 and total >= 50000', () => {
  assert.equal(MIN_HIGH, 5000);
  assert.equal(MIN_TOTAL, 50000);
  assert.doesNotThrow(() => validateThresholds({ high: MIN_HIGH, total: MIN_TOTAL }));
  assert.throws(() => validateThresholds({ high: MIN_HIGH - 1, total: MIN_TOTAL }), /high tier/);
  assert.throws(() => validateThresholds({ high: MIN_HIGH, total: MIN_TOTAL - 1 }), /total/);
  assert.throws(() => validateThresholds({ high: 0, total: 0 }), /Refusing to publish/);
});

test('assertMitLicense only accepts an MIT notice', () => {
  assert.doesNotThrow(() =>
    assertMitLicense('MIT License\n\nPermission is hereby granted, free of charge.\n\nTHE SOFTWARE IS PROVIDED "AS IS".'),
  );
  assert.throws(() => assertMitLicense('Apache License 2.0'), /MIT/);
  assert.throws(() => assertMitLicense(''), /MIT/);
});

test('bucketize round-trips and never matches a partial name', () => {
  const domains = ['mailinator.com', 'mailinator.net', 'a.com', 'ab.com', 'b.co'];
  const buckets = bucketize(domains);
  for (const domain of domains) assert.equal(inBuckets(buckets, domain), true, domain);
  for (const domain of ['inator.com', 'mailinator.co', 'mailinator.com.evil', 'zz.com', 'a.co', 'ailinator.com']) {
    assert.equal(inBuckets(buckets, domain), false, domain);
  }
  assert.equal(inBuckets({}, 'mailinator.com'), false);
});

test('renderDatasetModule produces an importable module with the same data', async () => {
  const meta = {
    fixture: true,
    builtAt: '2026-01-01T00:00:00.000Z',
    total: 4,
    tiers: { high: 2, medium: 1, ours: 1, allowlist: 1 },
    datasetHash: 'x'.repeat(64),
    sources: [],
    license: 'test',
  };
  const tiers = {
    high: new Set(['b.example', 'a.example']),
    medium: new Set(['c.example']),
    ours: new Set(['ours.example']),
    allowlist: new Set(['gmail.com']),
  };
  const source = renderDatasetModule({ meta, publicSuffixes: 'co.uk', tiers });
  const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  assert.deepEqual(module.META, meta);
  assert.equal(module.PUBLIC_SUFFIXES, 'co.uk');
  assert.ok(inBuckets(module.HIGH, 'a.example'));
  assert.ok(inBuckets(module.HIGH, 'b.example'));
  assert.ok(inBuckets(module.MEDIUM, 'c.example'));
  assert.ok(inBuckets(module.OURS, 'ours.example'));
  assert.ok(inBuckets(module.ALLOWLIST, 'gmail.com'));
  assert.equal(inBuckets(module.HIGH, 'c.example'), false);
  assert.equal(inBuckets(module.MEDIUM, 'a.example'), false);
});

test('renderDomainsTxt: MIT notice in the header, one domain per line', () => {
  const meta = {
    builtAt: '2026-01-01T00:00:00.000Z',
    total: 3,
    tiers: { high: 2, medium: 1, ours: 0 },
    sources: [
      { tier: 'medium', name: 'disposable/disposable-email-domains', license: 'MIT', url: 'https://github.com/disposable/disposable-email-domains', sha256: 'abc' },
    ],
  };
  const mit = 'MIT License\n\nCopyright (c) 2026 Example\n\nPermission is hereby granted, free of charge.\n\nTHE SOFTWARE IS PROVIDED "AS IS".';
  const text = renderDomainsTxt({ meta, domains: ['b.example', 'a.example', 'c.example'], mitText: mit });
  const lines = text.trimEnd().split('\n');
  const header = lines.filter((line) => line.startsWith('#'));
  const body = lines.filter((line) => !line.startsWith('#'));
  assert.deepEqual(body, ['a.example', 'b.example', 'c.example']);
  for (const line of mit.split('\n')) assert.ok(header.includes(line === '' ? '#' : '# ' + line), line);
  assert.ok(header.some((line) => line.includes('sha256:abc')));
  assert.equal(body.length, meta.total);
});
