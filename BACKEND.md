# 个人站访客数据后端说明

> 状态（2026-12-13）：后端代码已写好并随 Pages 一起部署，但 **D1 数据库还没建**，接口目前会返回“数据库未绑定”。
> 原因：仓库里 vault 的 Cloudflare token 只有 Workers AI 权限，建 D1 返回 401、读 Pages 项目返回 403，建不了库也绑不了。
> 需要在 Cloudflare 控制台手动做完下面“首次搭建”三步，后端才能真正工作。
> 2026-12-13 晚新增：访问量接口（POST /api/view、GET /api/views），点赞数和访问量加了 60 秒缓存优化；views 表已要求浏览器在建库时一并创建。
> 2026-12-13 19:05 实测：D1 已绑好，点赞/访问量接口返回 200（post-1 赞 1、访问量 3，都是测试数据，待清理，见“测试数据清理”）。
> 同日新增：站长统计（/api/stats + stats.html）、RSS 订阅源（/rss.xml）、每天自动备份（GitHub Actions，待配密钥后才跑）。

## 架构

- 托管：Cloudflare Pages 项目 `sakuraihanabi-site`（推 `main` 自动部署）
- 数据库：Cloudflare D1，名字 `sakuraihanabi-site-db`
- 后端：Pages Functions，代码在 `functions/api/`，不改 `index.html`
- 绑定：D1 在 Pages 项目里绑定，变量名固定为 `DB`
- 规则：访客不用登录；点赞同一 IP 同一文章 24 小时限一次（只存 IP 哈希，不存明文 IP）；
  评论默认 `pending` 先审后发，公开列表只返回 `approved`；评论同一 IP 同一文章 60 秒限一条；
  访问量同一 IP 同一文章 24 小时只记一次，刷新不重复计数；
  点赞数和访问量有 60 秒缓存（见“缓存优化”），评论公开列表不缓存，审核通过后立刻能看到

## 首次搭建（控制台手动操作）

1. Cloudflare 控制台 → Workers 和 Pages → D1 → 创建数据库，名字填 `sakuraihanabi-site-db`
2. 在该数据库的控制台里执行下面的建表 SQL（或用 `wrangler d1 execute` 执行）
3. Pages 项目 `sakuraihanabi-site` → 设置 → 绑定 → 添加 D1 数据库绑定，变量名填 `DB`，选 `sakuraihanabi-site-db`，保存后重新部署一次

```sql
-- 点赞：每条点赞记一行，用 IP 哈希做 24 小时去重；赞数 = 按 post_id 计数
CREATE TABLE IF NOT EXISTS likes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_likes_post_ip ON likes (post_id, ip_hash, created_at);

-- 评论：status 分 pending（待审核）/ approved（已通过）/ rejected（已拒绝）
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  nickname TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_post_status ON comments (post_id, status, created_at);

-- 访问量：每条访问记一行，用 IP 哈希做 24 小时去重；访问量 = 按 post_id 计数
CREATE TABLE IF NOT EXISTS views (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_views_post_ip ON views (post_id, ip_hash, created_at);
```

## 接口

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/like` | POST | 请求体 `{"post_id": "文章id"}`；24 小时内重复点赞返回当前赞数，不增加 |
| `/api/likes?post=文章id` | GET | 返回该文章当前赞数（60 秒缓存） |
| `/api/view` | POST | 请求体 `{"post_id": "文章id"}`；同一 IP 同一文章 24 小时内只记一次，重复返回当前访问量，不增加；返回 `counted: true/false` |
| `/api/views?post=文章id` | GET | 返回该文章当前访问量（60 秒缓存） |
| `/api/comments` | POST | 请求体 `{"post_id", "nickname", "content", "turnstile_token"（可选）}`；成功后状态为 pending，不公开 |
| `/api/comments?post=文章id` | GET | 只返回已通过审核的评论，最新在前，最多 50 条（不缓存） |
| `/rss.xml` | GET | RSS 2.0 订阅源，`Content-Type: application/rss+xml`，浏览器直接打开、阅读器直接订阅；文章清单与 `index.html` 的 POSTS 同步，新增文章要同步改 `functions/rss.xml.js` |
| `/api/stats` | GET | 站长统计：总数、每篇文章的访问量/点赞数/评论数、待审核评论列表；必须带口令（见“站长统计”），没配口令返回 503，不暴露数据 |
| `/api/stats` | POST | 站长审核评论：请求体 `{"action": "approve" 或 "reject", "id": 评论id}`；必须带口令 |

## 站长统计（访问量 / 点赞 / 评论）

- 页面：`stats.html`（站长统计页，**没有挂在网站导航里**，访客找不到；地址是 `https://sakuraihanabi.dpdns.org/stats.html`，另有 `https://sakuraihanabi-site.pages.dev/stats.html`）
- 用法：打开页面输口令，就能看到总访问量、总点赞、已通过/待审核评论数，每篇文章一行（访问量、点赞、已通过、待审核），待审核评论可以直接点“批准”或“拒绝”。
- 口令：**必须先在 Cloudflare 控制台配好才能用**，口令只存在控制台，不写进仓库。控制台 → Pages 项目 `sakuraihanabi-site` → 设置 → 环境变量，加变量名 `STATS_TOKEN`，值填一串只有站长知道的随机口令（20 位以上字母数字），保存后重新部署一次。没配时打开统计页会提示“统计口令还没配”。
- 安全：口令只存在浏览器本次会话里（sessionStorage），关闭页面就没了；统计接口不缓存，每次都查数据库；待审核评论内容只给带口令的站长看，不走公开接口。

