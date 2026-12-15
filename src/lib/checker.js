// Verdict logic shared by the API and the static page generator.
import { createPublicSuffixMatcher } from './psl.js';
import { inBuckets } from './buckets.js';

const NO_MATCH = { verdict: 'none', disposable: false, matchedDomain: null };

// Each tier is a bucketed domain set (see buckets.js).
export function createChecker({ high = {}, medium = {}, ours = {}, allowlist = {}, publicSuffixes = '' }) {
  const psl = createPublicSuffixMatcher(publicSuffixes);

  // domain must already be normalised (lowercase ASCII, no trailing dot).
  // Candidates are the exact domain first, then each parent up to the
  // registrable domain; public suffixes are never candidates. The allowlist
  // is a hard guardrail and is checked at every level first; then the first
  // (most specific) tier hit decides the verdict.
  function check(domain) {
    const labels = domain.split('.');
    const lastIndex = psl.suffixIndex(labels) - 1;
    const candidates = [];
    for (let i = 0; i <= lastIndex; i++) candidates.push(i === 0 ? domain : labels.slice(i).join('.'));
    for (const candidate of candidates) {
      if (inBuckets(allowlist, candidate)) return NO_MATCH;
    }
    for (const candidate of candidates) {
      if (inBuckets(ours, candidate)) return { verdict: 'ours', disposable: true, matchedDomain: candidate };
      if (inBuckets(high, candidate)) return { verdict: 'high', disposable: true, matchedDomain: candidate };
      if (inBuckets(medium, candidate)) return { verdict: 'medium', disposable: true, matchedDomain: candidate };
    }
    return NO_MATCH;
  }

  return { check, isPublicSuffix: psl.isPublicSuffix };
}
