import test from 'node:test';
import assert from 'node:assert/strict';
import { syntheticDataset } from './helpers/synthetic.mjs';

const PSL = ['co.uk', 'com.au', 'act.edu.au', '*.ck', '!www.ck'].join('\n');

function dataset(extra) {
  return syntheticDataset({
    high: ['mailinator.com', 'co.uk', 'temp.example'],
    medium: ['agg.example', 'x.mailinator.com'],
    ours: ['ours.example'],
    allowlist: ['gmail.com', 'relay.example'],
    publicSuffixes: PSL,
    ...extra,
  });
}

test('exact matches', () => {
  const checker = dataset();
  assert.deepEqual(checker.check('mailinator.com'), { verdict: 'high', disposable: true, matchedDomain: 'mailinator.com' });
  assert.deepEqual(checker.check('agg.example'), { verdict: 'medium', disposable: true, matchedDomain: 'agg.example' });
  assert.deepEqual(checker.check('ours.example'), { verdict: 'ours', disposable: true, matchedDomain: 'ours.example' });
  assert.deepEqual(checker.check('unknown.example'), { verdict: 'none', disposable: false, matchedDomain: null });
});

test('parent walk: the most specific hit decides', () => {
  const checker = dataset();
  assert.deepEqual(checker.check('a.b.mailinator.com'), { verdict: 'high', disposable: true, matchedDomain: 'mailinator.com' });
  assert.deepEqual(checker.check('x.mailinator.com'), { verdict: 'medium', disposable: true, matchedDomain: 'x.mailinator.com' });
  assert.deepEqual(checker.check('y.x.mailinator.com'), { verdict: 'medium', disposable: true, matchedDomain: 'x.mailinator.com' });
  assert.deepEqual(checker.check('a.temp.example'), { verdict: 'high', disposable: true, matchedDomain: 'temp.example' });
});

test('suffix lookalikes do not match', () => {
  const checker = dataset();
  assert.equal(checker.check('notmailinator.com').verdict, 'none');
  assert.equal(checker.check('mailinator.com.evil.example').verdict, 'none');
  assert.equal(checker.check('fakeagg.example').verdict, 'none');
  assert.equal(checker.check('xmailinator.com').verdict, 'none');
});

test('public suffixes are never matched, even when listed', () => {
  const checker = dataset();
  for (const domain of ['co.uk', 'x.co.uk', 'a.b.co.uk', 'foo.ck', 'com.ck', 'www.ck', 'a.www.ck']) {
    assert.equal(checker.check(domain).verdict, 'none', domain);
  }
  // the walk stops at the registrable domain: b.act.edu.au is checked, act.edu.au is not
  const layered = dataset({ high: ['act.edu.au', 'b.act.edu.au'] });
  assert.equal(layered.check('b.act.edu.au').verdict, 'high');
  assert.equal(layered.check('a.b.act.edu.au').verdict, 'high');
  assert.equal(layered.check('act.edu.au').verdict, 'none');
});

test('allowlist overrides every tier, also through a parent', () => {
  const checker = dataset({ high: ['mailinator.com', 'gmail.com', 'sub.relay.example'] });
  assert.deepEqual(checker.check('gmail.com'), { verdict: 'none', disposable: false, matchedDomain: null });
  assert.deepEqual(checker.check('sub.relay.example'), { verdict: 'none', disposable: false, matchedDomain: null });
  assert.deepEqual(checker.check('mail.gmail.com'), { verdict: 'none', disposable: false, matchedDomain: null });
});

test('ours wins over high and medium', () => {
  const checker = dataset({ high: ['ours.example'], medium: ['ours.example'] });
  assert.equal(checker.check('ours.example').verdict, 'ours');
  assert.equal(checker.check('a.ours.example').matchedDomain, 'ours.example');
});