## RSS 订阅源

- 地址：`https://sakuraihanabi.dpdns.org/rss.xml`（另有 `https://sakuraihanabi-site.pages.dev/rss.xml`）
- 修之前的问题：站里 RSS 按钮是前端 JS 生成 Blob 强制下载，浏览器打不开、阅读器也订阅不了。现在服务端直出 RSS 2.0，`Content-Type: application/rss+xml`，浏览器直接显示 XML，阅读器拿这个地址就能订阅。
- 注意：`functions/rss.xml.js` 里的文章清单是从 `index.html` 的 POSTS 复制的，**新增文章时要同步在这里加一条**，否则新文章不会出现在订阅源里；链接用主域名 `sakuraihanabi.dpdns.org`。
- 还没改：站里 RSS 按钮目前还是下载逻辑（`index.html` 没动，避免和并行做前端优化的改动冲突）。下一步把按钮改成打开 `/rss.xml`，并在 `<head>` 里加 `<link rel="alternate" type="application/rss+xml" href="/rss.xml">`，让浏览器和阅读器自动发现订阅源。

## 每天自动备份数据库

- 方案：GitHub Actions 定时任务（`.github/workflows/backup-d1.yml`），每天北京时间凌晨 1:00 跑一次，用 wrangler 把 D1 整个导出成 SQL 文件，存为 Actions 构建产物（artifact），保留 90 天；也可以在 Actions 页面手动点一次。免费，不花钱。
- 安全：备份文件只存在 Actions 产物里，**不会提交进仓库、不会公开**；访客的昵称、评论内容、IP 哈希不会出现在仓库文件或公开页面里。
- **还没开通**：工作流文件已推上仓库，但要跑起来必须先配两个 GitHub Secrets（缺了会跳过、不报错）。步骤：① Cloudflare 控制台 → 我的资料 → API 令牌 → 创建令牌，权限只勾 D1:读取 + 帐户:读取；② GitHub 仓库 → Settings → Secrets and variables → Actions → New secret，加 `CLOUDFLARE_API_TOKEN`（令牌）和 `CLOUDFLARE_ACCOUNT_ID`（帐户 ID）。配好后手动跑一次验证，确认产物里有 SQL 文件。
- 恢复：下载某天的备份 SQL 文件，执行 `npx wrangler d1 execute sakuraihanabi-site-db --remote --file=备份文件.sql`。注意恢复是往现有表里再插一遍，不要在已有数据的库上直接执行两次同一份备份。
- 为什么选 GitHub Actions 而不用 Cloudflare 定时 Worker：定时 Worker 要另建 Worker + 绑 D1 + 配 R2 存备份，都要控制台手动开通，vault 的 token 权限不够建不了；GitHub Actions 不用新增 Cloudflare 资源，只需两个 Secrets 就能跑，备份也不进公开仓库。

## 测试数据清理

- 用户 2026-12-13 19:05 定：**测试的东西测试完就删，以免忘记**。
- 当前 D1 里残留的测试数据（post-1）：点赞 1 条、访问量 3 条、待审核评论 1 条（id 1，内容“这是一条测试评论”）。清理 SQL（在 D1 控制台执行）：
```sql
DELETE FROM views WHERE post_id = 'post-1';
DELETE FROM likes WHERE post_id = 'post-1';
DELETE FROM comments WHERE id = 1;
```
- 以后每次接口测试完都要立即按这条规则清理，不要留测试数据在库里。

所有接口都返回 JSON，错误也有中文提示，例如：

