// Small hand-built datasets for edge cases that the real lists cannot cover.
import { bucketize } from '../../src/lib/buckets.js';
import { createDataset } from '../../src/lib/dataset.js';

const DEFAULT_META = {
  fixture: true,
  builtAt: '2026-01-01T00:00:00.000Z',
  total: 0,
  tiers: { high: 0, medium: 0, ours: 0, allowlist: 0 },
  datasetHash: 'a'.repeat(64),
  sources: [],
  license: 'test',
};

export function syntheticModule(sets, meta) {
  return {
    META: meta || DEFAULT_META,
    HIGH: bucketize(sets.high || []),
    MEDIUM: bucketize(sets.medium || []),
    OURS: bucketize(sets.ours || []),
    ALLOWLIST: bucketize(sets.allowlist || []),
    PUBLIC_SUFFIXES: sets.publicSuffixes || '',
  };
}

export function syntheticDataset(sets, meta) {
  return createDataset(syntheticModule(sets, meta));
}

export function request(url, headers) {
  return new Request(url, { headers: headers || {} });
}

export function checkUrl(query) {
  return 'https://disposable.chat-tempmail.com/api/v1/check' + (query || '');
}
