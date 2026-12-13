// 在线发布接口：POST /api/publish
// 流程：写作台点“发布”→ 前端把标题、简介、分类、正文 POST 到这里
// → 后端校验字段 → 用 GitHub API 把 .md 文件提交到仓库 src/content/blog/
// → Cloudflare Pages 自动构建部署，文章就上线了
// 令牌：只从 Pages 环境变量 GITHUB_TOKEN 读，绝不写进代码和仓库
// 没配令牌时直接返回明确错误，不会静默失败
// 安全：只接受四个合法分类；文件名只允许小写字母、数字、横线；
// 正文由后端按固定格式拼 frontmatter，不直接信任前端传来的现成文件内容
import { json } from "./_lib.js";

// 合法分类：与 src/content.config.ts 里的 category 枚举一致
const CATEGORIES = ["星际拓荒", "前端工程", "随笔手记", "空间设计"];

// 文件名：只允许小写字母、数字、横线，3-100 个字符（与前端 slugifyTitle 的产出一致）
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,99}$/;

// 仓库：默认本站仓库，可用环境变量 GITHUB_REPO 覆盖（格式：用户名/仓库名）
const DEFAULT_REPO = "SakuraiHanabi/SakuraiHanabi-Site";

// 按 buildFrontmatterMarkdown 的格式拼 .md 文件内容（后端自己拼，不用前端传来的成品）
function buildMarkdown({ title, description, category, content }) {
  const safeTitle = title.trim().replace(/"/g, '\\"');
  const safeDesc = description.trim().replace(/"/g, '\\"');
  const dateStr = new Date().toISOString().slice(0, 10);
  return [
    "---",
    `title: "${safeTitle}"`,
    `description: "${safeDesc}"`,
    `pubDate: ${dateStr}`,
    `category: "${category}"`,
    "featured: false",
    "connections: []",
    "---",
    "",
    content.trim(),
    "",
  ].join("\n");
}

// Workers 里没有 Buffer，用 TextEncoder + 分块 btoa 做 UTF-8 的 base64（中文标题和正文需要）
function toBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  // 令牌未配置：直接告诉用户，不往下走
  const token = env.GITHUB_TOKEN;
  if (!token) {
    return json({ ok: false, error: "未配置发布令牌，请先在 Cloudflare 控制台给 Pages 项目加上 GITHUB_TOKEN 环境变量" }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "请求内容不是合法的 JSON" }, 400);
  }

  // 字段校验：与前端 validateDraftInput 的规则一致
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const category = body.category;
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const slug = body.slug;

  if (title.length < 2) return json({ ok: false, error: "请输入至少 2 个字符的文章标题" }, 400);
  if (description.length < 6) return json({ ok: false, error: "请输入至少 6 个字符的简要摘要" }, 400);
  if (content.length < 10) return json({ ok: false, error: "正文内容至少需要 10 个字符" }, 400);
  if (!CATEGORIES.includes(category)) return json({ ok: false, error: "文章分类不合法" }, 400);
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) {
    return json({ ok: false, error: "文章文件名不合法" }, 400);
  }

  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const path = `src/content/blog/${slug}.md`;
  const apiBase = `https://api.github.com/repos/${repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "sakuraihanabi-site-publish",
  };

  // 先查同名文件是否已存在：存在就拒绝覆盖，避免不小心顶掉旧文章
  let existing;
  try {
    const check = await fetch(`${apiBase}?ref=main`, { headers });
    if (check.status === 200) {
      existing = await check.json();
    } else if (check.status !== 404) {
      return json({ ok: false, error: "检查文章是否已存在时出错，请稍后重试" }, 502);
    }
  } catch {
    return json({ ok: false, error: "连接 GitHub 失败，请稍后重试" }, 502);
  }
  if (existing) {
    return json({ ok: false, error: "同名文章已存在，请改一下标题，或先在仓库里处理旧文章" }, 409);
  }

  // 提交新文件到 main 分支
  const mdContent = buildMarkdown({ title, description, category, content });
  let res;
  try {
    res = await fetch(apiBase, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `新增文章：${title}`,
        content: toBase64(mdContent),
        branch: "main",
      }),
    });
  } catch {
    return json({ ok: false, error: "连接 GitHub 失败，请稍后重试" }, 502);
  }

  if (res.status === 401 || res.status === 403) {
    return json({ ok: false, error: "发布令牌无效或权限不足，请检查 GITHUB_TOKEN 是否有仓库内容写入权限" }, 502);
  }
  if (!res.ok) {
    return json({ ok: false, error: "提交到 GitHub 失败，请稍后重试" }, 502);
  }

  // 提交成功：Cloudflare Pages 会自动构建部署，约半分钟后文章上线
  return json({ ok: true, slug, url: `/blog/${slug}/`, message: "已提交，正在构建部署，约半分钟后上线" });
}

export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return json({ ok: false, error: "只支持 POST 请求" }, 405);
  }
  return onRequestPost(context);
}
