// 查赞数接口：GET /api/likes?post=文章id
import { json, dbMissing, validPostId } from "./_lib.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return dbMissing();

  const postId = new URL(request.url).searchParams.get("post");
  if (!validPostId(postId)) {
    return json({ ok: false, error: "文章 id 不合法" }, 400);
  }

  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM likes WHERE post_id = ?"
  ).bind(postId).first();

  return json({ ok: true, post_id: postId, count: row ? row.count : 0 });
}

export async function onRequest(context) {
  if (context.request.method !== "GET") {
    return json({ ok: false, error: "只支持 GET 请求" }, 405);
  }
  return onRequestGet(context);
}
