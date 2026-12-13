// 访问量接口：POST /api/view
// 规则：同一 IP 同一文章 24 小时内只记一次；刷新页面不重复计数，重复记访问量返回当前访问量，不增加
// 只存 IP 的 SHA-256 哈希，不存明文 IP
// 缓存：记访问量成功后刷新该文章的访问量缓存；重复记访问量直接读缓存里的访问量
import { json, dbMissing, validPostId, clientIp, ipHash, getCount, setCachedCount, invalidateCachedCount } from "./_lib.js";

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

  const hash = await ipHash(clientIp(request));

  // 查 24 小时内这个 IP 有没有给这篇文章记过访问量
  const last = await env.DB.prepare(
    `SELECT created_at FROM views WHERE post_id = ? AND ip_hash = ?
     ORDER BY created_at DESC LIMIT 1`
  ).bind(postId, hash).first();
  if (last && Date.now() - new Date(last.created_at + "Z").getTime() < 24 * 60 * 60 * 1000) {
    const count = await getCount(env, "views", postId, "views");
    return json({ ok: true, post_id: postId, count, counted: false, message: "24 小时内已经记过访问量了" });
  }

  // 没记过：记一条访问量（只存 IP 哈希），访问量 +1
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);
  await env.DB.prepare(
    "INSERT INTO views (post_id, ip_hash, created_at) VALUES (?, ?, ?)"
  ).bind(postId, hash, now).run();

  // 写成功后先失效旧缓存，再写新数：之后读到的访问量立刻就是最新值，不用等 60 秒过期
  await invalidateCachedCount("views", postId);
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM views WHERE post_id = ?"
  ).bind(postId).first();
  const count = row ? row.count : 1;
  await setCachedCount("views", postId, count);
  return json({ ok: true, post_id: postId, count, counted: true });
}

export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return json({ ok: false, error: "只支持 POST 请求" }, 405);
  }
  return onRequestPost(context);
}
