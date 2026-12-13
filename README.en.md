[中文版](README.md)

# SakuraiHanabi-Site

Personal blog of SakuraiHanabi — Astro, pixel style

Live site: https://sakuraihanabi.dpdns.org/

## What's in this repo

- `src/` — Astro source (pages, components, styles, posts in `src/content/blog/`)
- `public/` — static files deployed as-is (fonts, campfire music, stats page)
- `functions/` — Cloudflare Pages Functions backend (likes / comments / views / stats / RSS)
- `dist/` — local build output, not committed
- `BACKEND.md` — backend notes (database, APIs, moderation, backup)
- `MIGRATION.md` — change list for the migration back to Astro from the static single-page version

## Deploy

Cloudflare Pages is connected to this repo. Push to `main` and Pages builds and deploys automatically:

- Framework: Astro
- Build command: `npm run build`
- Output directory: `dist`

Build locally with `bun install` then `bun run build` (or `npm install` + `npm run build`).

Post URLs are real paths, e.g. `/blog/twenty-two-minutes-at-the-campfire/`.
