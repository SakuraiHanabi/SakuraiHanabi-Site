// 查访问量接口：GET /api/views?post=文章id
// 优化：访问量走 60 秒缓存（见 _lib.js），命中直接返回，不查数据库；
// 记访问量成功后缓存会立刻刷新，所以写完马上读也是最新数。
import { json, dbMissing, validPostId, getCount } from "./_lib.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return dbMissing();

  const postId = new URL(request.url).searchParams.get("post");
  if (!validPostId(postId)) {
    return json({ ok: false, error: "文章 id 不合法" }, 400);
  }

  const count = await getCount(env, "views", postId, "views");
  return json({ ok: true, post_id: postId, count });
}

export async function onRequest(context) {
  if (context.request.method !== "GET") {
    return json({ ok: false, error: "只支持 GET 请求" }, 405);
  }
  return onRequestGet(context);
}
