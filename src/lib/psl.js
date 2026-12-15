// Minimal Public Suffix List matcher (ICANN rules only).
// Supports plain rules ("co.uk"), wildcard rules ("*.ck") and exception rules
// ("!www.ck"). Single-label rules ("com") are implicit: the last label of any
// name is always a public suffix.

export function createPublicSuffixMatcher(rulesText) {
  const concrete = new Set();
  const wildcard = new Set();
  const exceptions = [];

  for (const rawLine of String(rulesText).split('\n')) {
    const rule = rawLine.trim().toLowerCase();
    if (rule === '' || rule.startsWith('#')) continue;
    if (rule.startsWith('!')) exceptions.push(rule.slice(1).split('.'));
    else if (rule.startsWith('*.')) wildcard.add(rule.slice(2));
    else if (rule.includes('.')) concrete.add(rule);
  }

  function matchesRight(ruleLabels, labels, offset) {
    for (let i = 0; i < ruleLabels.length; i++) {
      if (ruleLabels[i] !== labels[offset + i]) return false;
    }
    return true;
  }

  // Returns the index of the first label of the public suffix, so that
  // labels.slice(index) is the public suffix and labels.slice(index - 1) is
  // the registrable domain.
  function suffixIndex(labels) {
    const n = labels.length;
    // An exception rule wins over every other rule; its public suffix is the
    // rule without its leftmost label.
    for (const rule of exceptions) {
      if (rule.length <= n && matchesRight(rule, labels, n - rule.length)) {
        return n - rule.length + 1;
      }
    }
    // The longest matching rule wins: walk from the full name downwards.
    for (let i = 0; i <= n - 2; i++) {
      if (concrete.has(labels.slice(i).join('.')) || wildcard.has(labels.slice(i + 1).join('.'))) return i;
    }
    return n - 1;
  }

  function isPublicSuffix(domain) {
    return suffixIndex(domain.split('.')) === 0;
  }

  return { suffixIndex, isPublicSuffix };
}
