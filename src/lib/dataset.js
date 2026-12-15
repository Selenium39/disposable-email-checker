// Wires the generated dataset module (src/generated/dataset.mjs) to the checker.
import { createChecker } from './checker.js';
import { normalizeDomain } from './normalize.js';

export function createDataset(module) {
  const checker = createChecker({
    high: module.HIGH,
    medium: module.MEDIUM,
    ours: module.OURS,
    allowlist: module.ALLOWLIST,
    publicSuffixes: module.PUBLIC_SUFFIXES,
  });
  return {
    meta: module.META,
    check: checker.check,
    normalize: (input) => normalizeDomain(input, checker.isPublicSuffix),
  };
}
