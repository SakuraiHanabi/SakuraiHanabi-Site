# 个人站迁回 Astro 源码版 — 改动清单与搬运记录

> 状态：迁移进行中（2026-12-13）。工作目录 `~/workspace/site-astro-migration/`，
> 原始 Astro 源码来自 `~/workspace/user/astro-user/`（未动），线上版对照物是
> `~/workspace/site-github/index.html`（117,100 字节）与备份
> `~/workspace/site-backup-before-astro-migration-2026-12-13/`。
> 本次只做到“Astro 源码版搬完改动、本地能构建”，**不改 Cloudflare 设置、
> 不推 GitHub main、不动线上站**，切换需用户另行确认。

## 先说最重要的结构差异（不是简单的样式补丁）

线上版是**哈希路由单页应用**：一个 `index.html`，5 篇文章以内嵌 JS 数组
（`POSTS`）存在，靠 `#/`、`#/blog`、`#/blog/<slug>` 做路由，全部客户端渲染。
Astro 源码是**多页应用**：真实路径 `/`、`/blog`、`/blog/<slug>`、`/ship-log`、
`/about`、`/write`、`/rss.xml`，构建时由 Markdown 生成静态页。

所以这次迁移是把单页版的行为搬回多页结构，不是逐行复制。切换上线后，
文章地址会从 `#/blog/<slug>` 变成 `/blog/<slug>`（旧哈希地址会失效，
除非另加跳转——见“需要用户确认”一节）。

## 已核对、无需搬的

- **文章内容**：5 篇 Markdown 正文与线上版 `POSTS[].body` 逐字节一致
  （脚本比对，长度 820 / 624 / 794 / 492 / 330 均相同）。
- **封面图映射**（md5 核对一致）：img1=cover_outer_wilds_essay、
  img2=cover_quantum_architecture、img3=cover_astro_sandbox、
  img4=cover_brittle_hollow、img5=hibit_observatory_scene（主视觉）、
  img6=img7=hibit_sakurai_avatar（头像，线上版 img6 与 img7 是同一个文件，
  压缩上传时只留一份——另行安排，本次迁移不改图片格式与引用）。
- **字体文件**：`assets/fonts/font.woff2` 与源码
  `public/fonts/fusion-pixel-12px-proportional-zh_hans.ttf.woff2` md5 相同。
- **点赞/收藏持久化**：源码 `ArticleReaderTools.tsx` 已用 localStorage
  （`hearth-likes` / `hearth-bookmarks`），比线上版仅会话内有效更好，保留源码做法。
- **写作台草稿持久化**：源码用 localStorage（`hearth-local-posts`），
  比线上版仅会话内有效更好，保留源码做法。
- **文章目录（桌面端）**：源码 `[slug].astro` 已有右侧边栏目录
  （`headings` 取 h2/h3），线上版同款，保留；本次只补移动端目录（M11）。
- **阅读进度条**：源码 `ArticleReaderTools.tsx` 已有顶部进度条，保留。

## 改动清单（按搬运顺序）

### M1. 站点 URL 改为现用域名
- 改了哪里：`astro.config.mjs` 的 `site` 从 `https://sakuraihanabi.blog`
  改为 `https://sakuraihanabi.dpdns.org`；`src/pages/rss.xml.ts` 的回落地址同改。
- 为什么：源码里的 `sakuraihanabi.blog` 是旧占位域名，线上版 RSS 也曾因此写错。
- 目标文件：`astro.config.mjs`、`src/pages/rss.xml.ts`。
- 状态：✅ 已搬。

### M2. 默认夜间模式
- 改了哪里：线上版首屏就是深色（`<html class="dark">`、`state.theme="dark"`）；
  源码默认浅色，只在 localStorage 存过 `dark` 时才加 `dark`。
- 为什么：用户 2026-12-13 明确要求默认夜间。
- 目标文件：`src/layouts/BaseLayout.astro`（内联脚本：无保存值时默认加 `dark`，
  并给 `<html>` 写死 `class="dark"` 做首屏防闪白）、
  `src/components/ThemeToggle.tsx`（初始状态改为 `dark`）。
- 注意：源码的 localStorage 持久化保留（比线上版会话内有效更好）；用户已存过
  `light` 时仍尊重他的选择。
- 状态：✅ 已搬。

