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
  // 悬停预加载：只预加载带 data-astro-prefetch 的链接，鼠标悬停 80ms 后才取；
  // 省流量模式 / 慢网下 Astro 会自动跳过悬停预加载，改在点按时才取
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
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
