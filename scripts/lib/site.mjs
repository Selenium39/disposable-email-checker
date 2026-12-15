// Pure rendering helpers for the static site.
import { createDataset } from '../../src/lib/dataset.js';
import { buildDatasetBody } from '../../src/lib/handlers.js';
import { SITE_NAME, SITE_ORIGIN } from '../../src/site/config.mjs';
import { EXAMPLES } from '../../src/site/examples.mjs';
import { LOCALES } from '../../src/site/i18n.mjs';
import { MEDIUM_CANDIDATES, TABLE_DOMAINS, VERDICT_ORDER } from '../../src/site/table-domains.mjs';

// Inserted without HTML escaping (they are generated here, not user input).
const RAW_KEYS = new Set(['css', 'appJs', 'jsonLd', 'umami', 'examples', 'dataRows', 'tableRows', 'appI18n']);

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

export function flatten(object, prefix, out) {
  const target = out || {};
  for (const [key, value] of Object.entries(object)) {
    const name = prefix ? prefix + '.' + key : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value, name, target);
    else if (typeof value === 'string' || typeof value === 'number') target[name] = String(value);
  }
  return target;
}

export function format(text, numbers) {
  return String(text).replace(/\{(\w+)\}/g, (match, key) => (Object.prototype.hasOwnProperty.call(numbers, key) ? numbers[key] : match));
}

export function renderTemplate(template, values) {
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, key) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) throw new Error('Missing template value: ' + key);
    return RAW_KEYS.has(key) ? String(values[key]) : escapeHtml(values[key]);
  });
}

const number = (value) => Number(value).toLocaleString('en-US');

function safeJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

// A stable medium-tier example for the table: the first candidate whose
// verdict is "medium", otherwise the first medium-only entry in the dataset.
export function pickMediumExample(dataset, mediumBuckets) {
  for (const candidate of MEDIUM_CANDIDATES) {
    if (dataset.check(candidate).verdict === 'medium') return candidate;
  }
  for (const key of Object.keys(mediumBuckets)) {
    for (const domain of mediumBuckets[key].split('\n')) {
      if (domain && dataset.check(domain).verdict === 'medium') return domain;
    }
  }
  return null;
}

// The table is produced by running the API's own checker over the compiled dataset.
export function buildTable(dataset, mediumBuckets) {
  const domains = TABLE_DOMAINS.slice();
  const medium = pickMediumExample(dataset, mediumBuckets);
  if (medium) domains.push(medium);
  const rows = domains.map((domain) => {
    const result = dataset.check(domain);
    return { domain, verdict: result.verdict, matchedDomain: result.matchedDomain };
  });
  return rows.sort((a, b) => VERDICT_ORDER.indexOf(a.verdict) - VERDICT_ORDER.indexOf(b.verdict));
}

function tableRowsHtml(rows, locale) {
  return rows
    .map(
      (row) =>
        '<tr><td><code>' +
        escapeHtml(row.domain) +
        '</code></td><td><span class="badge badge-' +
        row.verdict +
        '">' +
        escapeHtml(locale.table.verdict[row.verdict]) +
        '</span></td><td>' +
        escapeHtml(locale.table.action[row.verdict]) +
        '</td></tr>',
    )
    .join('\n');
}

function dataRowsHtml(meta, locale) {
  return meta.sources
    .map((source) => {
      const name = source.tier === 'ours' ? locale.data.oursSource : source.name;
      const license = source.tier === 'ours' ? locale.data.oursLicense : source.license;
      return (
        '<tr><td><code>' +
        escapeHtml(source.tier) +
        '</code></td><td><a href="' +
        escapeHtml(source.url) +
        '" rel="noopener">' +
        escapeHtml(name) +
        '</a></td><td>' +
        escapeHtml(license) +
        '</td><td>' +
        number(source.entries) +
        '</td><td><code class="hash">' +
        escapeHtml(source.sha256 || '') +
        '</code></td></tr>'
      );
    })
    .join('\n');
}

