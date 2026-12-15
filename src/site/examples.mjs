// API examples shown on the page. Every example gates on "verdict", not on the
// boolean, so medium and ours can be treated differently.
import { SITE_ORIGIN } from './config.mjs';

const CHECK_URL = SITE_ORIGIN + '/api/v1/check';

export const EXAMPLES = [
  {
    id: 'curl',
    label: 'curl',
    code: [
      '# Requires jq.',
      'verdict=$(curl -s "' + CHECK_URL + '?domain=foo@x.mailinator.com" | jq -r ".verdict")',
      '',
      'case "$verdict" in',
      '  high|medium) echo "Disposable email address ($verdict)" ;;',
      '  ours)       echo "A chat-tempmail.com domain: decide your own policy" ;;',
      '  *)          echo "ok" ;;',
      'esac',
      '',
      '# {"domain":"x.mailinator.com","disposable":true,"verdict":"high","matchedDomain":"mailinator.com"}',
      '# curl "' + SITE_ORIGIN + '/api/v1/dataset"',
    ].join('\n'),
  },
  {
    id: 'node',
    label: 'Node.js',
    code: [
      "const email = 'user@example.com';",
      "const res = await fetch('" + CHECK_URL + "?domain=' + encodeURIComponent(email));",
      'const body = await res.json();',
      "if (!res.ok) throw new Error('check failed: ' + body.error.code);",
      '',
      "if (body.verdict === 'high' || body.verdict === 'medium') {",
      "  throw new Error('Disposable email address');",
      '}',
      "if (body.verdict === 'ours') {",
      '  // A chat-tempmail.com domain: disposable, but you may choose to allow it.',
      '}',
    ].join('\n'),
  },
  {
    id: 'python',
    label: 'Python',
    code: [
      'import requests',
      '',
      'email = "user@example.com"',
      'resp = requests.get(',
      '    "' + CHECK_URL + '",',
      '    params={"domain": email},',
      '    timeout=5,',
      ')',
      'resp.raise_for_status()',
      'verdict = resp.json()["verdict"]',
      '',
      'if verdict in ("high", "medium"):',
      '    raise ValueError("Disposable email address")',
      'if verdict == "ours":',
      '    pass  # a chat-tempmail.com domain: decide your own policy',
    ].join('\n'),
  },
  {
    id: 'worker',
    label: 'Cloudflare Worker',
    code: [
      'export default {',
      '  async fetch(request) {',
      "    const email = new URL(request.url).searchParams.get('email') || '';",
      "    const res = await fetch('" + CHECK_URL + "?domain=' + encodeURIComponent(email));",
      '    const { verdict } = await res.json();',
      '',
      "    if (verdict === 'high' || verdict === 'medium') {",
      "      return new Response('Disposable email address', { status: 400 });",
      '    }',
      "    return new Response('ok');",
      '  },',
      '};',
    ].join('\n'),
  },
];
