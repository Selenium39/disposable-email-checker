import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPublicSuffixMatcher } from '../src/lib/psl.js';

const RULES = ['co.uk', 'org.uk', 'com.au', 'act.edu.au', '*.ck', '!www.ck', '# comment', '', 'com'].join('\n');

test('plain rules', () => {
  const psl = createPublicSuffixMatcher(RULES);
  assert.equal(psl.suffixIndex(['com']), 0);
  assert.equal(psl.suffixIndex(['example', 'com']), 1);
  assert.equal(psl.suffixIndex(['x', 'co', 'uk']), 1);
  assert.equal(psl.suffixIndex(['a', 'b', 'co', 'uk']), 2); // public suffix co.uk, registrable b.co.uk
  assert.equal(psl.suffixIndex(['a', 'b', 'act', 'edu', 'au']), 2);
  assert.equal(psl.isPublicSuffix('co.uk'), true);
  assert.equal(psl.isPublicSuffix('x.co.uk'), false);
  assert.equal(psl.isPublicSuffix('example.com'), false);
});

test('wildcard and exception rules', () => {
  const psl = createPublicSuffixMatcher(RULES);
  assert.equal(psl.suffixIndex(['foo', 'ck']), 0);
  assert.equal(psl.isPublicSuffix('foo.ck'), true);
  assert.equal(psl.suffixIndex(['www', 'ck']), 1);
  assert.equal(psl.isPublicSuffix('www.ck'), false);
  assert.equal(psl.suffixIndex(['a', 'www', 'ck']), 2);
});

test('vendored public suffix snapshot', async () => {
  const text = await readFile(new URL('../data/public-suffixes.txt', import.meta.url), 'utf8');
  const psl = createPublicSuffixMatcher(text);
  assert.equal(psl.isPublicSuffix('co.uk'), true);
  assert.equal(psl.isPublicSuffix('com.au'), true);
  assert.equal(psl.isPublicSuffix('com.cn'), true);
  assert.equal(psl.isPublicSuffix('mailinator.com'), false);
  assert.equal(psl.isPublicSuffix('chat-tempmail.com'), false);
  assert.equal(psl.suffixIndex(['x', 'y', 'mailinator', 'com']), 3); // public suffix com, registrable mailinator.com

  const rules = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  assert.ok(rules.length > 300, 'snapshot has ' + rules.length + ' rules');
  for (const rule of rules) assert.ok(rule.includes('.'), rule);
  assert.equal(new Set(rules).size, rules.length, 'no duplicate rules');
});
