// Copy for the static pages. English is the primary language; Chinese is at /zh/.
// Keys are flat dotted paths used as {{placeholders}} in src/site/template.html.
// "{n}"-style tokens are filled in by scripts/lib/site.mjs.

const EN = {
  lang: 'en',
  htmlLang: 'en',
  path: '/',
  meta: {
    title: 'Disposable Email Checker - Free Disposable Email Domain API',
    description:
      'Check whether an email domain is disposable or temporary. Free API for signup forms with high / medium / none / ours verdicts, parent-domain matching, CORS and no API key. Rebuilt daily.',
  },
  nav: { label: 'Main navigation', checker: 'Checker', table: 'Examples', api: 'API', data: 'Data', faq: 'FAQ', lang: '中文' },
  hero: {
    h1: 'Disposable Email Checker',
    lede: 'Check whether a domain or email address belongs to a disposable (throwaway) email service. The same lookup is available as a free API for your signup form: no key, no login, rebuilt every day.',
    label: 'Domain or email address',
    placeholder: 'mailinator.com or foo@x.mailinator.com',
    button: 'Check',
    note: 'Enter a domain or a full email address (the part before @ is ignored).',
  },
  legend: {
    title: 'Four verdicts, and what to do with them',
    shouldBlock: 'What to do:',
    high: {
      name: 'High confidence',
      meaning: 'On the curated CC0 list of disposable email domains.',
      action: 'Block it. These are well-known throwaway inbox providers.',
    },
    medium: {
      name: 'Likely disposable',
      meaning: 'On the aggregated MIT list, compiled from many public sources. It can contain false positives.',
      action: 'Block it, or ask for a verification email before you trust the address.',
    },
    none: {
      name: 'Not listed',
      meaning: 'Not on any list in this dataset.',
      action: 'Allow it. Being unlisted is not proof that the mailbox is real, so send a verification email if it matters.',
    },
    ours: {
      name: 'Ours',
      meaning: 'A receiving domain of chat-tempmail.com, the temporary inbox service that runs this site. It is disposable, and we say so.',
      action: 'Treat it like any other disposable domain: block it, or allow it if you are happy to accept chat-tempmail.com users.',
    },
  },
  app: {
    loading: 'Checking...',
    shouldBlock: 'What to do:',
    matched: 'Matched list entry:',
    rawJson: 'View the raw JSON',
    errors: {
      missing_domain: 'Enter a domain or an email address.',
      invalid_domain: 'That is not a valid domain name.',
      input_too_long: 'That input is too long (320 characters at most).',
      network: 'The check could not be completed. Please try again.',
      unknown: 'The check could not be completed.',
    },
  },
  table: {
    title: '20 common domains, as judged by this checker',
    lede: 'Generated at build time from the same dataset and the same matching logic the API uses.',
    colDomain: 'Domain',
    colVerdict: 'Verdict',
    colAction: 'What to do',
    verdict: { high: 'high', medium: 'medium', none: 'none', ours: 'ours' },
    action: { high: 'Block', medium: 'Block or verify', none: 'Allow', ours: 'Your call' },
    footnote:
      'Subdomains of a listed domain get the same verdict: foo@x.mailinator.com is high because mailinator.com is. The medium row is an example from the aggregated list and may change when the dataset is rebuilt.',
  },
  api: {
    title: 'Disposable email domain API',
    lede: "One GET request. No API key, CORS enabled, and answers are cached at Cloudflare's edge for a day.",
    check: {
      body: 'Pass a domain or a full email address. The local part is stripped, the input is lower-cased, trailing dots are removed and Unicode domains are converted to punycode.',
      response: '{\n  "domain": "x.mailinator.com",\n  "disposable": true,\n  "verdict": "high",\n  "matchedDomain": "mailinator.com"\n}',
      fieldDomain: 'The normalised domain that was looked up (punycode if it was Unicode).',
      fieldDisposable: 'true for high, medium and ours; false for none.',
      fieldVerdict: 'One of high, medium, none, ours. Gate on this, not on the boolean.',
      fieldMatched: 'The list entry that decided the verdict: the domain itself on an exact hit, the parent domain on a parent hit, or null when nothing matched (also null for allowlisted domains).',
      errorsTitle: 'Errors (HTTP 400 with a JSON body)',
      errorsWhen: 'When',
      errMissing: 'The domain parameter is absent or empty.',
      errInvalid: 'Not a valid domain or email address. Public suffixes such as co.uk are rejected too, because they are not registrable domains.',
      errTooLong: 'The input is longer than 320 characters.',
    },
    dataset: { body: 'Counts per tier, the build time, the SHA-256 of each upstream file, and the sources with their licenses.' },
    examples: {
      title: 'Examples',
      lede: 'Each example gates on verdict rather than on the boolean, so medium and ours can be treated differently.',
    },
    cache: {
      title: 'Caching, CORS and limits',
      body: "Responses carry Cache-Control: public, s-maxage=86400 and an ETag derived from the upstream list hashes, so repeat lookups are answered from Cloudflare's edge without running the function. CORS is open (Access-Control-Allow-Origin: *). The edge rate limit is about 20 requests per 10 seconds per IP.",
    },
  },
  data: {
    title: 'Data sources and licenses',
    lede: 'The dataset is compiled at build time from two open-source lists plus a short list of our own receiving domains. Every upstream file is hashed (SHA-256), so each build can be traced to exactly what it was built from.',
    colTier: 'Tier',
    colSource: 'Source',
    colLicense: 'License',
    colEntries: 'Entries',
    oursSource: 'chat-tempmail.com receiving domain pool (ours.txt)',
    oursLicense: 'Maintained by chat-tempmail.com',
    allowlist:
      'A short allowlist of mainstream mailbox providers and privacy relays (gmail.com, outlook.com, duck.com and similar) always returns none, even when an upstream list contains the domain. It currently holds {n} domains.',
    download: 'Download the full list ({total} domains, one per line)',
    downloadNote: 'The file header carries the complete MIT notice for the medium tier.',
    licenseTitle: 'MIT notice (medium tier)',
  },
  faq: {
    title: 'FAQ',
    items: [
      [
        'What is a disposable email address?',
        'An address from a service that hands out an inbox to anyone without signup. People use them to skip verification, and the inbox is usually abandoned afterwards.',
      ],
      [
        'Is the API really free?',
        'Yes: no key, no account, no usage fees. Keep the volume reasonable: the edge limit is about 20 requests per 10 seconds per IP, and answers are cached for a day.',
      ],
      [
        'Does it catch every disposable domain?',
        'No. It is a list-based check, not a behavioural one. New domains appear every day and the dataset is rebuilt daily, but a domain that is not listed yet returns none.',
      ],
      [
        'How does parent-domain matching work?',
        'If the exact domain is not listed, the checker walks up one label at a time (x.y.mailinator.com, then y.mailinator.com, then mailinator.com) and stops at the registrable domain, so a public suffix such as co.uk never matches. matchedDomain tells you which entry decided the verdict.',
      ],
      [
        'Why do gmail.com or duck.com return none even if an upstream list contains them?',
        'A short allowlist of mainstream mailbox providers and privacy relays always wins. A relay forwards to a real mailbox, so it is not disposable.',
      ],
      [
        'Are your own domains in the list?',
        'Yes. chat-tempmail.com and its receiving domains are temporary inboxes. They return the verdict ours so that you can tell them apart and decide for yourself.',
      ],
      [
        'How often is the data updated?',
        'A scheduled job rebuilds the dataset from the upstream lists every day and deploys only when an upstream file has changed. This build: {builtAt}.',
      ],
    ],
  },
  footer: {
    byline: 'Built by the team behind',
    honest: 'chat-tempmail.com is a temporary email service, and its domains are in this list. We label them ours instead of hiding them.',
    built: 'Data built',
    counts: '{total} domains: {high} high, {medium} medium, {ours} ours.',
  },
};

