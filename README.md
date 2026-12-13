[English version](README.en.md)

# SakuraiHanabi-Site

SakuraiHanabi 的个人博客 —— Astro 搭建，像素风

在线地址：https://sakuraihanabi.dpdns.org/

## 这个仓库里有什么

- `src/` —— Astro 源码（页面、组件、样式、文章 Markdown 在 `src/content/blog/`）
- `public/` —— 直接部署的静态文件（字体、篝火音乐、站长统计页）
- `functions/` —— Cloudflare Pages Functions 后端（点赞/评论/访问量/统计/RSS）
- `dist/` —— 本地构建产物，不进仓库
- `BACKEND.md` —— 后端说明（数据库、接口、审核、备份）
- `MIGRATION.md` —— 从静态单页版迁回 Astro 的改动清单

## 怎么部署

Cloudflare Pages 已连上这个仓库，推到 `main` 分支就会自动构建部署：

- 框架：Astro
- 构建命令：`npm run build`
- 输出目录：`dist`

本地构建：`bun install`，再 `bun run build`（或 `npm install` + `npm run build`）。

文章地址是真实路径，如 `/blog/twenty-two-minutes-at-the-campfire/`。
