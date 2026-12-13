// RSS 订阅源：GET /rss.xml，返回真正的 RSS 2.0
// 修之前的问题：站里 RSS 按钮是前端 JS 生成 Blob 强制下载，
// 浏览器打不开、RSS 阅读器也订阅不了。现在改成服务端直出，
// Content-Type 是 application/rss+xml，阅读器直接拿这个地址订阅即可。
//
// 文章清单说明：这里的 5 篇文章是从 index.html 里的 POSTS 复制的元数据
// （标题、摘要、发布日期、slug），因为 Pages Functions 读不到 index.html
// 里的 JS 变量。以后站里新增文章时，要同步在这里加一条，否则新文章
// 不会出现在订阅源里。链接用主域名 sakuraihanabi.dpdns.org。
// 文章在站内是单页应用，地址是 #/blog/<slug>/ 这种 hash 路由。

const SITE_URL = "https://sakuraihanabi.dpdns.org";

// 文章元数据（与 index.html 的 POSTS 同步，按发布时间倒序）
const POSTS = [
  {
    slug: "twenty-two-minutes-at-the-campfire",
    title: "木炉星篝火旁的 22 分钟",
    description:
      "为什么《星际拓荒》能用没有任务清单的 22 分钟循环，成为最令人难忘的宇宙诗篇。",
    pubDate: "2026-12-10",
  },
  {
    slug: "nomai-architecture-and-knowledge-locks",
    title: "挪麦人的螺旋建筑与“知识锁”设计",
    description:
      "从碎空星的悬空城出发，聊一聊信息可视化、空间引导与非线性叙事的克制美学。",
    pubDate: "2026-12-04",
  },
  {
    slug: "astro-static-observatory-on-sandbox",
    title: "用 Astro 在沙盒服务器上搭建零数据库博客",
    description:
      "为什么个人博客不需要庞大的后端数据库，以及如何用 Astro Content Collections 构建极速静态站点。",
    pubDate: "2026-11-28",
  },
  {
    slug: "orbital-mechanics-and-fragile-worlds",
    title: "沙漏双星的潮汐与微型宇宙的物理浪漫",
    description:
      "当整个太阳系只有几公里直径时，天体物理与手工细节是如何共同营造真实感的。",
    pubDate: "2026-11-16",
  },
  {
    slug: "notes-from-the-quantum-moon",
    title: "来自第六位置的深夜备忘录",
    description:
      "关于为什么每个写代码和画画的人，都应该在互联网上保留一块属于自己的篝火。",
    pubDate: "2026-11-05",
  },
];

// XML 转义：标题、摘要里可能有 & < > " 这些字符，必须转义否则 XML 非法
function escXml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function onRequest() {
  const items = POSTS.map((p) => {
    const link = `${SITE_URL}/#/blog/${p.slug}/`;
    const pubDate = new Date(`${p.pubDate}T00:00:00Z`).toUTCString();
    return (
      `    <item>\n` +
      `      <title>${escXml(p.title)}</title>\n` +
      `      <link>${link}</link>\n` +
      `      <guid isPermaLink="true">${link}</guid>\n` +
      `      <pubDate>${pubDate}</pubDate>\n` +
      `      <description>${escXml(p.description)}</description>\n` +
      `    </item>`
    );
  }).join("\n");

  const lastBuildDate = new Date(`${POSTS[0].pubDate}T00:00:00Z`).toUTCString();
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0">\n` +
    `  <channel>\n` +
    `    <title>SakuraiHanabi · 个人博客</title>\n` +
    `    <description>SakuraiHanabi 的极简个人博客 —— 记录前端工程、空间设计与日常随笔。</description>\n` +
    `    <link>${SITE_URL}/</link>\n` +
    `    <language>zh-CN</language>\n` +
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>\n` +
    items +
    `\n  </channel>\n</rss>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      // 关键：用 RSS 的 Content-Type，浏览器会直接显示 XML，
      // RSS 阅读器也能识别并订阅，不会再触发下载
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