function examplesHtml() {
  return EXAMPLES.map(
    (example) => '<div class="example"><h4>' + escapeHtml(example.label) + '</h4><pre><code>' + escapeHtml(example.code) + '</code></pre></div>',
  ).join('\n');
}

function buildJsonLd(locale, canonical, numbers) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: canonical,
        description: locale.meta.description,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any',
        inLanguage: locale.htmlLang,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: locale.faq.items.map(([question, answer]) => ({
          '@type': 'Question',
          name: format(question, numbers),
          acceptedAnswer: { '@type': 'Answer', text: format(answer, numbers) },
        })),
      },
    ],
  };
}

export function buildPage(lang, { module, template, css, appJs, umami, mitText }) {
  const locale = LOCALES[lang];
  if (!locale) throw new Error('Unknown locale: ' + lang);
  const meta = module.META;
  const dataset = createDataset(module);
  const numbers = {
    total: number(meta.total),
    high: number(meta.tiers.high),
    medium: number(meta.tiers.medium),
    ours: number(meta.tiers.ours),
    n: number(meta.tiers.allowlist),
    builtAt: meta.builtAt,
  };

  const values = flatten(locale);
  for (const key of Object.keys(values)) values[key] = format(values[key], numbers);
  locale.faq.items.forEach(([question, answer], index) => {
    values['faq.q' + (index + 1)] = format(question, numbers);
    values['faq.a' + (index + 1)] = format(answer, numbers);
  });

  const verdicts = {};
  for (const verdict of VERDICT_ORDER) {
    verdicts[verdict] = {
      label: locale.table.verdict[verdict],
      meaning: locale.legend[verdict].meaning,
      action: locale.legend[verdict].action,
    };
  }

  const canonical = SITE_ORIGIN + locale.path;
  const other = LOCALES[lang === 'en' ? 'zh' : 'en'];
  Object.assign(values, {
    lang: locale.htmlLang,
    canonical,
    enCanonical: SITE_ORIGIN + LOCALES.en.path,
    zhCanonical: SITE_ORIGIN + LOCALES.zh.path,
    home: locale.path,
    otherHome: other.path,
    otherLangCode: other.htmlLang,
    css,
    appJs,
    umami: umami || '',
    jsonLd: safeJson(buildJsonLd(locale, canonical, numbers)),
    appI18n: safeJson({ ...locale.app, verdicts }),
    'api.dataset.response': JSON.stringify(buildDatasetBody(meta), null, 2),
    builtAt: meta.builtAt,
    builtAtHuman: meta.builtAt.replace('T', ' ').replace(/\.\d+Z$/, ' UTC'),
    total: numbers.total,
    highCount: numbers.high,
    mediumCount: numbers.medium,
    oursCount: numbers.ours,
    tableRows: tableRowsHtml(buildTable(dataset, module.MEDIUM), locale),
    dataRows: dataRowsHtml(meta, locale),
    examples: examplesHtml(),
    mitNotice: mitText,
  });
  return renderTemplate(template, values);
}

export function buildSitemap(builtAt) {
  const lastmod = String(builtAt).slice(0, 10);
  const locales = Object.values(LOCALES);
  const urls = locales.map((locale) => {
    const links = locales
      .map((alternate) => '    <xhtml:link rel="alternate" hreflang="' + alternate.htmlLang + '" href="' + SITE_ORIGIN + alternate.path + '"/>')
      .join('\n');
    return '  <url>\n    <loc>' + SITE_ORIGIN + locale.path + '</loc>\n' + links + '\n    <lastmod>' + lastmod + '</lastmod>\n    <changefreq>daily</changefreq>\n  </url>';
  });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
  );
}

export function buildRobots() {
  return 'User-agent: *\nAllow: /\nSitemap: ' + SITE_ORIGIN + '/sitemap.xml\n';
}

// Only /api/* reaches the Functions; every other path is served as a static asset.
export function buildRoutes() {
  return JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }, null, 2) + '\n';
}
