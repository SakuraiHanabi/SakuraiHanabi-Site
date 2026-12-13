// 已发布文章编辑接口：GET /api/edit?slug=xxx（读原文）、POST /api/edit（保存修改）
// 流程：写作台选一篇已发布文章 → 后端从仓库读 .md 原文返回标题、简介、分类、正文
// → 站长在写作台改完点“保存修改”→ 后端用 GitHub API 更新 .md 文件
// → Cloudflare Pages 自动构建部署，新版约半分钟后上线
// 安全：文章页上没有编辑入口，只有写作台能调这个接口，
// 和发布接口（/api/publish）是同样的信任方式，不设口令；
// 令牌：读/写仓库文件用 Pages 环境变量 GITHUB_TOKEN（和发布接口共用同一把）；
// 保存时只改标题、简介、分类三行和正文，星球、频段、坐标、封面、
// 关联文章等其他 frontmatter 行原样保留，不会丢；
// 文件名（slug）不改，改标题也不会改文章链接；
// 文章不存在时拒绝保存，不会新建文件（新建走发布接口）
import { json } from "./_lib.js";

// 合法分类：与 src/content.config.ts 里的 category 枚举一致
const CATEGORIES = ["星际拓荒", "前端工程", "随笔手记", "空间设计"];

// 文件名：只允许小写字母、数字、横线，3-100 个字符（与发布接口一致）
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,99}$/;

// 仓库：默认本站仓库，可用环境变量 GITHUB_REPO 覆盖（格式：用户名/仓库名）
const DEFAULT_REPO = "SakuraiHanabi/SakuraiHanabi-Site";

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

