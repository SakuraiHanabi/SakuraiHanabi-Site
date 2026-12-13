import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PixelRocketIcon } from './HiBitSprites';

// 火箭回到顶部：固定在页面右下角，往下滚超过一屏才淡入出现，点一下平滑滚回顶部。
// 放在已持久化的页脚里，局部导航切页时不重挂，滚动监听不断；
// 篝火音乐按钮在页脚里是行内按钮、不悬浮，右下角悬浮位是空的，不会重叠。
// 手机端页脚露出来时，火箭不压页脚：按页脚露出的高度把它往上顶，停在页脚顶边上方 16px；
// 电脑端不顶，保持原来的位置。
export default function RocketBackToTop() {
  const [visible, setVisible] = useState(false);
  const [launching, setLaunching] = useState(false);
  // 页脚把火箭顶上去的高度（像素）：页脚没露出来时为 0
  const [footerLift, setFooterLift] = useState(0);
  const launchTimer = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const footerLiftRef = useRef(0);

  const checkVisible = useCallback(() => {
    setVisible(window.scrollY > window.innerHeight);
  }, []);

  // 按页脚露出的高度算火箭要往上顶多少：页脚顶边到视口底边的距离 + 16px 间隙，
  // 页脚露多少火箭就往上顶多少，跟着走不跳变；页脚没露出来就回到底部 20px。
  const updateFooterLift = useCallback(() => {
    const footer = buttonRef.current?.closest('footer');
    if (!footer) return;
    // 只在手机端顶上去，电脑端保持原来的位置不动
    if (!window.matchMedia('(max-width: 639px)').matches) {
      if (footerLiftRef.current !== 0) {
        footerLiftRef.current = 0;
        setFooterLift(0);
      }
      return;
    }
    const rect = footer.getBoundingClientRect();
    const overlap = window.innerHeight - rect.top;
    const lift = overlap > 0 ? overlap + 16 : 0;
    if (lift !== footerLiftRef.current) {
      footerLiftRef.current = lift;
      setFooterLift(lift);
    }
  }, []);

  useEffect(() => {
    checkVisible();
    updateFooterLift();
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        checkVisible();
        updateFooterLift();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateFooterLift);
    // 页脚进出视口时顺手再算一次，避免只靠滚动时漏算
    const footer = buttonRef.current?.closest('footer');
    const observer =
      footer && 'IntersectionObserver' in window
        ? new IntersectionObserver(updateFooterLift)
        : null;
    if (footer && observer) observer.observe(footer);
    // 局部导航切页后滚动回到顶部，顺手再判一次显隐，避免按钮卡住
    document.addEventListener('astro:page-load', checkVisible);
    document.addEventListener('astro:page-load', updateFooterLift);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateFooterLift);
      if (observer) observer.disconnect();
      document.removeEventListener('astro:page-load', checkVisible);
      document.removeEventListener('astro:page-load', updateFooterLift);
      if (launchTimer.current !== null) window.clearTimeout(launchTimer.current);
    };
  }, [checkVisible, updateFooterLift]);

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
      ref={buttonRef}
      onClick={handleClick}
      aria-label="回到顶部"
      title="回到顶部"
      tabIndex={visible ? 0 : -1}
      style={footerLift > 0 ? { bottom: `calc(1.25rem + ${footerLift}px)` } : undefined}
      className={`rocket-top-btn${visible ? ' rocket-top-show' : ''}${launching ? ' rocket-launching' : ''}`}
    >
      <span className="rocket-spark rocket-spark-left" aria-hidden="true" />
      <span className="rocket-spark rocket-spark-right" aria-hidden="true" />
      <PixelRocketIcon className="rocket-icon w-5 h-5 shrink-0" />
    </button>
  );
}
