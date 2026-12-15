#!/usr/bin/env node
// Replaces data/public-suffixes.txt with the multi-label ICANN rules from the
// official Public Suffix List (https://publicsuffix.org/list/publicsuffix.dat, MPL-2.0).
// Needs network access. Run it occasionally; the build only reads the file.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PSL_URL = 'https://publicsuffix.org/list/publicsuffix.dat';

// Keeps the rules of the ICANN section that have two or more labels. Single-label
// rules are implicit for the matcher and are left out.
export function extractIcanRules(text) {
  const rules = new Set();
  let inIcan = false;
  for (const rawLine of String(text).split('\n')) {
    const line = rawLine.trim();
    if (line.startsWith('//')) {
      if (line.includes('===BEGIN ICANN DOMAINS===')) inIcan = true;
      else if (line.includes('===END ICANN DOMAINS===')) inIcan = false;
      continue;
    }
    if (!inIcan || line === '') continue;
    const rule = line.split(/\s+/)[0].toLowerCase();
    if (rule.includes('.')) rules.add(rule);
  }
  return [...rules].sort();
}

async function main() {
  const response = await fetch(PSL_URL, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error('Could not download the Public Suffix List: HTTP ' + response.status);
  const rules = extractIcanRules(await response.text());
  if (rules.length < 500) throw new Error('Unexpectedly few rules (' + rules.length + '); refusing to overwrite data/public-suffixes.txt');
  const header = [
    '# Multi-label public suffixes from the ICANN section of the Public Suffix List.',
    '# Source: https://publicsuffix.org/list/publicsuffix.dat (MPL-2.0), fetched ' + new Date().toISOString().slice(0, 10) + '.',
    '# One rule per line. "*" as the leftmost label is a wildcard; a leading "!" marks an exception.',
    '# Single-label rules are implicit and are not listed.',
  ];
  await writeFile(path.join(ROOT, 'data/public-suffixes.txt'), header.join('\n') + '\n' + rules.join('\n') + '\n');
  console.log('[update:psl] wrote ' + rules.length + ' rules to data/public-suffixes.txt');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('[update:psl] FAILED: ' + (error && error.message ? error.message : String(error)));
    process.exit(1);
  });
}
