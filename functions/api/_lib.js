// 公共工具：接口共用（文件以下划线开头，不会被当成路由）
// 绑定说明：Pages 项目需绑定 D1 数据库，绑定变量名固定为 DB

// 统一返回 JSON（中文提示）
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

// 数据库未绑定的统一提示（D1 还没建好或没绑定时走这里）
export function dbMissing() {
  return json({ ok: false, error: "数据库未绑定，请先在 Cloudflare 控制台创建并绑定 D1 数据库" }, 503);
}

// 校验文章 id：只允许字母、数字、横线、下划线，长度 1-100
// 前端点赞/评论/访问量时传的 post_id 建议用文章 slug，例如 "post-1"
export function validPostId(v) {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(v);
}

// 取访客 IP（Cloudflare 会把真实 IP 放在 CF-Connecting-IP 里）
export function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "";
}

// 只存 IP 的 SHA-256 哈希，不存明文 IP；点赞 24 小时去重、评论限速、访问量 24 小时去重都用它
export async function ipHash(ip) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip || "unknown"));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- 计数缓存：点赞数、访问量 60 秒缓存，不每次都查数据库 ----
// 原理：用 Cloudflare Cache API（caches.default），按“种类 + 文章 id”做缓存键，
// 存一份带 Cache-Control: max-age=60 的 JSON。GET 接口先读缓存，命中就直接返回，
// 60 秒内不命中才查一次数据库并回填缓存。
// 缓存失效：点赞 / 记访问量成功后，立刻删掉对应文章的缓存并写入新数字，
// 所以写操作后读到的永远是最新数，不会等 60 秒才更新；读多写少时缓存才真正省查询。
// 注意：Cache API 是按边缘节点存的，不同节点可能各有一份 60 秒内的旧数，
// 访客看到的数字最多滞后 60 秒，这是可以接受的；评论公开列表不走这个缓存（见 comments.js），
// 避免审核通过后访客还要等才看得到。
export const COUNT_CACHE_TTL = 60; // 秒

// 缓存键：用一个内部地址当键，不会真的对外请求
function cacheKey(kind, postId) {
  return `https://cache.internal/count/${kind}/${encodeURIComponent(postId)}`;
}

// 读缓存里的计数，命中返回数字，没命中或缓存不可用返回 null（调用方再查数据库）
export async function getCachedCount(kind, postId) {
  try {
    const cache = caches.default;
    const res = await cache.match(new Request(cacheKey(kind, postId)));
    if (!res) return null;
    const data = await res.json();
    return typeof data.count === "number" ? data.count : null;
  } catch {
    return null; // 缓存读失败就当没命中，照常查数据库
  }
}

// 把计数写进缓存，60 秒有效
export async function setCachedCount(kind, postId, count) {
  try {
    const cache = caches.default;
    await cache.put(
      new Request(cacheKey(kind, postId)),
      new Response(JSON.stringify({ count }), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": `public, max-age=${COUNT_CACHE_TTL}`,
        },
      })
    );
  } catch {
    // 缓存写失败不影响主流程，忽略
  }
}

// 删掉某篇文章的计数缓存（写操作成功后调用）
export async function invalidateCachedCount(kind, postId) {
  try {
    await caches.default.delete(new Request(cacheKey(kind, postId)));
  } catch {
    // 删失败不影响主流程，缓存 60 秒后也会自己过期
  }
}

// 查数据库 COUNT 并回填缓存：GET 接口共用，先读缓存，命中直接返回，没命中才查库
export async function getCount(env, table, postId, kind) {
  const cached = await getCachedCount(kind, postId);
  if (cached !== null) return cached;
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS count FROM ${table} WHERE post_id = ?`
  ).bind(postId).first();
  const count = row ? row.count : 0;
  await setCachedCount(kind, postId, count);
  return count;
}

// Turnstile 人机验证（预留逻辑）
// 未接 Turnstile：Pages 环境变量里没有 TURNSTILE_SECRET 时直接跳过，接口照常工作
// 已接 Turnstile：前端把 turnstile_token 传过来，后端拿 secret 去 Cloudflare 校验
export async function verifyTurnstile(env, token) {
  const secret = env.TURNSTILE_SECRET;
  if (!secret) return { skipped: true }; // 未配置 secret，跳过校验
  if (!token) return { ok: false, error: "请先完成人机验证" };
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token }),
  });
  const data = await res.json();
  if (!data.success) return { ok: false, error: "人机验证失败，请重试" };
  return { ok: true };
}
