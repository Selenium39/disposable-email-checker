// Domain sets are stored as bucketed strings instead of a Set so that a cold
// isolate does not have to parse ~110k entries: each tier is an object mapping
// the first two characters of a domain to a newline-delimited block of domains.
// A lookup is one string search inside one small bucket.

export function bucketKey(domain) {
  return domain.slice(0, 2);
}

export function bucketize(domains) {
  const groups = new Map();
  for (const domain of domains) {
    const key = bucketKey(domain);
    let group = groups.get(key);
    if (!group) groups.set(key, (group = []));
    group.push(domain);
  }
  const buckets = {};
  for (const key of [...groups.keys()].sort()) {
    buckets[key] = '\n' + groups.get(key).join('\n') + '\n';
  }
  return buckets;
}

export function inBuckets(buckets, domain) {
  const bucket = buckets[bucketKey(domain)];
  return typeof bucket === 'string' && bucket.includes('\n' + domain + '\n');
}
