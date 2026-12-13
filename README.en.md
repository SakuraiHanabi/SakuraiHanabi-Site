# SakuraiHanabi-Site

[English](./README.en.md) | [简体中文](./README.md)

Personal blog of SakuraiHanabi — Astro, pixel style

Live site: https://sakuraihanabi.dpdns.org/

## What's in this repo

- `src/` — Astro source (pages, components, styles, posts in `src/content/blog/`)
- `public/` — static files deployed as-is (fonts, campfire music, stats page)
- `functions/` — Cloudflare Pages Functions backend (likes / comments / views / stats / RSS)
- `dist/` — local build output, not committed
- `BACKEND.md` — backend notes (database, APIs, moderation, backup)
- `MIGRATION.md` — change list for the migration back to Astro from the static single-page version

---

## Local Development

Requires Node.js 18+, or Bun:

```bash
# 1. Install dependencies
bun install

# 2. Start the dev server
bun run dev

# 3. Type-check
bun run lint

# 4. Build for production
bun run build
```

---

## Deploy

Cloudflare Pages is connected to this repo. Push to `main` and Pages builds and deploys automatically:

- Framework: Astro
- Build command: `npm run build`
- Output directory: `dist`

Post URLs are real paths, e.g. `/blog/twenty-two-minutes-at-the-campfire/`.

---

## Tech Stack

- Astro 7
- React 19
- TypeScript
- Tailwind CSS 4
- Cloudflare Pages Functions
- Cloudflare D1
- GitHub Actions
