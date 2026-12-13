import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function copyUnbundledSrcAssets() {
  return {
    name: 'copy-unbundled-src-assets',
    apply: 'build',
    closeBundle(error) {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      const srcAssets = path.resolve(__dirname, 'src/assets');
      const distAssets = path.resolve(distDir, 'src/assets');
      if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
        fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
      }
    },
  };
}

export default defineConfig({
  site: process.env.APP_URL || 'https://sakuraihanabi.dpdns.org',
  // 尾斜杠统一：站内页面地址一律带尾斜杠，避免无斜杠地址被服务器 308 跳转多跑一趟
  trailingSlash: 'always',
  // 自动预加载：全站链接都预取，进入视口就取（文章只有 5 篇，无压力）；
  // 顶部导航仍保留 data-astro-prefetch，点按前大概率已取好，切页更快。
  // 视口策略比悬停更早触发，慢网下 Astro 会自动节流，不会硬抢带宽。
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
  server: {
    port: 3000,
    host: true,
  },
  devToolbar: {
    enabled: false,
  },
  integrations: [react()],
  vite: {
    plugins: [tailwindcss(), copyUnbundledSrcAssets()],
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      allowedHosts: true,
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  },
});
