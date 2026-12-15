import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet, onRequestOptions } from '../functions/api/v1/check.js';
import { DATA, isFixture, mediumExample } from './helpers/dataset.mjs';
import { checkUrl, request } from './helpers/synthetic.mjs';

function check(query, headers) {
  return onRequestGet({ request: request(checkUrl(query), headers) });
}

test('dataset under test', () => {
  console.log(
    '# dataset: ' +
      (isFixture ? 'FIXTURE (synthetic lists, NOT the real upstream data)' : 'real upstream lists') +
      ', built ' + DATA.META.builtAt + ', total ' + DATA.META.total + ' (high ' + DATA.META.tiers.high + ', medium ' + DATA.META.tiers.medium + ', ours ' + DATA.META.tiers.ours + ')',
  );
  assert.ok(DATA.META.total > 0);
});

test('four verdicts: high, none, ours, medium', async () => {
  const high = await check('?domain=mailinator.com').json();
  assert.equal(high.verdict, 'high');
  assert.equal(high.disposable, true);
  assert.equal(high.matchedDomain, 'mailinator.com');

  const none = await check('?domain=gmail.com').json();
  assert.equal(none.verdict, 'none');
  assert.equal(none.disposable, false);
  assert.equal(none.matchedDomain, null);

  const ours = await check('?domain=chat-tempmail.com').json();
  assert.equal(ours.verdict, 'ours');
  assert.equal(ours.disposable, true);
  assert.equal(ours.matchedDomain, 'chat-tempmail.com');

  const example = mediumExample();
  console.log('# medium example: ' + example);
  const medium = await check('?domain=' + example).json();
  assert.equal(medium.verdict, 'medium');
  assert.equal(medium.disposable, true);
  assert.equal(medium.matchedDomain, example);
});

test('parent-domain match: foo@x.mailinator.com -> high, matchedDomain mailinator.com', async () => {
  const response = check('?domain=foo@x.mailinator.com');
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.domain, 'x.mailinator.com');
  assert.equal(body.verdict, 'high');
  assert.equal(body.matchedDomain, 'mailinator.com');
});

test('suffix lookalike: notmailinator.com never matches mailinator.com', async () => {
  // 防后缀误伤的本质：父域名匹配只按标签边界走，notmailinator.com 不能命中
  // mailinator.com。注意 notmailinator.com 本身在上游聚合名单里（2026-12-15
  // 实测 medium），所以 verdict 以数据为准，只断言 matchedDomain 不是 mailinator.com。
  const body = await check('?domain=notmailinator.com').json();
  assert.notEqual(body.matchedDomain, 'mailinator.com');
  if (body.matchedDomain !== null) assert.equal(body.matchedDomain, 'notmailinator.com');
});

test('allowlist guardrail: gmail.com, outlook.com, duck.com -> none', async () => {
  for (const domain of ['gmail.com', 'outlook.com', 'duck.com']) {
    const body = await check('?domain=' + domain).json();
    assert.equal(body.verdict, 'none', domain);
    assert.equal(body.disposable, false, domain);
    assert.equal(body.matchedDomain, null, domain);
  }
});

test('error codes: missing_domain, invalid_domain, input_too_long', async () => {
  for (const query of ['', '?domain=', '?domain=%20%20']) {
    const response = check(query);
    const body = await response.json();
    assert.equal(response.status, 400, query);
    assert.equal(body.error.code, 'missing_domain', query);
  }

  const invalid = [
    'not a domain',
    'foo..bar.com',
    '-bad.com',
    'localhost',
    '1.2.3.4',
    'a@b@c.com',
    '@example.com',
    'user@',
    'https://example.com/x',
    'example.com/path',
    'co.uk',
  ];
  for (const value of invalid) {
    const response = check('?domain=' + encodeURIComponent(value));
    const body = await response.json();
    assert.equal(response.status, 400, value);
    assert.equal(body.error.code, 'invalid_domain', value);
  }

  const tooLong = check('?domain=' + 'a'.repeat(321));
  assert.equal(tooLong.status, 400);
  assert.equal((await tooLong.json()).error.code, 'input_too_long');
  // 320 characters is inside the limit, so it is judged on syntax instead.
  assert.equal((await check('?domain=' + 'a'.repeat(320)).json()).error.code, 'invalid_domain');
});

test('email input: local part stripped, domain normalised', async () => {
  const cases = [
    ['Foo.Bar+tag@MAILINATOR.COM.', 'mailinator.com'],
    ['  user@x.mailinator.com  ', 'x.mailinator.com'],
    ['user@Example.COM..', 'example.com'],
    ['münchen.de', 'xn--mnchen-3ya.de'],
    ['MÜNCHEN.DE.', 'xn--mnchen-3ya.de'],
    ['user@münchen.de', 'xn--mnchen-3ya.de'],
  ];
  for (const [input, expected] of cases) {
    const body = await check('?domain=' + encodeURIComponent(input)).json();
    assert.equal(body.domain, expected, input);
  }
  const verdict = await check('?domain=' + encodeURIComponent('Foo.Bar+tag@MAILINATOR.COM.')).json();
  assert.equal(verdict.verdict, 'high');
});

test('cache headers, ETag and CORS', async () => {
  const response = check('?domain=mailinator.com');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /s-maxage=86400/);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');

  const etag = response.headers.get('etag');
  assert.ok(etag, 'ETag is present');
  assert.ok(etag.includes(DATA.META.datasetHash.slice(0, 16)), 'ETag is derived from the dataset hash');
  assert.equal(check('?domain=mailinator.com').headers.get('etag'), etag, 'stable for the same input');
  assert.notEqual(check('?domain=gmail.com').headers.get('etag'), etag, 'different per domain');

  const notModified = check('?domain=mailinator.com', { 'if-none-match': etag });
  assert.equal(notModified.status, 304);
  assert.equal(notModified.headers.get('etag'), etag);
  assert.equal(await notModified.text(), '');

  const error = check('');
  assert.equal(error.headers.get('cache-control'), 'no-store');
  assert.equal(error.headers.get('access-control-allow-origin'), '*');
});

test('response shape is exactly domain, disposable, verdict, matchedDomain', async () => {
  const body = await check('?domain=mailinator.com').json();
  assert.deepEqual(Object.keys(body).sort(), ['disposable', 'domain', 'matchedDomain', 'verdict']);
});

test('OPTIONS preflight', () => {
  const response = onRequestOptions();
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), '*');
});
