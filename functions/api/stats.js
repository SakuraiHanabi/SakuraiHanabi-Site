// 站长统计接口：GET /api/stats（看数据）、POST /api/stats（审核评论）
// 只有站长能用，访客看不到：调用时必须带口令。
//
// 口令怎么配（不写在仓库里）：
//   Cloudflare 控制台 → Pages 项目 sakuraihanabi-site → 设置 → 环境变量，
//   加一个变量名 STATS_TOKEN，值填一串只有站长知道的随机口令（比如 20 位以上
//   的字母数字），保存后重新部署一次。口令只存在 Cloudflare 控制台，
//   绝不要写进代码、仓库或发给别人。
// 口令怎么用：
//   浏览器打开 stats.html 输入口令，或请求头 Authorization: Bearer <口令>，
//   也可以用 /api/stats?token=<口令>（不推荐，口令会留在浏览器历史里）。
// 没配 STATS_TOKEN 时接口直接返回提示，不会把数据暴露出去。

import { json, dbMissing } from "./_lib.js";

// 校验口令：没配口令 → 503 提示去配；口令不对 → 403
function checkToken(request, env) {
  const expected = env.STATS_TOKEN;
  if (!expected) {
    return json(
      { ok: false, error: "统计口令还没配：请在 Cloudflare 控制台给 Pages 项目加环境变量 STATS_TOKEN，保存后重新部署" },
      503
    );
  }
  const url = new URL(request.url);
  const auth = request.headers.get("Authorization") || "";
  const provided = auth.startsWith("Bearer ") ? auth.slice(7) : url.searchParams.get("token") || "";
  if (provided !== expected) {
    return json({ ok: false, error: "口令不对" }, 403);
  }
  return null;
}

// GET：返回总数、每篇文章的访问量/点赞数/评论数、待审核评论列表
// 注意：待审核评论含昵称和内容，只给带口令的站长看，不经过公开接口
export async function onRequestGet(context) {
  const { request, env } = context;
  const denied = checkToken(request, env);
  if (denied) return denied;
  if (!env.DB) return dbMissing();

  // 每篇文章一行：访问量、点赞数、已通过评论、待审核评论、已拒绝评论
  const { results: perPost } = await env.DB.prepare(
    `SELECT p.post_id AS post_id,
       (SELECT COUNT(*) FROM views v WHERE v.post_id = p.post_id) AS views,
       (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.post_id) AS likes,
       (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.post_id AND c.status = 'approved') AS approved,
       (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.post_id AND c.status = 'pending') AS pending,
       (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.post_id AND c.status = 'rejected') AS rejected
     FROM (
       SELECT post_id FROM views
       UNION SELECT post_id FROM likes
       UNION SELECT post_id FROM comments
     ) p
     ORDER BY views DESC, likes DESC`
  ).all();

  // 总数
  const totals = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM views) AS views,
       (SELECT COUNT(*) FROM likes) AS likes,
       (SELECT COUNT(*) FROM comments WHERE status = 'approved') AS approved,
       (SELECT COUNT(*) FROM comments WHERE status = 'pending') AS pending,
       (SELECT COUNT(*) FROM comments WHERE status = 'rejected') AS rejected`
  ).first();

  // 待审核评论（最新在前，最多 20 条）：只有站长能看到内容
  const { results: pendingComments } = await env.DB.prepare(
    `SELECT id, post_id, nickname, content, created_at FROM comments
     WHERE status = 'pending' ORDER BY created_at DESC LIMIT 20`
  ).all();

  return json({
    ok: true,
    totals: totals || { views: 0, likes: 0, approved: 0, pending: 0, rejected: 0 },
    per_post: perPost || [],
    pending_comments: pendingComments || [],
  });
}

// POST：审核一条评论，请求体 {"action": "approve" | "reject", "id": 评论id}
// 批准后访客就能在公开列表里看到，拒绝后不再出现在待审核列表
export async function onRequestPost(context) {
  const { request, env } = context;
  const denied = checkToken(request, env);
  if (denied) return denied;
  if (!env.DB) return dbMissing();

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "请求内容不是合法的 JSON" }, 400);
  }
  const id = Number(body.id);
  if (!Number.isInteger(id) || id < 1) {
    return json({ ok: false, error: "评论 id 不合法" }, 400);
  }
  if (body.action !== "approve" && body.action !== "reject") {
    return json({ ok: false, error: "只支持 approve（批准）或 reject（拒绝）" }, 400);
  }
  const status = body.action === "approve" ? "approved" : "rejected";
  const result = await env.DB.prepare(
    "UPDATE comments SET status = ? WHERE id = ? AND status = 'pending'"
  ).bind(status, id).run();
  if (result.meta.changes === 0) {
    return json({ ok: false, error: "这条评论不存在或已经审核过了" }, 404);
  }
  return json({ ok: true, id, status, message: status === "approved" ? "已批准，访客现在能看到这条评论" : "已拒绝" });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return json({ ok: false, error: "只支持 GET 或 POST 请求" }, 405);
}
