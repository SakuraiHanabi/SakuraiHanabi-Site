import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PixelRocketIcon } from './HiBitSprites';

// 火箭回到顶部：固定在页面右下角，往下滚超过一屏才淡入出现，点一下平滑滚回顶部。
// 放在已持久化的页脚里，局部导航切页时不重挂，滚动监听不断；
// 篝火音乐按钮在页脚里是行内按钮、不悬浮，右下角悬浮位是空的，不会重叠。
export default function RocketBackToTop() {
  const [visible, setVisible] = useState(false);
  const [launching, setLaunching] = useState(false);
  const launchTimer = useRef<number | null>(null);

  const checkVisible = useCallback(() => {
    setVisible(window.scrollY > window.innerHeight);
  }, []);

  useEffect(() => {
    checkVisible();
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        checkVisible();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // 局部导航切页后滚动回到顶部，顺手再判一次显隐，避免按钮卡住
    document.addEventListener('astro:page-load', checkVisible);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('astro:page-load', checkVisible);
      if (launchTimer.current !== null) window.clearTimeout(launchTimer.current);
    };
  }, [checkVisible]);

  const handleClick = () => {
    if (launchTimer.current !== null) window.clearTimeout(launchTimer.current);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 减弱动效时只做普通回顶，不做窜升动画
    if (!reduced) {
      setLaunching(true);
      launchTimer.current = window.setTimeout(() => setLaunching(false), 650);
    }
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="回到顶部"
      title="回到顶部"
      tabIndex={visible ? 0 : -1}
      className={`rocket-top-btn${visible ? ' rocket-top-show' : ''}${launching ? ' rocket-launching' : ''}`}
    >
      <span className="rocket-spark rocket-spark-left" aria-hidden="true" />
      <span className="rocket-spark rocket-spark-right" aria-hidden="true" />
      <PixelRocketIcon className="rocket-icon w-5 h-5 shrink-0" />
    </button>
  );
}
