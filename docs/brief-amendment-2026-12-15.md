# disposable-email-checker 简报补充（2026-12-15，coder 开工前）

原简报：`~/workspace/opc/brief-disposable-email-checker-2026-12-15.md`（已派 coder，排在 Text Match Cut 之后）。
以下四条是开工前核上游现状后发现的缺口，建议作为补充发 coder，避免返工：

## 1. 父域名匹配（原简报未定口径，coder 可能只做精确匹配）
- 查询域名未精确命中时，逐级向父域名走（`x.y.mailinator.com` → `y.mailinator.com` → `mailinator.com`），任一级命中即按该档 verdict；走到可注册域名为止，不越过公共后缀（如 `co.uk` 本身永不匹配）。
- 响应加 `matchedDomain` 字段（实际命中的名单条目，精确命中时等于 domain，未命中为 null），方便接入方排障。
- 验收加两例：`foo@x.mailinator.com` → high 且 matchedDomain=mailinator.com；`notmailinator.com` → none（防后缀误伤）。
- 理由：一次性邮箱服务大量用子域名发信，精确匹配会漏；同类 checker 普遍做父域名匹配。

## 2. 数据重建改每日（原简报为每周）
- 上游聚合名单本身每日再生，精选名单近期约 11,098 条、聚合约 109,580 条（2026-12-10 口径），域名轮换快，周更会明显滞后。
- GitHub Actions 每日定时构建；上游 SHA-256 未变则跳过部署，避免无谓发布。构建校验阈值（high ≥5,000、total ≥50,000）不变。

## 3. 主流邮箱/中继域名白名单护栏
- 聚合名单误报已知存在。构建时维护一份小的 allowlist（gmail.com、outlook.com、hotmail.com、yahoo.com、icloud.com、proton.me 等主流免费邮箱，以及 duck.com、mozmail.com、simplelogin.com、addy.io 等隐私中继——中继转发到真实邮箱，不是 disposable），命中 allowlist 一律 verdict=none，即使上游名单里有。
- 验收：gmail.com / outlook.com / duck.com 均为 none。

## 4. MIT 署名随数据走
- 聚合名单是 MIT，许可证要求版权与许可声明随数据分发：整表 txt 下载文件头须含完整 MIT 声明（moemail 的 txt 就是这么做的），不能只在页面放链接。dataset 端点同样带 sources 与 license 字段。

## 不变
四档 verdict、边缘缓存+限流、不升付费计划、与 Email Worker 隔离、DNS 只加一条 CNAME——原简报口径全部保留。
