#!/usr/bin/env node
// Renders the static site into dist/ from src/site/* and the compiled dataset.
//
//   node scripts/build-site.mjs [--out DIR] [--allow-fixture]
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { umamiTag } from '../src/site/config.mjs';
import { buildPage, buildRobots, buildRoutes, buildSitemap } from './lib/site.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const FAVICON = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Disposable Email Checker">',
  '<rect width="64" height="64" rx="14" fill="#0f172a"/>',
  '<path d="M10 18h44v28H10z" fill="none" stroke="#e2e8f0" stroke-width="4" stroke-linejoin="round"/>',
  '<path d="M10 20l22 16 22-16" fill="none" stroke="#e2e8f0" stroke-width="4" stroke-linejoin="round"/>',
  '<circle cx="46" cy="44" r="12" fill="#22c55e"/>',
  '<path d="M40 44l4 4 8-9" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  '</svg>',
  '',
].join('\n');

function argValue(args, name) {
  const index = args.indexOf(name);
  return index !== -1 && args[index + 1] ? args[index + 1] : null;
}

function read(relative) {
  return readFile(path.join(ROOT, relative), 'utf8');
}

async function main() {
  const args = process.argv.slice(2);
  const outDir = path.resolve(ROOT, argValue(args, '--out') || 'dist');
  const allowFixture = args.includes('--allow-fixture');

  let module;
  try {
    module = await import('../src/generated/dataset.mjs');
  } catch {
    throw new Error('src/generated/dataset.mjs is missing. Run "npm run build:data" first.');
  }
  if (module.META.fixture && !allowFixture) {
    throw new Error('The compiled dataset is a fixture. Run "npm run build:data" for the real lists (or pass --allow-fixture for a local smoke test).');
  }

  const [template, css, appJs, domainsTxt, mitText] = await Promise.all([
    read('src/site/template.html'),
    read('src/site/styles.css'),
    read('src/site/app.js'),
    read('src/generated/domains.txt'),
    read('src/generated/license-medium.txt'),
  ]);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(path.join(outDir, 'zh'), { recursive: true });
  await mkdir(path.join(outDir, 'data'), { recursive: true });

  const page = { module, template, css, appJs, umami: umamiTag(), mitText };
  const files = [
    ['index.html', buildPage('en', page)],
    ['zh/index.html', buildPage('zh', page)],
    ['data/domains.txt', domainsTxt],
    ['_routes.json', buildRoutes()],
    ['robots.txt', buildRobots()],
    ['sitemap.xml', buildSitemap(module.META.builtAt)],
    ['favicon.svg', FAVICON],
  ];
  for (const [name, content] of files) await writeFile(path.join(outDir, name), content);

  const umami = umamiTag();
  console.log('[build:site] wrote ' + files.length + ' files to ' + path.relative(ROOT, outDir) + (module.META.fixture ? ' (FIXTURE dataset)' : ''));
  console.log('[build:site] umami: ' + (umami ? 'enabled' : 'not emitted (placeholder website-id / script url in src/site/config.mjs)'));
}

main().catch((error) => {
  console.error('[build:site] FAILED: ' + (error && error.message ? error.message : String(error)));
  process.exit(1);
});
