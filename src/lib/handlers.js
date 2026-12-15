// Request handlers for the Pages Functions. No platform imports: the Functions
// in functions/api/v1/ are thin wrappers around these.
import { CACHE_CONTROL, datasetEtag, fnv1a32, jsonResponse, notModifiedResponse } from './http.js';

const ERROR_MESSAGES = {
  missing_domain: 'Query parameter "domain" is required.',
  invalid_domain: 'Query parameter "domain" is not a valid domain name.',
  input_too_long: 'Query parameter "domain" must be 320 characters or fewer.',
};

const INVALID_DETAILS = {
  email: 'Query parameter "domain" is not a valid email address or domain.',
  charset: 'Query parameter "domain" contains characters that are not allowed in a domain name.',
  idn: 'Query parameter "domain" could not be converted to punycode.',
  public_suffix: 'Query parameter "domain" is a public suffix, not a registrable domain.',
  syntax: 'Query parameter "domain" is not a valid domain name.',
};

function errorResponse(result) {
  const message =
    result.code === 'invalid_domain'
      ? INVALID_DETAILS[result.detail] || ERROR_MESSAGES.invalid_domain
      : ERROR_MESSAGES[result.code];
  return jsonResponse({ error: { code: result.code, message } }, { status: 400, headers: { 'cache-control': 'no-store' } });
}

// GET /api/v1/check?domain=
export function createCheckHandler(dataset) {
  return function onRequestGet(context) {
    const request = context.request;
    const raw = new URL(request.url).searchParams.get('domain');
    const normalized = dataset.normalize(raw);
    if (!normalized.ok) return errorResponse(normalized);

    const result = dataset.check(normalized.domain);
    const etag = datasetEtag(dataset.meta, fnv1a32(normalized.domain));
    if (request.headers.get('if-none-match') === etag) return notModifiedResponse(etag);

    return jsonResponse(
      {
        domain: normalized.domain,
        disposable: result.disposable,
        verdict: result.verdict,
        matchedDomain: result.matchedDomain,
      },
      { headers: { 'cache-control': CACHE_CONTROL, etag } },
    );
  };
}

// Body of GET /api/v1/dataset. The page renders the same object as its
// example, so the documentation cannot drift from the endpoint.
export function buildDatasetBody(meta) {
  return {
    builtAt: meta.builtAt,
    total: meta.total,
    tiers: meta.tiers,
    sources: meta.sources,
    license: meta.license,
    download: '/data/domains.txt',
  };
}

// GET /api/v1/dataset
export function createDatasetHandler(dataset) {
  const meta = dataset.meta;
  const body = buildDatasetBody(meta);
  const etag = datasetEtag(meta);
  return function onRequestGet(context) {
    if (context.request.headers.get('if-none-match') === etag) return notModifiedResponse(etag);
    return jsonResponse(body, { headers: { 'cache-control': CACHE_CONTROL, etag } });
  };
}