// base64 解回 UTF-8 文本（读仓库文件时用）
function fromBase64(b64) {
  const binary = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// 从 .md 文本里拆出 frontmatter 行和正文
function splitMarkdown(md) {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { frontmatterLines: [], body: md };
  return { frontmatterLines: match[1].split(/\r?\n/), body: match[2] };
}

// 取 frontmatter 里某一行的值（去引号、去首尾空格）
function frontmatterValue(lines, key) {
  const line = lines.find((l) => l.startsWith(`${key}:`));
  if (!line) return "";
  return line
    .slice(key.length + 1)
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/\\"/g, '"');
}

// 只替换标题、简介、分类三行，其他 frontmatter 行原样保留；
// 三行里缺了哪行就补在 frontmatter 末尾
function rebuildMarkdown(oldMd, { title, description, category, content }) {
  const { frontmatterLines } = splitMarkdown(oldMd);
  const safeTitle = title.trim().replace(/"/g, '\\"');
  const safeDesc = description.trim().replace(/"/g, '\\"');
  const replacements = {
    title: `title: "${safeTitle}"`,
    description: `description: "${safeDesc}"`,
    category: `category: "${category}"`,
  };
  const seen = new Set();
  const nextLines = frontmatterLines.map((line) => {
    const key = line.split(":")[0].trim();
    if (key in replacements) {
      seen.add(key);
      return replacements[key];
    }
    return line;
  });
  for (const key of Object.keys(replacements)) {
    if (!seen.has(key)) nextLines.push(replacements[key]);
  }
  return ["---", ...nextLines, "---", "", content.trim(), ""].join("\n");
}

// 从仓库读一篇已发布文章的原文，返回标题、简介、分类、正文
async function readArticle(env, slug) {
  const token = env.GITHUB_TOKEN;
  if (!token) {
    return {
      error: json(
        { ok: false, error: "未配置发布令牌，请先在 Cloudflare 控制台给 Pages 项目加上 GITHUB_TOKEN 环境变量" },
        503
      ),
    };
  }
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const path = `src/content/blog/${slug}.md`;
  const apiBase = `https://api.github.com/repos/${repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "sakuraihanabi-site-edit",
  };
  let file;
  try {
    const res = await fetch(`${apiBase}?ref=main`, { headers });
    if (res.status === 404) {
      return { error: json({ ok: false, error: "这篇文章不存在，请先在仓库里确认" }, 404) };
    }
    if (!res.ok) {
      return { error: json({ ok: false, error: "读取文章失败，请稍后重试" }, 502) };
    }
    file = await res.json();
  } catch {
    return { error: json({ ok: false, error: "连接 GitHub 失败，请稍后重试" }, 502) };
  }
  let oldMd;
  try {
    oldMd = fromBase64(file.content || "");
  } catch {
    return { error: json({ ok: false, error: "读取文章失败，请稍后重试" }, 502) };
  }
  const { frontmatterLines, body } = splitMarkdown(oldMd);
  return {
    file,
    oldMd,
    data: {
      ok: true,
      slug,
      title: frontmatterValue(frontmatterLines, "title"),
      description: frontmatterValue(frontmatterLines, "description"),
      category: frontmatterValue(frontmatterLines, "category"),
      pubDate: frontmatterValue(frontmatterLines, "pubDate"),
      planet: frontmatterValue(frontmatterLines, "planet"),
      content: body.trim(),
    },
  };
}

// GET /api/edit?slug=xxx：读一篇已发布文章的原文，载入写作台编辑器
export async function onRequestGet(context) {
  const { request, env } = context;
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!SLUG_RE.test(slug)) {
    return json({ ok: false, error: "文章链接不合法" }, 400);
  }
  const result = await readArticle(env, slug);
  if (result.error) return result.error;
  return json(result.data);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "请求内容不是合法的 JSON" }, 400);
  }

  const slug = body.slug;
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) {
    return json({ ok: false, error: "文章链接不合法" }, 400);
  }

  const token = env.GITHUB_TOKEN;
  if (!token) {
    return json({ ok: false, error: "未配置发布令牌，请先在 Cloudflare 控制台给 Pages 项目加上 GITHUB_TOKEN 环境变量" }, 503);
  }

  // 先从仓库读当前文件：拿到 SHA（保存时要用）和原文（载入和保留其他 frontmatter 行要用）
  const result = await readArticle(env, slug);
  if (result.error) return result.error;
  const { file, oldMd } = result;

  // 载入原文：把标题、简介、分类、正文发给前端编辑器
  if (body.action === "load") {
    return json(result.data);
  }

  if (body.action !== "save") {
    return json({ ok: false, error: "不支持的操作" }, 400);
  }

  // 保存：字段校验，与发布接口和前端 validateDraftInput 的规则一致
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const category = body.category;
  const content = typeof body.content === "string" ? body.content.trim() : "";

  if (title.length < 2) return json({ ok: false, error: "请输入至少 2 个字符的文章标题" }, 400);
  if (description.length < 6) return json({ ok: false, error: "请输入至少 6 个字符的简要摘要" }, 400);
  if (content.length < 10) return json({ ok: false, error: "正文内容至少需要 10 个字符" }, 400);
  if (!CATEGORIES.includes(category)) return json({ ok: false, error: "文章分类不合法" }, 400);

  // 更新已有文件：必须带上读到的 SHA，否则 GitHub 会拒绝
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const apiBase = `https://api.github.com/repos/${repo}/contents/src/content/blog/${slug}.md`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "User-Agent": "sakuraihanabi-site-edit",
  };
  const newMd = rebuildMarkdown(oldMd, { title, description, category, content });
  let res;
  try {
    res = await fetch(apiBase, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `更新文章：${title}`,
        content: toBase64(newMd),
        sha: file.sha,
        branch: "main",
      }),
    });
  } catch {
    return json({ ok: false, error: "连接 GitHub 失败，请稍后重试" }, 502);
  }

  if (res.status === 401 || res.status === 403) {
    return json({ ok: false, error: "发布令牌无效或权限不足，请检查 GITHUB_TOKEN 是否有仓库内容写入权限" }, 502);
  }
  if (res.status === 409) {
    return json({ ok: false, error: "文章刚被别人改过，请重新载入后再保存" }, 409);
  }
  if (!res.ok) {
    return json({ ok: false, error: "提交到 GitHub 失败，请稍后重试" }, 502);
  }

  // 提交成功：Cloudflare Pages 会自动构建部署，约半分钟后新版上线
  return json({ ok: true, slug, url: `/blog/${slug}/`, message: "已提交，正在构建部署，约半分钟后上线" });
}

export async function onRequest(context) {
  if (context.request.method === "GET") return onRequestGet(context);
  if (context.request.method === "POST") return onRequestPost(context);
  return json({ ok: false, error: "只支持 GET 或 POST 请求" }, 405);
}
