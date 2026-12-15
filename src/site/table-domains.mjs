// The example table on the page: 19 fixed domains plus one medium-tier example
// picked at build time (see scripts/lib/site.mjs). Verdicts are not stored
// here; they are computed from the compiled dataset with the API's own logic.
export const TABLE_DOMAINS = [
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'tempmail.plus',
  'trashmail.com',
  'sharklasers.com',
  'maildrop.cc',
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'proton.me',
  'duck.com',
  'mozmail.com',
  'simplelogin.com',
  'addy.io',
  'chat-tempmail.com',
];

// Tried in order; the first one whose verdict is "medium" in the current
// dataset becomes the medium row. If none qualifies, the first medium-only
// entry in the dataset is used instead.
export const MEDIUM_CANDIDATES = [
  'mohmal.com',
  'tempmailo.com',
  'discard.email',
  'tempail.com',
  'emailondeck.com',
  'tmpmail.net',
  'dispostable.com',
  'mailcatch.com',
  'tempinbox.com',
  'mytemp.email',
];

export const VERDICT_ORDER = ['high', 'medium', 'ours', 'none'];
