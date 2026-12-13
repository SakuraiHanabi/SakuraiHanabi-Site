// 评论接口：POST /api/comments（提交）、GET /api/comments?post=文章id（读已通过的）
// 规则：访客不用登录；评论默认 pending（先审后发），公开列表只返回 approved 的
// 限速：同一 IP 同一文章 60 秒内只能发一条；昵称最多 20 字，内容 1-500 字
// 缓存：公开评论列表故意不走计数缓存，每次都查数据库，
// 避免 Hana 审核通过后访客还要等缓存过期才看得到新评论。
import { json, dbMissing, validPostId, clientIp, ipHash, verifyTurnstile } from "./_lib.js";

// 读公开评论：只返回已通过审核的，按时间倒序，最多 50 条
export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return dbMissing();

  const postId = new URL(request.url).searchParams.get("post");
  if (!validPostId(postId)) {
    return json({ ok: false, error: "文章 id 不合法" }, 400);
  }

  const { results } = await env.DB.prepare(
    `SELECT id, nickname, content, created_at FROM comments
     WHERE post_id = ? AND status = 'approved'
     ORDER BY created_at DESC LIMIT 50`
  ).bind(postId).all();

  return json({ ok: true, post_id: postId, comments: results || [] });
}

// 提交评论：默认 pending，不公开，等 Hana 审核后才显示
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return dbMissing();

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "请求内容不是合法的 JSON" }, 400);
  }

  const postId = body.post_id;
  const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!validPostId(postId)) return json({ ok: false, error: "文章 id 不合法" }, 400);
  if (nickname.length < 1 || nickname.length > 20) {
    return json({ ok: false, error: "昵称需要 1-20 个字" }, 400);
  }
  if (content.length < 1 || content.length > 500) {
    return json({ ok: false, error: "评论需要 1-500 个字" }, 400);
  }

  // Turnstile 人机验证：前端拿不到 token（脚本加载失败 / 超时，已重试 2 次）时允许不带 token 提交，
  // 评论照样进 pending 待人工审核；防垃圾靠人工审核 + 下面 60 秒同 IP 限流。
  // 注意：不带 token 也能提交，机器人也可以绕过验证，真正的关口是人工审核，不要把这里当唯一防线。
  // 带了 token 但校验不通过的，照样 403 拒绝。
  if (body.turnstile_token) {
    const check = await verifyTurnstile(env, body.turnstile_token);
    if (check.skipped !== true && !check.ok) {
      return json({ ok: false, error: check.error || "人机验证失败，请重试" }, 403);
    }
  }

  // 限速：同一 IP 哈希同一文章 60 秒内只能发一条（只存哈希，不存明文 IP）
  const hash = await ipHash(clientIp(request));
  const last = await env.DB.prepare(
    `SELECT created_at FROM comments WHERE post_id = ? AND ip_hash = ?
     ORDER BY created_at DESC LIMIT 1`
  ).bind(postId, hash).first();
  if (last && Date.now() - new Date(last.created_at + "Z").getTime() < 60 * 1000) {
    return json({ ok: false, error: "你发得太快了，请 60 秒后再试" }, 429);
  }

  const now = new Date().toISOString().replace("T", " ").slice(0, 19);
  const result = await env.DB.prepare(
    `INSERT INTO comments (post_id, nickname, content, status, ip_hash, created_at)
     VALUES (?, ?, ?, 'pending', ?, ?)`
  ).bind(postId, nickname, content, hash, now).run();

  return json({ ok: true, id: result.meta.last_row_id, message: "评论已提交，等待审核后显示" });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return json({ ok: false, error: "只支持 GET 或 POST 请求" }, 405);
}
