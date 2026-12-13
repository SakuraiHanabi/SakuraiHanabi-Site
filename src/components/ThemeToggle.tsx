import React, { useEffect, useState } from 'react';
import { PixelMoonIcon, PixelSunIcon } from './HiBitSprites';

export default function ThemeToggle() {
  // 默认夜间：与 BaseLayout 首屏一致，没保存过偏好时就是 dark。
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    // 主题切换渐变：先装好颜色过渡，再用一次重排提交，再切换配色，
    // 让浏览器在两者之间做 1500ms 动画；1560ms 后移除过渡类，
    // 避免它影响之后的悬停/翻转时间。减弱动效偏好时不做动画。
    const root = document.documentElement;
    const reduceMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
      root.classList.add('theme-anim');
      void root.offsetWidth;
      window.setTimeout(() => {
        root.classList.remove('theme-anim');
      }, 1560);
    }
    setTheme(next);
    if (next === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('hearth-theme', next);
    } catch {
      // 忽略存储失败
    }
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到夜间模式'}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border border-[#2A2018]/15 dark:border-white/15 text-[#5C4E3E] dark:text-[#A3A8B3] hover:text-[#2A2018] dark:hover:text-[#F2F0EB] transition-colors text-xs whitespace-nowrap shrink-0 cursor-pointer"
    >
      {theme === 'dark' ? (
        <PixelSunIcon className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <PixelMoonIcon className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{theme === 'dark' ? '浅色模式' : '夜间模式'}</span>
    </button>
  );
}