const ZH = {
  lang: 'zh',
  htmlLang: 'zh-Hans',
  path: '/zh/',
  meta: {
    title: '一次性邮箱检测器 - 免费临时邮箱域名 API（Disposable Email Checker）',
    description:
      '查询邮箱域名是否为一次性或临时邮箱。免费 API 供注册表单接入：high / medium / none / ours 四档判定、父域名匹配、开放 CORS、无需密钥，数据每天重建。',
  },
  nav: { label: '主导航', checker: '检测', table: '示例', api: 'API', data: '数据', faq: '常见问题', lang: 'English' },
  hero: {
    h1: '一次性邮箱检测器',
    lede: '查询一个域名或邮箱地址是否属于一次性（临时）邮箱服务。同样的查询也提供免费 API，方便接入注册表单：无需密钥、无需登录，数据每天重建。',
    label: '域名或邮箱地址',
    placeholder: 'mailinator.com 或 foo@x.mailinator.com',
    button: '检测',
    note: '可以填域名，也可以填完整邮箱地址（@ 之前的部分会被忽略）。',
  },
  legend: {
    title: '四档判定，以及该怎么处理',
    shouldBlock: '怎么处理：',
    high: {
      name: '高置信',
      meaning: '命中精选的 CC0 一次性邮箱域名名单。',
      action: '建议拦截，这些都是公认的一次性收信服务。',
    },
    medium: {
      name: '很可能是一次性邮箱',
      meaning: '命中聚合的 MIT 名单（汇集多个公开来源），可能存在误报。',
      action: '建议拦截，或先要求邮箱验证再放行。',
    },
    none: {
      name: '未命中',
      meaning: '不在本数据集的任何名单中。',
      action: '建议放行。未命中不等于邮箱真实，重要场景请发送验证邮件。',
    },
    ours: {
      name: '我们自己的',
      meaning: 'chat-tempmail.com 的收信域名。本站就是做临时邮箱的，它确实是一次性邮箱，我们如实标注。',
      action: '与其他一次性邮箱同样处理：可以拦截；如果你愿意接受 chat-tempmail.com 的用户，也可以放行。',
    },
  },
  app: {
    loading: '正在检测…',
    shouldBlock: '怎么处理：',
    matched: '命中的名单条目：',
    rawJson: '查看原始 JSON',
    errors: {
      missing_domain: '请输入域名或邮箱地址。',
      invalid_domain: '这不是合法的域名。',
      input_too_long: '输入过长（最多 320 个字符）。',
      network: '检测未能完成，请重试。',
      unknown: '检测未能完成。',
    },
  },
  table: {
    title: '20 个常见域名的判定结果',
    lede: '构建时用与 API 相同的数据和相同的匹配逻辑生成。',
    colDomain: '域名',
    colVerdict: '判定',
    colAction: '怎么处理',
    verdict: { high: 'high（高置信）', medium: 'medium（可能）', none: 'none（未命中）', ours: 'ours（我们自己的）' },
    action: { high: '拦截', medium: '拦截或验证', none: '放行', ours: '自行决定' },
    footnote:
      '已收录域名的子域名会得到同样的判定：foo@x.mailinator.com 判为 high，是因为 mailinator.com 在名单里。medium 一行是聚合名单中的示例，数据重建后可能更换。',
  },
  api: {
    title: '一次性邮箱域名 API',
    lede: '一个 GET 请求。无需 API 密钥，开放 CORS，结果在 Cloudflare 边缘缓存一天。',
    check: {
      body: '传入域名或完整邮箱地址。会剥掉 @ 之前的部分，统一转小写、去掉末尾的点，Unicode 域名转为 punycode。',
      response: '{\n  "domain": "x.mailinator.com",\n  "disposable": true,\n  "verdict": "high",\n  "matchedDomain": "mailinator.com"\n}',
      fieldDomain: '归一化后的查询域名（Unicode 域名会是 punycode）。',
      fieldDisposable: 'high、medium、ours 为 true；none 为 false。',
      fieldVerdict: 'high、medium、none、ours 之一。请按它来门控，不要只看布尔值。',
      fieldMatched: '决定判定结果的名单条目：精确命中时等于 domain，父域名命中时为父域名；未命中时为 null（命中白名单时同样为 null）。',
      errorsTitle: '错误（HTTP 400，JSON 响应体）',
      errorsWhen: '触发条件',
      errMissing: '缺少 domain 参数，或参数为空。',
      errInvalid: '不是合法的域名或邮箱地址。co.uk 这类公共后缀同样会被拒绝，因为它们不是可注册域名。',
      errTooLong: '输入超过 320 个字符。',
    },
    dataset: { body: '各档数量、构建时间、每个上游文件的 SHA-256，以及来源与许可证。' },
    examples: {
      title: '示例',
      lede: '示例都按 verdict 门控，而不是只看布尔值，这样 medium 和 ours 可以区别处理。',
    },
    cache: {
      title: '缓存、CORS 与限流',
      body: '响应带 Cache-Control: public, s-maxage=86400，以及由上游名单哈希派生的 ETag，重复查询由 Cloudflare 边缘直接返回，不会触发 Function。开放 CORS（Access-Control-Allow-Origin: *）。边缘限流约为每 IP 每 10 秒 20 次。',
    },
  },
  data: {
    title: '数据来源与许可证',
    lede: '数据集在构建时由两份开源名单加一份我们自己的收信域名列表编译而成。每个上游文件都记录 SHA-256，任何一次构建都能追溯到原始文件。',
    colTier: '档位',
    colSource: '来源',
    colLicense: '许可证',
    colEntries: '条目数',
    oursSource: 'chat-tempmail.com 收信域名池（ours.txt）',
    oursLicense: '由 chat-tempmail.com 维护',
    allowlist:
      '一份很短的护栏白名单（gmail.com、outlook.com、duck.com 等主流邮箱与隐私中继）一律返回 none，即使上游名单里也有该域名。当前共 {n} 个域名。',
    download: '下载完整名单（{total} 个域名，一行一个）',
    downloadNote: '文件头包含 medium 档的完整 MIT 声明。',
    licenseTitle: 'MIT 声明（medium 档）',
  },
  faq: {
    title: '常见问题',
    items: [
      ['什么是一次性邮箱？', '来自无需注册、任何人可用的收件服务的邮箱地址。人们用它跳过验证，用完即弃。'],
      [
        'API 真的免费吗？',
        '是：无需密钥、无需账号、不按量收费。请控制请求量：边缘限流约为每 IP 每 10 秒 20 次，结果会缓存一天。',
      ],
      [
        '能识别所有一次性邮箱吗？',
        '不能。这是基于名单的判断，不是行为检测。新域名每天都在出现，数据集每天重建，但尚未收录的域名会返回 none。',
      ],
      [
        '父域名匹配是怎么做的？',
        '精确匹配未命中时，逐级向父域名查找（x.y.mailinator.com → y.mailinator.com → mailinator.com），走到可注册域名为止，因此 co.uk 这类公共后缀永远不会被匹配。matchedDomain 会告诉你决定判定的是哪个条目。',
      ],
      [
        '为什么 gmail.com、duck.com 即使在上游名单里也返回 none？',
        '一份很短的主流邮箱与隐私中继白名单优先。中继会转发到真实邮箱，不属于一次性邮箱。',
      ],
      [
        '你们自己的域名在名单里吗？',
        '在。chat-tempmail.com 及其收信域名都是临时邮箱，返回 ours，方便你识别并自行决定如何处理。',
      ],
      ['数据多久更新一次？', '定时任务每天从上游名单重建数据集，只有上游文件发生变化时才部署。本次构建：{builtAt}。'],
    ],
  },
  footer: {
    byline: '由以下团队出品：',
    honest: 'chat-tempmail.com 是临时邮箱服务，它的域名就在这份名单里。我们把它们标成 ours，而不是藏起来。',
    built: '数据构建时间',
    counts: '共 {total} 个域名：high {high}、medium {medium}、ours {ours}。',
  },
};

export const LOCALES = { en: EN, zh: ZH };
