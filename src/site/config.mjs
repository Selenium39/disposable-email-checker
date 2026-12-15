// Site-wide constants.
export const SITE_ORIGIN = 'https://disposable.chat-tempmail.com';
export const SITE_NAME = 'Disposable Email Checker';

// Umami analytics, shared with chat-tempmail.com: one website-id, separated by
// hostname. Copy both values from the chat-tempmail.com deploy config. While
// either one is still the placeholder, the script tag is left out of the page.
export const UMAMI_SCRIPT_URL = 'https://umami.selenium39.me/script.js';
export const UMAMI_WEBSITE_ID = '7a287b36-c5a5-41dd-9b39-d90d0cb70cce';

function escapeAttribute(value) {
  return String(value).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
}

export function umamiTag() {
  const filled = (value) => typeof value === 'string' && value !== '' && !value.startsWith('REPLACE_');
  if (!filled(UMAMI_SCRIPT_URL) || !filled(UMAMI_WEBSITE_ID)) return '';
  return '<script defer src="' + escapeAttribute(UMAMI_SCRIPT_URL) + '" data-website-id="' + escapeAttribute(UMAMI_WEBSITE_ID) + '"></script>';
}