### M3. 浅色模式改暖奶油色
- 改了哪里：线上版浅色底 `#F5EFE2`（暖奶油）、文字暖深棕 `#2A2018`、
  次要文字 `#5C4E3E`、弱化文字 `#75634F`、主色 `#B44A1F`、卡片暖白 `#FBF6EA`；
  源码是近纯白 `#FAF9F6`、纯黑文字 `#171717`、次要 `#525660`、弱化 `#666A73`、
  主色 `#C25224`、卡片纯白。
- 为什么：用户觉得原浅色太白太刺眼。
- 目标文件：`src/` 下全部 `.astro` / `.tsx` / `.css`（共 169 处色值出现），
  只替换浅色档的 5 个色值，深色档（`#101216` / `#F2F0EB` / `#E37E4E` 等）不动。
- 状态：✅ 已搬（见下方校验）。

### M4. 字体加载方式（fetch + FontFace）
- 改了哪里：线上版不用 CSS `@font-face` 链接，改用 `fetch()` 取字节流再
  `FontFace` 注册，并用不带 `crossorigin` 的 `<link rel="preload">`，
  这样预加载能和 fetch 复用同一份缓存；源码是 CSS `@font-face` +
  带 `crossorigin` 的 preload。
- 为什么：桌面网页预览会把 CSS 里的字体链接改写成占位，标题回落成非像素字体。
- 目标文件：`src/layouts/BaseLayout.astro`（preload 去掉 `crossorigin`，
  加入 fetch + FontFace 内联脚本，路径 `/fonts/fusion-pixel-12px-proportional-zh_hans.ttf.woff2`）、
  `src/styles/global.css`（保留 `@font-face` 做后备）。
- 状态：✅ 已搬。

### M5. 导航改 CitrusGrid 翻转效果
- 改了哪里：线上版导航是固定 60px 格子，平时只显示图标，悬停/当前页时橙色板
  从顶部翻下（`rotateX(90deg)→0`，500ms），图标换成白色文字；源码是普通
  下划线文字链接。
- 为什么：用户 2026-12-13 要求按 citrusgrid.pages.dev 的效果做（后来说“算了，
  不弄这个了”是指停止继续调，但线上版最终保留的就是翻转版，迁移要与线上一致）。
- 目标文件：`src/styles/global.css`（加入 `.nav-clip` / `.nav-board` /
  `.nav-content` / `.nav-icon` / `.nav-label` 样式）、
  `src/layouts/BaseLayout.astro`（桌面导航与移动端抽屉都改成板面+内容双层结构，
  图标用内联线条 SVG）。
- 状态：✅ 已搬。

### M6. 写作台入口隐藏
- 改了哪里：线上版页眉没有“写作台”按钮，首页也没有“写新文章”链接，
  写作台页面本身保留（线上是 `#/write`，Astro 版是 `/write`），只是没有公开入口；
  源码两处都有入口。
- 为什么：用户 2026-12-13 要求去掉公开入口。
- 目标文件：`src/layouts/BaseLayout.astro`（删写作台按钮）、
  `src/pages/index.astro`（删“写新文章”链接）。
- 状态：✅ 已搬。

### M7. 首页改全屏主视觉 Hero
- 改了哪里：线上版首屏是全屏（`100svh`）观测窗大图 + 底部大标题
  “写代码、做设计，在安静处保留一份探索的余温”（琥珀色高亮）、头像身份行、
  向下滚动提示；源码是左右两栏小 Hero（左文字右 4:3 插画）。
- 为什么：用户 2026-12-13 要求全屏 Hero。
- 目标文件：`src/pages/index.astro`（Hero 区重写）、
  `src/styles/global.css`（加入 `.hero-full` 等样式）。
- 状态：✅ 已搬。

### M8. 主题切换 1000ms 渐变
- 改了哪里：线上版切换主题时加 `html.theme-anim` 约 1000ms（1060ms 后移除），
  只过渡颜色类属性，特意排除导航翻转层（`.nav-board/.nav-icon/.nav-label`）
  和 transform/opacity，导航翻转保持自己的 500ms；源码切换是瞬间跳变。
- 为什么：用户要求切换时平滑过渡，后来定为 1000ms。
- 目标文件：`src/styles/global.css`（加入 `.theme-anim` 规则）、
  `src/components/ThemeToggle.tsx`（切换时加/移除 `theme-anim`，1060ms 定时清理）。
- 状态：✅ 已搬。

