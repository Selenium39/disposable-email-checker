// Synthetic upstream lists for offline development and for the tests.
// NEVER deployable: the compiled meta is marked fixture: true, and the site
// build and the deploy script refuse to run with it.

const KNOWN_HIGH = [
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'tempmail.plus',
  'trashmail.com',
  'sharklasers.com',
  'maildrop.cc',
  'mailnesia.com',
  'throwawaymail.com',
];

// Domains that only exist in the fixture's medium tier.
const KNOWN_MEDIUM = ['mohmal.com', 'tempinbox-fixture.net', 'throwaway-fixture.org'];

// Lines that exercise the parser: comments, blanks, bad syntax, mixed case.
const NOISE = ['', '# comment line', 'NOT A DOMAIN', 'bad..domain.com', 'Mixed.Case-Fixture.NET', '-leading.com', 'user@example.com'];

const SYLLABLES = [
  'ma', 'il', 'te', 'mp', 'tr', 'sh', 'sp', 'am', 'bo', 'gu', 'er', 'ri', 'lla', 'yo', 'pm', 'in', 'at', 'or', 'co', 'de',
  'dis', 'pos', 'able', 'burn', 'jet', 'box', 'no', 'ta', 'lis', 'ho', 'tt', 'ln', 'ck', 'rd', 'st', 'pr', 'ev', 'ac', 'me',
  'mo', 'fu', 'll', 'ga', 'wa', 'ste', 'ra', 'ki', 'zu', 'qi', 'xe', 'vo', 'lu', 'ni', 'sa', 'to', 'ri', 'ne', 'ba', 'ki',
];

const TLDS = [
  ['com', 45], ['net', 7], ['org', 5], ['xyz', 6], ['top', 5], ['info', 4], ['online', 4], ['site', 3], ['shop', 2],
  ['icu', 2], ['buzz', 2], ['club', 2], ['live', 2], ['me', 2], ['co', 2], ['io', 1], ['app', 1], ['cc', 1], ['su', 1],
  ['ru', 1], ['de', 1], ['uk', 1],
];

const FIXTURE_MIT = [
  'MIT License',
  '',
  'Copyright (c) 2026 fixture contributor (synthetic data, not an upstream project)',
  '',
  'Permission is hereby granted, free of charge, to any person obtaining a copy',
  'of this software and associated documentation files (the "Software"), to deal',
  'in the Software without restriction, including without limitation the rights',
  'to use, copy, modify, merge, publish, distribute, sublicense, and/or sell',
  'copies of the Software, and to permit persons to whom the Software is',
  'furnished to do so, subject to the following conditions:',
  '',
  'The above copyright notice and this permission notice shall be included in all',
  'copies or substantial portions of the Software.',
  '',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
  'IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,',
  'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE',
  'AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER',
  'LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,',
  'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE',
  'SOFTWARE.',
].join('\n');

function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickTld(rand) {
  let roll = rand() * 100;
  for (const [tld, weight] of TLDS) {
    roll -= weight;
    if (roll < 0) return tld;
  }
  return 'com';
}

function makeDomain(rand) {
  const syllables = 2 + Math.floor(rand() * 4);
  let label = '';
  for (let i = 0; i < syllables; i++) label += SYLLABLES[Math.floor(rand() * SYLLABLES.length)];
  if (rand() < 0.3) label += '-' + SYLLABLES[Math.floor(rand() * SYLLABLES.length)] + SYLLABLES[Math.floor(rand() * SYLLABLES.length)];
  if (rand() < 0.2) label += String(Math.floor(rand() * 1000));
  return label.slice(0, 40) + '.' + pickTld(rand);
}

export function makeFixture(options) {
  const opts = options || {};
  const highCount = opts.highCount === undefined ? 11000 : opts.highCount;
  const mediumCount = opts.mediumCount === undefined ? 110000 : opts.mediumCount;
  const rand = mulberry32(opts.seed === undefined ? 20261215 : opts.seed);

  const high = new Set(KNOWN_HIGH);
  while (high.size < highCount) high.add(makeDomain(rand));
  const medium = new Set(KNOWN_MEDIUM);
  while (medium.size < mediumCount) medium.add(makeDomain(rand));
  // Realistic overlap: part of the curated list also shows up in the aggregate.
  for (const domain of KNOWN_HIGH) medium.add(domain);

  return {
    highText: [...high].join('\n') + '\n' + NOISE.join('\n') + '\n',
    mediumText: [...medium].join('\n') + '\n' + NOISE.join('\n') + '\n',
    mitText: FIXTURE_MIT,
  };
}
