// 点赞接口：POST /api/like
// 规则：同一 IP 同一文章 24 小时内只能点一次；重复点赞返回当前赞数，不增加
// 人机验证：提交前先过 Turnstile 校验，验不过不计数（与评论接口一致）
// 只存 IP 的 SHA-256 哈希，不存明文 IP
// 缓存：点赞成功后刷新该文章的赞数缓存；重复点赞直接读缓存里的赞数
import { json, dbMissing, validPostId, clientIp, ipHash, getCount, setCachedCount, invalidateCachedCount, verifyTurnstile } from "./_lib.js";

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
  if (!validPostId(postId)) {
    return json({ ok: false, error: "文章 id 不合法" }, 400);
  }

  // Turnstile 人机验证（与评论接口一致：没配 secret 时跳过，见 _lib.js）
  const check = await verifyTurnstile(env, body.turnstile_token);
  if (check.skipped !== true && !check.ok) {
    return json({ ok: false, error: check.error || "人机验证失败，请重试" }, 403);
  }

  const hash = await ipHash(clientIp(request));

  // 查 24 小时内这个 IP 有没有给这篇文章点过赞
  const last = await env.DB.prepare(
    `SELECT created_at FROM likes WHERE post_id = ? AND ip_hash = ?
     ORDER BY created_at DESC LIMIT 1`
  ).bind(postId, hash).first();
  if (last && Date.now() - new Date(last.created_at + "Z").getTime() < 24 * 60 * 60 * 1000) {
    const count = await getCount(env, "likes", postId, "likes");
    return json({ ok: true, post_id: postId, count, liked: false, message: "24 小时内已经点过赞了" });
  }

  // 没点过：记一条点赞（只存 IP 哈希），赞数 +1
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);
  await env.DB.prepare(
    "INSERT INTO likes (post_id, ip_hash, created_at) VALUES (?, ?, ?)"
  ).bind(postId, hash, now).run();

  // 写成功后先失效旧缓存，再写新数：之后读到的赞数立刻就是最新值，不用等 60 秒过期
  await invalidateCachedCount("likes", postId);
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM likes WHERE post_id = ?"
  ).bind(postId).first();
  const count = row ? row.count : 1;
  await setCachedCount("likes", postId, count);
  return json({ ok: true, post_id: postId, count, liked: true });
}

export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return json({ ok: false, error: "只支持 POST 请求" }, 405);
  }
  return onRequestPost(context);
}
