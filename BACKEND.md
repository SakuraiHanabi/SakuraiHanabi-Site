# 个人站访客数据后端说明

> 状态（2026-12-13）：后端代码已写好并随 Pages 一起部署，但 **D1 数据库还没建**，接口目前会返回“数据库未绑定”。
> 原因：仓库里 vault 的 Cloudflare token 只有 Workers AI 权限，建 D1 返回 401、读 Pages 项目返回 403，建不了库也绑不了。
> 需要在 Cloudflare 控制台手动做完下面“首次搭建”三步，后端才能真正工作。

## 架构

- 托管：Cloudflare Pages 项目 `sakuraihanabi-site`（推 `main` 自动部署）
- 数据库：Cloudflare D1，名字 `sakuraihanabi-site-db`
- 后端：Pages Functions，代码在 `functions/api/`，不改 `index.html`
- 绑定：D1 在 Pages 项目里绑定，变量名固定为 `DB`
- 规则：访客不用登录；点赞同一 IP 同一文章 24 小时限一次（只存 IP 哈希，不存明文 IP）；
  评论默认 `pending` 先审后发，公开列表只返回 `approved`；评论同一 IP 同一文章 60 秒限一条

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
```

## 接口

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/like` | POST | 请求体 `{"post_id": "文章id"}`；24 小时内重复点赞返回当前赞数，不增加 |
| `/api/likes?post=文章id` | GET | 返回该文章当前赞数 |
| `/api/comments` | POST | 请求体 `{"post_id", "nickname", "content", "turnstile_token"（可选）}`；成功后状态为 pending，不公开 |
| `/api/comments?post=文章id` | GET | 只返回已通过审核的评论，最新在前，最多 50 条 |

所有接口都返回 JSON，错误也有中文提示，例如：

```json
{"ok": false, "error": "数据库未绑定，请先在 Cloudflare 控制台创建并绑定 D1 数据库"}
{"ok": true, "post_id": "post-1", "count": 3, "liked": true}
{"ok": true, "id": 7, "message": "评论已提交，等待审核后显示"}
```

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
```

有新评论时需要通知 Hana 去审核：评论功能本身不发通知，需另接通知（定时查库或 Worker 发 webhook），目前未接。

## Turnstile 人机验证（未接）

后端代码里已预留验证逻辑（见 `functions/api/_lib.js` 的 `verifyTurnstile`）：

- Pages 环境变量里没有 `TURNSTILE_SECRET` 时，接口跳过验证，照常工作
- 接入步骤：Cloudflare 控制台 → Turnstile → 添加站点（选隐形模式）→ 把生成的 secret 配进 Pages 项目环境变量 `TURNSTILE_SECRET` → 前端点赞/评论时把 Turnstile 返回的 token 一起传给后端
- 注意：不要把 secret 写进代码或仓库，密钥只放 Cloudflare 控制台环境变量

## 还没做的事

- [ ] D1 数据库创建 + 建表 + 绑定到 Pages（需控制台手动操作，见上）
- [ ] 前端接按钮/评论框（`index.html` 目前没动，点赞和评论框还没接接口）
- [ ] Turnstile 建站点 + 配 secret
- [ ] 新评论通知 Hana 去审核（定时查库或 webhook）
