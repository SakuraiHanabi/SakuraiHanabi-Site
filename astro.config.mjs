import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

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
  // 网站地图：构建时自动生成 sitemap.xml，发新文章后自动更新，不用手动维护；
  // 写作台（/write/）是站长工具页，不放进地图给搜索引擎收录。
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.endsWith('/write/'),
    }),
  ],
  vite: {
    // 注意：不要再加把 src/assets 原样复制进 dist 的插件，
    // 图片走 astro:assets 优化管线，构建时自动转 WebP 并输出到 _astro/。
    plugins: [tailwindcss()],
    // 预打包 React 相关依赖，避免图谱画布等组件首次加载时重复解析
    optimizeDeps: {
      include: [
        '@astrojs/react/client.js',
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        'marked',
      ],
      holdUntilCrawlEnd: true,
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      allowedHosts: true,
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  },
});