### M9. 篝火音乐改播 MP3
- 改了哪里：线上版点篝火按钮播放上传的 MP3（`assets/audio/campfire.mp3`，
  13MB，`14.3 Billion Years`），用 fetch 取字节 → Blob 地址播放、循环；
  按钮文案“篝火弦音”/“弦音加载中…”/“弦音轻响中”；源码是用 WebAudio
  合成拨弦音，文案带“16-bit 弦音轻响中”。
- 为什么：用户上传了 MP3 源文件并要求替换合成音。
- 目标文件：`src/components/CampfireAudioToggle.tsx`（重写为 MP3 播放逻辑）、
  `public/audio/campfire.mp3`（已放入，md5 与线上版一致）。
- 注意：MP3 是 320kbps 原版（13MB）；压到 128kbps 的 5MB 版另行上传安排，
  本次迁移不换文件。
- 状态：✅ 已搬。

### M10. 图片懒加载 + 字体预加载
- 改了哪里：线上版非首屏图加 `loading="lazy" decoding="async"`，
  首屏主视觉加 `fetchpriority="high"`；字体 preload 已在 M4 中处理。
- 目标文件：`src/pages/index.astro`（头像 lazy、主视觉 high）、
  `src/components/BlogExplorer.tsx`（列表缩略图 lazy）、
  `src/pages/blog/[slug].astro`（封面图 lazy）、
  `src/pages/about.astro`（头像 lazy）。
- 状态：✅ 已搬。

### M11. 文章目录补移动端
- 改了哪里：线上版在正文顶部加可折叠 `<details>` 目录（窄屏 ≤1023px 显示，
  桌面端只用右侧边栏目录）；源码只有桌面端边栏目录，窄屏时目录沉到文章末尾。
- 目标文件：`src/pages/blog/[slug].astro`（正文顶部加 `toc-mobile`）、
  `src/styles/global.css`（加入 `.toc-mobile` 样式）。
- 状态：✅ 已搬。

### M12. 移动端适配（只搬能直接对应的部分）
- 改了哪里：线上版有一整块 ≤767px 媒体查询（触摸目标 ≥44px、表单 16px
  防聚焦缩放、单列重排、≤380px 收紧）。Astro 源码已有 Tailwind 响应式类，
  但没有这套系统性的移动端规则；且线上版的规则是按单页版自定义类名写的，
  不能直接照搬。
- 搬了：表单输入 16px（防 iOS 聚焦缩放）、页眉/导航/按钮最小触摸高度、
  抽屉与页脚间距收紧、超窄屏字号收紧。
- 未搬（待办）：按单页版类名写的逐页细节（文章列表、飞船日志节点尺寸、
  写作台编辑器等），Astro 版需按真实渲染效果逐页核对后再补。
- 目标文件：`src/styles/global.css`。
- 状态：⚠️ 部分已搬，余下待真机/浏览器核对。

### M13. 布局不左右跳（已核查，无需搬）
- 核查结果：线上版文件里**没有** `scrollbar-gutter`（之前 artifact 预览里
  的修复没有进导出的 index.html）；线上版实际靠统一内容列宽避免位移：
  各页共用 64rem 内容列，关于页内层再收窄到 48rem 但左对齐。
  Astro 源码各页已统一用 `max-w-5xl`（=64rem），关于页 `max-w-3xl`（=48rem），
  机制与线上版一致，无需改动。切换上线后仍需实测各页切换是否位移。
- 状态：✅ 已核查，无需搬。

### M14. RSS（保留 Functions 版，源码版只改域名）
- 情况：线上 RSS 由 Cloudflare Pages Function `functions/rss.xml.js`
  提供（已验证，域名正确）；Astro 源码 `src/pages/rss.xml.ts` 也会生成
  `/rss.xml`，但 site 是旧域名。Pages 上 Function 路由优先于静态文件，
  两者并存不会冲突。
- 做法：`rss.xml.ts` 的 site 回落地址随 M1 改为 `sakuraihanabi.dpdns.org`；
  `functions/rss.xml.js` 原样保留在迁移目录；线上版 `downloadRss()`
  那种“下载文件”的 RSS 按钮逻辑不搬（Astro 版页脚直接链 `/rss.xml`）。
- 状态：✅ 已搬（只改域名）。

### M15. 后端与统计页（原样带入，不动逻辑）
- `functions/api/`（点赞/评论/访问量/统计）、`functions/rss.xml.js`、
  `BACKEND.md`、`.github/workflows/backup-d1.yml` 原样复制进迁移目录。
- `stats.html` 从仓库根目录移到 `public/stats.html`（Astro 构建只部署
  `dist/`，根目录的 `stats.html` 不会被部署；放 `public/` 后会原样进 `dist/`）。
