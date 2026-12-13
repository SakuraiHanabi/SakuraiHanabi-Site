// 公共工具：三个接口共用（文件以下划线开头，不会被当成路由）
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
// 前端点赞/评论时传的 post_id 建议用文章 slug，例如 "post-1"
export function validPostId(v) {
  return typeof v === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(v);
}

// 取访客 IP（Cloudflare 会把真实 IP 放在 CF-Connecting-IP 里）
export function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "";
}

// 只存 IP 的 SHA-256 哈希，不存明文 IP；仅评论限速用，点赞不用 IP
export async function ipHash(ip) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip || "unknown"));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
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
