import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidAsciiDomain, normalizeDomain, toAsciiDomain } from '../src/lib/normalize.js';

test('accepts domains and emails, returns lowercase ASCII', () => {
  const cases = [
    ['example.com', 'example.com'],
    ['EXAMPLE.COM', 'example.com'],
    ['example.com.', 'example.com'],
    ['example.com...', 'example.com'],
    ['  example.com  ', 'example.com'],
    ['user@example.com', 'example.com'],
    ['first.last+tag@Sub.Example.COM', 'sub.example.com'],
    ['xn--mnchen-3ya.de', 'xn--mnchen-3ya.de'],
    ['münchen.de', 'xn--mnchen-3ya.de'],
    ['user@münchen.de', 'xn--mnchen-3ya.de'],
    ['a.co.uk', 'a.co.uk'],
    ['x.y.z.example', 'x.y.z.example'],
  ];
  for (const [input, expected] of cases) {
    assert.deepEqual(toAsciiDomain(input), { ok: true, domain: expected }, input);
  }
});

test('rejects malformed input with a machine-readable code', () => {
  const cases = [
    [undefined, 'missing_domain'],
    [null, 'missing_domain'],
    ['', 'missing_domain'],
    ['   ', 'missing_domain'],
    ['a'.repeat(321), 'input_too_long'],
    ['localhost', 'invalid_domain'],
    ['com', 'invalid_domain'],
    ['.example.com', 'invalid_domain'],
    ['example..com', 'invalid_domain'],
    ['-bad.com', 'invalid_domain'],
    ['bad-.com', 'invalid_domain'],
    ['exa mple.com', 'invalid_domain'],
    ['1.2.3.4', 'invalid_domain'],
    ['example.123', 'invalid_domain'],
    ['user@', 'invalid_domain'],
    ['@example.com', 'invalid_domain'],
    ['a@b@example.com', 'invalid_domain'],
    ['https://example.com/x', 'invalid_domain'],
    ['example.com/path', 'invalid_domain'],
    ['example.com:25', 'invalid_domain'],
    ['exa%41mple.com', 'invalid_domain'],
    ['under_score.com', 'invalid_domain'],
    ['a'.repeat(64) + '.com', 'invalid_domain'],
    ['a'.repeat(250) + '.com', 'invalid_domain'],
    ['münchen.de/x', 'invalid_domain'],
  ];
  for (const [input, code] of cases) {
    const result = toAsciiDomain(input);
    assert.equal(result.ok, false, String(input));
    assert.equal(result.code, code, String(input));
  }
});

test('the length limit is exactly 320 characters', () => {
  assert.equal(toAsciiDomain('a'.repeat(320)).code, 'invalid_domain');
  assert.equal(toAsciiDomain('a'.repeat(321)).code, 'input_too_long');
  assert.equal(toAsciiDomain('a'.repeat(400) + '@example.com').code, 'input_too_long');
});

test('list parsing does not strip an "@" local part', () => {
  assert.equal(toAsciiDomain('user@example.com', { stripLocalPart: false }).code, 'invalid_domain');
});

test('isValidAsciiDomain', () => {
  assert.equal(isValidAsciiDomain('example.com'), true);
  assert.equal(isValidAsciiDomain('a.b.c.example'), true);
  assert.equal(isValidAsciiDomain('xn--mnchen-3ya.de'), true);
  assert.equal(isValidAsciiDomain('example'), false);
  assert.equal(isValidAsciiDomain('example.'), false);
  assert.equal(isValidAsciiDomain(''), false);
  assert.equal(isValidAsciiDomain('a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(61)), true);
  assert.equal(isValidAsciiDomain('a'.repeat(64) + '.com'), false);
});

test('normalizeDomain rejects public suffixes', () => {
  const isPublicSuffix = (domain) => domain === 'co.uk' || domain === 'com';
  assert.equal(normalizeDomain('co.uk', isPublicSuffix).code, 'invalid_domain');
  assert.equal(normalizeDomain('user@co.uk', isPublicSuffix).code, 'invalid_domain');
  assert.deepEqual(normalizeDomain('x.co.uk', isPublicSuffix), { ok: true, domain: 'x.co.uk' });
  assert.deepEqual(normalizeDomain('example.com', isPublicSuffix), { ok: true, domain: 'example.com' });
});
