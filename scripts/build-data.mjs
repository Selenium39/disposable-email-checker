#!/usr/bin/env node
// Downloads the upstream lists, validates them and compiles the dataset.
//
//   node scripts/build-data.mjs              real lists (needs network)
//   node scripts/build-data.mjs --fixture    synthetic lists (offline, never deployable)
//   node scripts/build-data.mjs --out DIR    write somewhere else (used by the tests)
//
// Outputs in src/generated: dataset.mjs (imported by the Functions and the site
// build), meta.json (small summary), domains.txt (public download) and
// license-medium.txt (the upstream MIT notice).
// Nothing is written unless the thresholds pass, so a failed build can never
// publish an empty or short list.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createPublicSuffixMatcher } from '../src/lib/psl.js';
import {
  MIN_HIGH,
  MIN_TOTAL,
  assertMitLicense,
  buildEffectiveTiers,
  parseDomainList,
  renderDatasetModule,
  renderDomainsTxt,
  validateThresholds,
} from './lib/compile.mjs';
import { makeFixture } from './lib/fixture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = 'https://raw.githubusercontent.com/';
const USER_AGENT = 'disposable-email-checker-build (+https://disposable.chat-tempmail.com)';

// The first candidate that answers with a non-empty body wins; the URL that
// was actually used is recorded in meta.json.
const SOURCES = {
  high: {
    tier: 'high',
    name: 'disposable-email-domains/disposable-email-domains',
    url: 'https://github.com/disposable-email-domains/disposable-email-domains',
    license: 'CC0-1.0',
    env: 'DEC_HIGH_URL',
    candidates: [
      // 上游实际文件（2026-12-15 核实）：仓库根 disposable_email_blocklist.conf
      RAW + 'disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf',
      RAW + 'disposable-email-domains/disposable-email-domains/main/domains.txt',
    ],
  },
  medium: {
    tier: 'medium',
    name: 'disposable/disposable-email-domains',
    url: 'https://github.com/disposable/disposable-email-domains',
    license: 'MIT',
    env: 'DEC_MEDIUM_URL',
    candidates: [
      RAW + 'disposable/disposable-email-domains/main/domains.txt',
      RAW + 'disposable/disposable-email-domains/master/domains.txt',
    ],
  },
};

const MEDIUM_LICENSE_ENV = 'DEC_MEDIUM_LICENSE_URL';
const MEDIUM_LICENSE_URLS = [
  RAW + 'disposable/disposable-email-domains/main/LICENSE',
  RAW + 'disposable/disposable-email-domains/main/LICENSE.md',
  RAW + 'disposable/disposable-email-domains/main/LICENSE.txt',
  RAW + 'disposable/disposable-email-domains/master/LICENSE',
];

function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

async function download(urls, label) {
  const failures = [];
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(60000),
        headers: { 'user-agent': USER_AGENT },
      });
      if (!response.ok) {
        failures.push(url + ' -> HTTP ' + response.status);
        continue;
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length === 0) {
        failures.push(url + ' -> empty body');
        continue;
      }
      return { url, text: new TextDecoder('utf-8').decode(bytes), sha256: sha256(bytes) };
    } catch (error) {
      failures.push(url + ' -> ' + (error && error.message ? error.message : String(error)));
    }
  }
  throw new Error('Could not download ' + label + ':\n  ' + failures.join('\n  '));
}

async function downloadSource(source) {
  const urls = process.env[source.env] ? [process.env[source.env]] : source.candidates;
  const result = await download(urls, 'the ' + source.tier + ' list (' + source.name + ')');
  return { ...source, downloadUrl: result.url, text: result.text, sha256: result.sha256 };
}

function readRepoFile(relative) {
  return readFile(path.join(ROOT, relative), 'utf8');
}

function argValue(args, name) {
  const index = args.indexOf(name);
  return index !== -1 && args[index + 1] ? args[index + 1] : null;
}

async function writeAtomic(file, content) {
  const temporary = file + '.tmp';
  await writeFile(temporary, content);
  await rename(temporary, file);
}

function describe(label, source, parsed) {
  console.log('[build:data] ' + label + ': ' + source.downloadUrl);
  console.log('[build:data]   sha256  ' + source.sha256);
  console.log(
    '[build:data]   entries ' +
      parsed.domains.size +
      ' (dropped: invalid ' + parsed.stats.invalid + ', public suffix ' + parsed.stats.publicSuffix + ', duplicate ' + parsed.stats.duplicates + ')',
  );
}

