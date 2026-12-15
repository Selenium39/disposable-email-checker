// Input normalisation for the check API.
// Accepts a bare domain or a full email address and returns a canonical
// lowercase ASCII (punycode) domain, or a machine-readable error code.

export const MAX_INPUT_LENGTH = 320;
export const MAX_DOMAIN_LENGTH = 253;
export const MAX_LABEL_LENGTH = 63;

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const NON_ASCII_RE = /[^\x00-\x7f]/;
// Legal in a Unicode domain: ASCII letters, digits, dots and any non-ASCII
// code unit (the WHATWG URL parser applies IDNA to those).
const FORBIDDEN_ASCII_RE = /[^a-z0-9.\x80-\uffff]/;
const NUMERIC_TLD_RE = /^\d+$/;

function invalid(detail) {
  return { ok: false, code: 'invalid_domain', detail };
}

function stripTrailingDots(value) {
  return value.replace(/\.+$/, '');
}

export function isValidAsciiDomain(domain) {
  if (typeof domain !== 'string' || domain.length === 0 || domain.length > MAX_DOMAIN_LENGTH) return false;
  const labels = domain.split('.');
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (label.length === 0 || label.length > MAX_LABEL_LENGTH || !LABEL_RE.test(label)) return false;
  }
  // A numeric last label means an IPv4 address, not a domain name.
  return !NUMERIC_TLD_RE.test(labels[labels.length - 1]);
}

// Syntax-only normalisation. options.stripLocalPart = false is used when
// parsing list files, where an "@" means a malformed entry rather than an email.
export function toAsciiDomain(input, options) {
  const stripLocalPart = !options || options.stripLocalPart !== false;
  if (typeof input !== 'string') return { ok: false, code: 'missing_domain' };
  if (input.length > MAX_INPUT_LENGTH) return { ok: false, code: 'input_too_long' };
  let value = input.trim();
  if (value === '') return { ok: false, code: 'missing_domain' };
  value = value.toLowerCase();

  const at = value.indexOf('@');
  if (at !== -1) {
    if (!stripLocalPart) return invalid('email');
    // Exactly one "@", with a non-empty local part and host.
    if (at === 0 || at === value.length - 1 || value.indexOf('@', at + 1) !== -1) return invalid('email');
    value = value.slice(at + 1);
  }

  value = stripTrailingDots(value);
  if (value === '') return invalid('syntax');

  if (NON_ASCII_RE.test(value)) {
    if (FORBIDDEN_ASCII_RE.test(value)) return invalid('charset');
    let ascii;
    try {
      // WHATWG URL host parsing = UTS #46 ToASCII (punycode). Available in both
      // Node.js and the Workers runtime without nodejs_compat.
      ascii = new URL('http://' + value).hostname;
    } catch {
      return invalid('idn');
    }
    value = stripTrailingDots(ascii.toLowerCase());
  }

  if (!isValidAsciiDomain(value)) return invalid('syntax');
  return { ok: true, domain: value };
}

// Full normalisation for API input: syntax plus the public-suffix rule
// (a public suffix such as co.uk is not a registrable domain).
export function normalizeDomain(input, isPublicSuffix) {
  const result = toAsciiDomain(input);
  if (result.ok && typeof isPublicSuffix === 'function' && isPublicSuffix(result.domain)) {
    return invalid('public_suffix');
  }
  return result;
}
