// Small HTTP helpers shared by the Pages Functions. Web-standard only, so the
// same code runs under Node.js in the unit tests.

export const CACHE_CONTROL = 'public, s-maxage=86400';
export const CORS_HEADERS = { 'access-control-allow-origin': '*' };

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
  ...CORS_HEADERS,
};

export function jsonResponse(body, options) {
  const status = (options && options.status) || 200;
  const headers = { ...BASE_HEADERS, ...((options && options.headers) || {}) };
  return new Response(JSON.stringify(body), { status, headers });
}

export function notModifiedResponse(etag) {
  return new Response(null, { status: 304, headers: { etag, 'cache-control': CACHE_CONTROL, ...CORS_HEADERS } });
}

export function preflightResponse() {
  return new Response(null, {
    status: 204,
    headers: { ...CORS_HEADERS, 'access-control-allow-methods': 'GET, HEAD, OPTIONS', 'access-control-max-age': '86400' },
  });
}

// FNV-1a (32-bit): a cheap, stable per-domain suffix for the ETag. It only has
// to distinguish inputs, not resist collisions.
export function fnv1a32(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

// Derived from the dataset hash (itself derived from the upstream file hashes),
// so every ETag changes exactly when the data changes.
export function datasetEtag(meta, suffix) {
  return '"' + String(meta.datasetHash).slice(0, 16) + (suffix ? '-' + suffix : '') + '"';
}