- `functions/` 与 `.github/` 仍在仓库根目录（与 Astro 项目同级），
  Cloudflare Pages 部署时输出目录改为 `dist` 即可继续工作。
- 状态：✅ 已搬（仅移动位置，未改逻辑）。

## 部署结构变化（切换上线前必须确认）

| 现在（静态版） | 迁移后（Astro 版） |
|---|---|
| Pages：框架无、构建命令空、输出目录根目录 | Pages：框架 Astro、构建命令 `npm run build`（或 `bun run build`）、输出目录 `dist` |
| `index.html` 在仓库根目录 | 构建产物在 `dist/`，源码在 `src/` |
| 资源路径 `assets/images/…`、`assets/fonts/…`、`assets/audio/…` | 图片走 `src/assets/`（构建时处理）、字体 `public/fonts/`、音乐 `public/audio/`；`functions/` 仍在根目录 |
| 文章地址 `#/blog/<slug>`（哈希） | 真实路径 `/blog/<slug>` |

## 需要用户确认的事

1. **旧哈希地址失效**：`#/blog/<slug>`、`#/ship-log` 等旧地址在 Astro 版下
   不再是路由。是否需要加一个兼容跳转（打开旧地址自动跳到新地址）？
   如需，在 `public/` 里加一个极简的哈希兼容页或在 `index.html` 层面处理，
   另行安排。
2. **统计页口令**：`STATS_TOKEN` 环境变量已配在 Cloudflare 项目上，
   与构建方式无关，切换后继续有效，无需重配。
3. **WebP 替换**：本次迁移保持 `.jpg` 引用不变；压缩好的 WebP（`~/workspace/site-compressed-2026-12-13/assets/`）
   另行上传替换，替换时封面图要同步改 `src/content/blog/*.md` 的 `coverImage`。
4. **点赞/评论前端接入**：后端接口已就绪，但文章页的点赞按钮目前还是
   localStorage 本地态，未接 `/api/like`；评论框也还没做。这是下一步，
   不在本次迁移范围内。

## 搬运进度

- 已搬：M1、M2、M3、M4、M5、M6、M7、M8、M9、M10、M11、M14、M15（13 项）
- 部分：M12（已搬通用部分，逐页细节待核对）
- 无需搬：M13（已核查）
- 本地构建：✅ 成功，见“构建验证”。

## 构建验证（2026-12-13）

- 依赖安装：`bun install`，359 个包，`node_modules` 319MB，用时约 39 秒。
  另有 2 个被拦截的 postinstall 脚本（`@google/genai` 的 no-op preinstall、
  `protobufjs` 的 postinstall），已用 `bun pm untrusted` 放行，无异常。
  注意：`@google/genai`、`express` 是源码自带的沙盒服务端依赖，构建本身用不上，
  但会一起装进来。
- 构建：`bun run build`，成功，10 个页面：`/`、`/blog`、5 篇 `/blog/<slug>`、
  `/ship-log`、`/about`、`/write`、`/rss.xml`。产物 `dist/` 20MB
  （主要是 13MB 的 `campfire.mp3`）。
- 产物核查（`dist/` 内实测）：
  - 首页含 `hero-full`、翻转导航 `nav-board`、`<html class="dark">`、
    无 `crossorigin` 的字体 preload、fetch + FontFace 内联脚本、
    主视觉 `fetchpriority="high"`、头像 `loading="lazy"`；
  - 全站无“写新文章”、无 `sakuraihanabi.blog`；
  - 构建后的 CSS 含 `theme-anim`、`nav-board`、`hero-full`、`toc-mobile`；
  - `CampfireAudioToggle` 的 JS 含 `/audio/campfire.mp3` 与“弦音轻响中”；
  - `ThemeToggle` 的 JS 含 `theme-anim` 与 `hearth-theme`；
  - `dist/rss.xml` 域名已是 `https://sakuraihanabi.dpdns.org/`；
  - `dist/stats.html`、`dist/audio/campfire.mp3`、`dist/fonts/*.woff2` 齐全；
  - 文章页含移动端目录 `toc-mobile` 与桌面端目录 `toc-card`。
- 未验证：真实浏览器里的视觉效果（翻转导航动画、Hero 全屏高度、移动端目录
  点按、夜间/浅色切换 1000ms 渐变、篝火 MP3 实际出声）。构建只证明
  代码能跑通、产物齐全，上线前需在浏览器里看一遍。
