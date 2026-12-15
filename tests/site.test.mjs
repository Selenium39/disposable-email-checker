import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildPage, buildRobots, buildRoutes, buildSitemap, buildTable, escapeHtml, renderTemplate } from '../scripts/lib/site.mjs';
import { EXAMPLES } from '../src/site/examples.mjs';
import { TABLE_DOMAINS } from '../src/site/table-domains.mjs';
import { DATA, MIT_TEXT as mitText, dataset } from './helpers/dataset.mjs';

const read = (relative) => readFile(new URL('../' + relative, import.meta.url), 'utf8');
const template = await read('src/site/template.html');
const css = await read('src/site/styles.css');
const appJs = await read('src/site/app.js');
const page = (lang) => buildPage(lang, { module: DATA, template, css, appJs, umami: '', mitText });

test('the example table has 20 rows that agree with the checker', () => {
  const rows = buildTable(dataset, DATA.MEDIUM);
  assert.equal(rows.length, 20);
  for (const row of rows) {
    const result = dataset.check(row.domain);
    assert.equal(row.verdict, result.verdict, row.domain);
    assert.equal(row.matchedDomain, result.matchedDomain, row.domain);
  }
  const byDomain = Object.fromEntries(rows.map((row) => [row.domain, row.verdict]));
  for (const verdict of ['high', 'medium', 'none', 'ours']) {
    assert.ok(Object.values(byDomain).includes(verdict), 'table shows ' + verdict);
  }
  assert.equal(byDomain['mailinator.com'], 'high');
  assert.equal(byDomain['gmail.com'], 'none');
  assert.equal(byDomain['chat-tempmail.com'], 'ours');
  for (const domain of TABLE_DOMAINS) assert.ok(domain in byDomain, domain);
});

test('English page', () => {
  const html = page('en');
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<title>[^<]*Disposable Email Checker[^<]*<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]*disposable[^"]*">/i);
  assert.match(html, /<link rel="canonical" href="https:\/\/disposable\.chat-tempmail\.com\/">/);
  assert.match(html, /hreflang="zh-Hans"/);
  assert.match(html, /<a href="https:\/\/chat-tempmail\.com" rel="noopener">/);
  assert.match(html, /id="check-form"/);
  assert.match(html, /GET \/api\/v1\/check\?domain=/);
  assert.match(html, /GET \/api\/v1\/dataset/);
  for (const code of ['missing_domain', 'invalid_domain', 'input_too_long']) assert.ok(html.includes(code), code);
  assert.match(html, /s-maxage=86400/);
  assert.match(html, /application\/ld\+json/);
  assert.match(html, /<link rel="alternate" hreflang="x-default"/);
  assert.doesNotMatch(html, /\{\{/, 'no placeholders left');
  assert.doesNotMatch(html, /REPLACE_WITH/, 'umami placeholder is not emitted');
  assert.equal((html.match(/<tr><td><code>[^<]+<\/code><\/td><td><span class="badge badge-/g) || []).length, 20);
  for (const example of EXAMPLES) assert.ok(html.includes(escapeHtml(example.code)), example.id);
  assert.ok(html.includes(escapeHtml(mitText.trim())), 'MIT notice');
  assert.ok(html.includes('data/domains.txt'));
});

test('Chinese page', () => {
  const html = page('zh');
  assert.match(html, /<html lang="zh-Hans">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/disposable\.chat-tempmail\.com\/zh\/">/);
  assert.match(html, /一次性邮箱检测器/);
  assert.match(html, /hreflang="en"/);
  assert.doesNotMatch(html, /\{\{/);
});

test('examples gate on verdict, not on the boolean', () => {
  // Reading the boolean would look like body.disposable, ["disposable"], { disposable } or disposable = ...
  const readsBoolean = /\.disposable\b|\[["']disposable["']\]|\{\s*disposable\s*[,}]|\bdisposable\s*[:=]/;
  for (const example of EXAMPLES) {
    const logic = example.code
      .split('\n')
      .filter((line) => !line.trim().startsWith('#') && !line.trim().startsWith('//'))
      .join('\n');
    assert.match(logic, /verdict/, example.id);
    assert.doesNotMatch(logic, readsBoolean, example.id + ' must not gate on the disposable boolean');
  }
});

test('renderTemplate escapes values and rejects unknown keys', () => {
  assert.equal(renderTemplate('<p>{{a}}</p>', { a: '<b>&"' }), '<p>&lt;b&gt;&amp;&quot;</p>');
  assert.equal(renderTemplate('<style>{{css}}</style>', { css: 'a > b' }), '<style>a > b</style>');
  assert.throws(() => renderTemplate('{{missing}}', {}), /Missing template value/);
});

test('sitemap, robots and routes', () => {
  const sitemap = buildSitemap('2026-12-15T08:00:00.000Z');
  assert.match(sitemap, /<loc>https:\/\/disposable\.chat-tempmail\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/disposable\.chat-tempmail\.com\/zh\/<\/loc>/);
  assert.match(sitemap, /<lastmod>2026-12-15<\/lastmod>/);
  assert.equal(buildRobots(), 'User-agent: *\nAllow: /\nSitemap: https://disposable.chat-tempmail.com/sitemap.xml\n');
  assert.deepEqual(JSON.parse(buildRoutes()), { version: 1, include: ['/api/*'], exclude: [] });
});
