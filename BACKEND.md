# 个人站访客数据后端说明

> 状态（2026-12-13）：后端代码已写好并随 Pages 一起部署，但 **D1 数据库还没建**，接口目前会返回“数据库未绑定”。
> 原因：仓库里 vault 的 Cloudflare token 只有 Workers AI 权限，建 D1 返回 401、读 Pages 项目返回 403，建不了库也绑不了。
> 需要在 Cloudflare 控制台手动做完下面“首次搭建”三步，后端才能真正工作。
> 2026-12-13 晚新增：访问量接口（POST /api/view、GET /api/views），点赞数和访问量加了 60 秒缓存优化；views 表已要求浏览器在建库时一并创建。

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

- [ ] D1 数据库创建 + 建表（likes、comments、views 三张表）+ 绑定到 Pages（需控制台手动操作，见上；浏览器正在做）
- [ ] 绑定完成后重新实测全部接口：点赞、访问量（两次记一次）、评论提交与审核
- [ ] 前端接按钮/评论框/访问量统计（`index.html` 目前没动，点赞和评论框还没接接口）
- [ ] Turnstile 建站点 + 配 secret
- [ ] 新评论通知 Hana 去审核（定时查库或 webhook）
