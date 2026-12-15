# disposable-email-checker

Disposable email domain checker and free API for [disposable.chat-tempmail.com](https://disposable.chat-tempmail.com), deployed on Cloudflare Pages.

- Static site, no framework and no runtime dependencies: English at `/`, Chinese at `/zh/`.
- Two Pages Functions: `GET /api/v1/check?domain=` and `GET /api/v1/dataset`.
- The dataset is compiled at build time from two open-source lists plus `ours.txt`, the chat-tempmail.com receiving domain pool.

## Quick start

Node.js 20 or newer. There is nothing to `npm install`.

~~~sh
npm run build   # download the upstream lists, validate them, compile, render dist/
npm test        # unit tests against the compiled dataset
~~~

Without a build output, `npm test` first compiles the synthetic fixture into `src/generated/` and warns about it; it then does not cover the real upstream lists.

| Command | What it does |
| --- | --- |
| `npm run build:data` | Download, validate and compile the dataset into `src/generated/` |
| `npm run build:data:fixture` | The same pipeline with synthetic lists: offline, never deployable |
| `npm run build:site` | Render `dist/` from `src/site/` and the compiled dataset |
| `npm test` | Run the unit tests against `src/generated/dataset.mjs` (the synthetic fixture is compiled first when there is no build output) |
| `npm run update:psl` | Refresh `data/public-suffixes.txt` from publicsuffix.org (needs network) |

## Verdicts

| verdict | meaning | `disposable` |
| --- | --- | --- |
| `high` | on the curated CC0 list | true |
| `medium` | on the aggregated MIT list | true |
| `ours` | a chat-tempmail.com receiving domain (it is disposable; we label it) | true |
| `none` | not listed, or on the allowlist | false |

## API

### `GET /api/v1/check?domain=`

Accepts a domain or a full email address (the local part is stripped). The input is lower-cased, trailing dots are removed and Unicode domains are converted to punycode.

~~~json
{"domain":"x.mailinator.com","disposable":true,"verdict":"high","matchedDomain":"mailinator.com"}
~~~

- `matchedDomain` is the list entry that decided the verdict: the domain itself on an exact hit, the parent domain on a parent hit, `null` when nothing matched.
- Parent-domain matching walks up one label at a time and stops at the registrable domain, so a public suffix such as `co.uk` never matches.
- Errors are HTTP 400 with `{"error":{"code":...,"message":...}}`: `missing_domain`, `invalid_domain`, `input_too_long` (more than 320 characters).

### `GET /api/v1/dataset`

Returns the tier counts, `builtAt`, the SHA-256 of each upstream file, and the sources with their licenses.

### Response headers

`Cache-Control: public, s-maxage=86400`, an `ETag` derived from the upstream file hashes, and `Access-Control-Allow-Origin: *`. Error responses are `no-store`.

## Data

| Tier | Source | License |
| --- | --- | --- |
| high | [disposable-email-domains/disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains) | CC0-1.0 |
| medium | [disposable/disposable-email-domains](https://github.com/disposable/disposable-email-domains) | MIT |
| ours | `ours.txt` (chat-tempmail.com receiving domains, maintained by hand) | n/a |

- `data/allowlist.txt` is a small guardrail: mainstream mailbox providers and privacy relays always return `none`, even when an upstream list contains them.
- `data/public-suffixes.txt` holds the multi-label public suffixes used to find the registrable domain. The committed file is a curated subset; `npm run update:psl` replaces it with the complete ICANN section.
- The build fails unless the high tier has at least 5,000 entries and the total is at least 50,000, so a short or empty list can never be published.
- `/data/domains.txt` is the merged, de-duplicated list (one domain per line) with the complete MIT notice in its header.

The compiled dataset is not committed. It lives in `src/generated/` after a build and is imported by the Functions and the site build.

## Project layout

~~~
data/            allowlist and public suffix rules
functions/       Pages Functions (/api/v1/*)
src/lib/         normalisation, public suffix matcher, checker, HTTP handlers
src/site/        page template, copy (en + zh), styles, client script
scripts/         build-data, build-site, deploy decision, PSL refresh, pretest dataset guard
tests/           unit tests (node:test)
~~~

## Deploy

1. Create the Cloudflare Pages project `disposable-email-checker` (dashboard, or `npx wrangler pages project create disposable-email-checker`) with `main` as its production branch.
2. Add the repository secrets `CLOUDFLARE_API_TOKEN` (Account > Cloudflare Pages > Edit) and `CLOUDFLARE_ACCOUNT_ID`.
3. Run the workflow `.github/workflows/daily-build.yml` once by hand (Actions > Daily data rebuild > Run workflow) for the first deploy. It then runs every day at 03:17 UTC and deploys only when an upstream file changed. Tick `force` after code changes.
4. Add the edge rate limit rule (free plan: one rule): path starts with `/api/`, 20 requests per 10 seconds per IP, block.
5. Function logs are switched off in `wrangler.toml` (`[observability] enabled = false`); the commented block there shows how to sample instead.

A failed build never replaces the live site: the workflow reaches `wrangler pages deploy` only after the data build, the tests and the site build have passed.

## Analytics

Umami is shared with chat-tempmail.com (one website-id, separated by hostname). Set `UMAMI_SCRIPT_URL` and `UMAMI_WEBSITE_ID` in `src/site/config.mjs`; while they are placeholders the script tag is left out of the page.