async function main() {
  const args = process.argv.slice(2);
  const fixture = args.includes('--fixture');
  const outDir = path.resolve(ROOT, argValue(args, '--out') || 'src/generated');

  const [allowlistText, oursText, pslText] = await Promise.all([
    readRepoFile('data/allowlist.txt'),
    readRepoFile('ours.txt'),
    readRepoFile('data/public-suffixes.txt'),
  ]);
  const psl = createPublicSuffixMatcher(pslText);
  const allowlist = parseDomainList(allowlistText, psl.isPublicSuffix);
  const ours = parseDomainList(oursText, psl.isPublicSuffix);
  if (allowlist.domains.size === 0) throw new Error('data/allowlist.txt contains no valid domains');
  if (ours.domains.size === 0) throw new Error('ours.txt contains no valid domains');

  let high;
  let medium;
  let mitText;
  if (fixture) {
    const made = makeFixture();
    high = {
      tier: 'high',
      name: 'fixture (synthetic list)',
      url: 'fixture://high',
      license: 'CC0-1.0 (fixture)',
      downloadUrl: 'fixture://high',
      text: made.highText,
      sha256: sha256(made.highText),
    };
    medium = {
      tier: 'medium',
      name: 'fixture (synthetic list)',
      url: 'fixture://medium',
      license: 'MIT (fixture)',
      downloadUrl: 'fixture://medium',
      text: made.mediumText,
      sha256: sha256(made.mediumText),
    };
    mitText = made.mitText;
  } else {
    const [highDownload, mediumDownload, licenseDownload] = await Promise.all([
      downloadSource(SOURCES.high),
      downloadSource(SOURCES.medium),
      download(
        process.env[MEDIUM_LICENSE_ENV] ? [process.env[MEDIUM_LICENSE_ENV]] : MEDIUM_LICENSE_URLS,
        'the medium tier LICENSE file',
      ),
    ]);
    assertMitLicense(licenseDownload.text);
    high = highDownload;
    medium = mediumDownload;
    mitText = licenseDownload.text;
  }

  const highParsed = parseDomainList(high.text, psl.isPublicSuffix);
  const mediumParsed = parseDomainList(medium.text, psl.isPublicSuffix);
  const tiers = buildEffectiveTiers({
    high: highParsed.domains,
    medium: mediumParsed.domains,
    ours: ours.domains,
    allowlist: allowlist.domains,
  });
  const total = tiers.high.size + tiers.medium.size + tiers.ours.size;
  validateThresholds({ high: tiers.high.size, total });

  const meta = {
    fixture,
    builtAt: new Date().toISOString(),
    total,
    tiers: { high: tiers.high.size, medium: tiers.medium.size, ours: tiers.ours.size, allowlist: tiers.allowlist.size },
    datasetHash: sha256([high.sha256, medium.sha256, sha256(oursText), sha256(allowlistText), sha256(pslText)].join(':')),
    sources: [
      {
        tier: 'high',
        name: high.name,
        url: high.url,
        downloadUrl: high.downloadUrl,
        license: high.license,
        sha256: high.sha256,
        entries: highParsed.domains.size,
      },
      {
        tier: 'medium',
        name: medium.name,
        url: medium.url,
        downloadUrl: medium.downloadUrl,
        license: medium.license,
        sha256: medium.sha256,
        entries: mediumParsed.domains.size,
      },
      {
        tier: 'ours',
        name: 'chat-tempmail.com receiving domain pool',
        url: 'https://chat-tempmail.com',
        source: 'ours.txt',
        license: 'Maintained by chat-tempmail.com',
        sha256: sha256(oursText),
        entries: ours.domains.size,
      },
    ],
    license:
      'high tier: CC0-1.0; medium tier: MIT (full notice in the header of /data/domains.txt); ours: chat-tempmail.com receiving domain pool',
  };

  const all = [...tiers.high, ...tiers.medium, ...tiers.ours];
  await mkdir(outDir, { recursive: true });
  const outputs = [
    ['dataset.mjs', renderDatasetModule({ meta, publicSuffixes: pslText, tiers })],
    ['meta.json', JSON.stringify(meta, null, 2) + '\n'],
    ['domains.txt', renderDomainsTxt({ meta, domains: all, mitText })],
    ['license-medium.txt', mitText.replace(/\r\n/g, '\n').trim() + '\n'],
  ];
  for (const [name, content] of outputs) await writeAtomic(path.join(outDir, name), content);

  console.log('[build:data] node ' + process.version + (fixture ? ' (FIXTURE: synthetic lists, not deployable)' : ''));
  describe('high  ', high, highParsed);
  describe('medium', medium, mediumParsed);
  console.log('[build:data] ours: ours.txt, entries ' + ours.domains.size);
  console.log(
    '[build:data] effective tiers: high ' + tiers.high.size + ', medium ' + tiers.medium.size + ', ours ' + tiers.ours.size + ' (allowlist ' + tiers.allowlist.size + ')',
  );
  console.log('[build:data] total ' + total + ' (gate: high >= ' + MIN_HIGH + ', total >= ' + MIN_TOTAL + ') OK');
  for (const [name, content] of outputs) {
    const bytes = Buffer.byteLength(content);
    // The gzip size is what counts for the Workers script size limit.
    const gzip = name === 'dataset.mjs' ? ', ' + gzipSync(Buffer.from(content), { level: 9 }).length + ' bytes gzip' : '';
    console.log('[build:data] wrote ' + path.relative(ROOT, path.join(outDir, name)) + ' (' + bytes + ' bytes' + gzip + ')');
  }
}

main().catch((error) => {
  console.error('[build:data] FAILED: ' + (error && error.message ? error.message : String(error)));
  process.exit(1);
});