```json
{"ok": false, "error": "数据库未绑定，请先在 Cloudflare 控制台创建并绑定 D1 数据库"}
{"ok": true, "post_id": "post-1", "count": 3, "liked": true}
{"ok": true, "post_id": "post-1", "count": 5, "counted": true}
{"ok": true, "id": 7, "message": "评论已提交，等待审核后显示"}
```

## 缓存优化（点赞数、访问量）

- 实现位置：`functions/api/_lib.js` 里的 `getCachedCount / setCachedCount / invalidateCachedCount / getCount`，用 Cloudflare Cache API（`caches.default`）。
- 规则：GET `/api/likes`、GET `/api/views` 先读缓存，命中直接返回，不查数据库；缓存键是“种类 + 文章 id”，有效期 60 秒（`Cache-Control: public, max-age=60`）。
- 失效逻辑：POST `/api/like`、POST `/api/view` 写成功后，立刻删掉该文章的旧缓存并写入新数字，所以写完马上读就是最新数，不用等 60 秒过期。读多写少时缓存才真正省数据库查询。
- 局限：Cache API 按边缘节点存，不同节点可能各有一份 60 秒内的旧数，访客看到的数字最多滞后 60 秒，可以接受；缓存读写失败时自动回落到直接查数据库，不影响接口正常工作。
- 评论公开列表故意不缓存：每次都查数据库，避免 Hana 审核通过后访客还要等才看得到新评论。

## Hana 审核操作（查 pending、批准、拒绝）

不建管理后台页面。Hana 在 Cloudflare 控制台 → D1 → `sakuraihanabi-site-db` → 控制台里执行 SQL：

```sql
-- 1. 查所有待审核评论（最新在前）
SELECT id, post_id, nickname, content, created_at FROM comments
WHERE status = 'pending' ORDER BY created_at DESC;

-- 2. 批准一条评论（把 7 换成评论 id，批准后访客就能看到）
UPDATE comments SET status = 'approved' WHERE id = 7;

-- 3. 拒绝一条评论（拒绝后不公开，也不会再出现在待审核列表）
UPDATE comments SET status = 'rejected' WHERE id = 7;

-- 4. 删除一条评论（测试数据用完后清理）
DELETE FROM comments WHERE id = 7;

-- 5. 查某篇文章的赞数
SELECT COUNT(*) AS count FROM likes WHERE post_id = 'post-1';

-- 6. 查某篇文章的访问量
SELECT COUNT(*) AS count FROM views WHERE post_id = 'post-1';
```

有新评论时需要通知 Hana 去审核：评论功能本身不发通知，需另接通知（定时查库或 Worker 发 webhook），目前未接。

## Turnstile 人机验证（未接）

后端代码里已预留验证逻辑（见 `functions/api/_lib.js` 的 `verifyTurnstile`）：

- Pages 环境变量里没有 `TURNSTILE_SECRET` 时，接口跳过验证，照常工作
- 接入步骤：Cloudflare 控制台 → Turnstile → 添加站点（选隐形模式）→ 把生成的 secret 配进 Pages 项目环境变量 `TURNSTILE_SECRET` → 前端点赞/评论时把 Turnstile 返回的 token 一起传给后端
- 注意：不要把 secret 写进代码或仓库，密钥只放 Cloudflare 控制台环境变量

## 还没做的事

- [x] D1 数据库创建 + 建表（likes、comments、views 三张表）+ 绑定到 Pages（2026-12-13 19:05 实测接口已返回 200，绑定生效）
- [ ] 清理测试数据：post-1 的点赞 1 条、访问量 3 条、待审核评论 id 1（见“测试数据清理”）
- [ ] 统计口令开通：Cloudflare 控制台给 Pages 项目加环境变量 `STATS_TOKEN`，保存后重新部署，再打开 stats.html 实测
- [ ] 备份开通：创建 Cloudflare API 令牌（D1:读取）+ 配两个 GitHub Secrets，手动跑一次 Actions 验证产物里有 SQL 文件
- [ ] RSS 按钮改成打开 `/rss.xml` + `<head>` 加 RSS 自动发现链接（`index.html` 改动，等并行前端优化做完再改，避免冲突）
- [ ] 绑定完成后重新实测全部接口：点赞、访问量（两次记一次）、评论提交与审核（测完立即清理测试数据）
- [ ] 前端接按钮/评论框/访问量统计（`index.html` 目前没动，点赞和评论框还没接接口）
- [ ] Turnstile 建站点 + 配 secret
- [ ] 新评论通知 Hana 去审核（定时查库或 webhook）
