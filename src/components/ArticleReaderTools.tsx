import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { PixelBookmarkIcon, PixelCampfireIcon, PixelLinkIcon } from './HiBitSprites';
import { getTurnstileToken } from '../utils/turnstile';

interface ArticleReaderToolsProps {
  slug: string;
}

export default function ArticleReaderTools({ slug }: ArticleReaderToolsProps) {
  const [progress, setProgress] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState<number | null>(null);
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeError, setLikeError] = useState('');
  const [copied, setCopied] = useState(false);
  // 点赞动画状态：点击时 pop，成功时 success（火焰跳一下、数字顶一下），失败时 error（轻晃一下）
  const [likeAnim, setLikeAnim] = useState<'idle' | 'pop' | 'success' | 'error'>('idle');
  const likeAnimTimer = useRef<number | null>(null);

  // 动画播完后回到 idle，才能下次点击时重新触发
  const playLikeAnim = (kind: 'pop' | 'success' | 'error', durationMs: number) => {
    if (likeAnimTimer.current !== null) window.clearTimeout(likeAnimTimer.current);
    setLikeAnim(kind);
    likeAnimTimer.current = window.setTimeout(() => {
      setLikeAnim('idle');
      likeAnimTimer.current = null;
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (likeAnimTimer.current !== null) window.clearTimeout(likeAnimTimer.current);
    };
  }, []);

  useEffect(() => {
    try {
      const bookmarks = JSON.parse(localStorage.getItem('hearth-bookmarks') || '[]') as string[];
      const likes = JSON.parse(localStorage.getItem('hearth-likes') || '[]') as string[];
      setBookmarked(bookmarks.includes(slug));
      setLiked(likes.includes(slug));
    } catch {
      // ignore storage errors
    }

    // 读当前赞数（只读，不写数据库）
    let cancelled = false;
    fetch(`/api/likes?post=${encodeURIComponent(slug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && typeof data?.count === 'number') setLikeCount(data.count);
      })
      .catch(() => {
        // 赞数读不到不影响阅读，只是不显示数字
      });

    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(100);
        return;
      }
      setProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
    };
  }, [slug]);

  const toggleBookmark = () => {
    try {
      const list = JSON.parse(localStorage.getItem('hearth-bookmarks') || '[]') as string[];
      const next = bookmarked ? list.filter((s) => s !== slug) : [...list, slug];
      localStorage.setItem('hearth-bookmarks', JSON.stringify(next));
      setBookmarked(!bookmarked);
    } catch {
      setBookmarked(!bookmarked);
    }
  };

  // 点赞：先拿 Turnstile 隐形验证 token，再调后端 /api/like
  // 后端按 IP 24 小时去重，所以点赞是单向的：点过就不能再点，也没有取消点赞接口
  // 已经点过的访客再点，只提示一下，不重复发请求
  const toggleLike = async () => {
    if (likeBusy) return;
    if (liked) {
      setLikeError('24 小时内已经点过赞了');
      playLikeAnim('error', 350);
      window.setTimeout(() => setLikeError(''), 3000);
      return;
    }
    setLikeBusy(true);
    setLikeError('');
    playLikeAnim('pop', 400);
    try {
      // 隐形验证：正常访客不弹框，拿不到 token 就当这次点赞失败
      const turnstileToken = await getTurnstileToken('like');
      const res = await fetch('/api/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: slug, turnstile_token: turnstileToken }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || '点赞失败，请重试');
      }
      if (typeof data.count === 'number') setLikeCount(data.count);
      setLiked(true);
      // 成功：火焰跳一下、数字顶一下，按钮变亮表示已点上
      playLikeAnim('success', 500);
      try {
        const list = JSON.parse(localStorage.getItem('hearth-likes') || '[]') as string[];
        if (!list.includes(slug)) {
          localStorage.setItem('hearth-likes', JSON.stringify([...list, slug]));
        }
      } catch {
        // 本地记录写失败不影响已成功的点赞
      }
    } catch (err) {
      setLikeError(err instanceof Error ? err.message : '点赞失败，请重试');
      // 失败：按钮轻晃一下，不让人误以为点上了
      playLikeAnim('error', 350);
      window.setTimeout(() => setLikeError(''), 3000);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      {/* Top hairline reading progress indicator */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-0.5 z-50 pointer-events-none bg-transparent"
      >
        <div
          className="h-full bg-[#B44A1F] dark:bg-[#E37E4E] transition-transform duration-100 origin-left"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      {/* Reader Action Bar */}
      <div className="flex flex-wrap items-center gap-3 pt-6 border-t border-[#2A2018]/8 dark:border-white/8">
        <button
          type="button"
          onClick={toggleLike}
          aria-pressed={liked}
          disabled={likeBusy}
          className={`hibit-btn inline-flex items-center gap-2 px-4 py-2 min-h-[2.75rem] text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60 ${
            likeAnim === 'pop' ? 'like-anim-pop' : likeAnim === 'success' ? 'like-anim-success' : likeAnim === 'error' ? 'like-anim-error' : ''
          } ${
            liked
              ? 'border-[#B44A1F] bg-[#B44A1F]/10 text-[#B44A1F] dark:border-[#E37E4E] dark:text-[#E37E4E]'
              : 'bg-[#FBF6EA] dark:bg-[#161920] text-[#2A2018] dark:text-[#E8E6E1] hover:border-[#B44A1F] dark:hover:border-[#E37E4E]'
          }`}
        >
          <PixelCampfireIcon className={`like-flame w-4 h-4 shrink-0 ${liked ? '' : 'opacity-75'}`} />
          <span>
            {likeBusy ? '验证中…' : liked ? '已喜欢' : '喜欢这篇'}
            {likeCount !== null ? (
              <>
                {' · '}
                <span className="like-count">{likeCount}</span>
              </>
            ) : (
              ''
            )}
          </span>
        </button>
        {likeError ? (
          <span role="status" className="text-xs text-[#B44A1F] dark:text-[#E37E4E]">
            {likeError}
          </span>
        ) : null}

        <button
          type="button"
          onClick={toggleBookmark}
          aria-pressed={bookmarked}
          className={`hibit-btn inline-flex items-center gap-2 px-4 py-2 min-h-[2.75rem] text-xs sm:text-sm font-medium cursor-pointer ${
            bookmarked
              ? 'border-[#287068] bg-[#287068]/10 text-[#287068] dark:border-[#65C4BB] dark:text-[#65C4BB]'
              : 'bg-[#FBF6EA] dark:bg-[#161920] text-[#2A2018] dark:text-[#E8E6E1] hover:border-[#287068] dark:hover:border-[#65C4BB]'
          }`}
        >
          <PixelBookmarkIcon className="w-4 h-4 shrink-0" />
          <span>{bookmarked ? '已收藏' : '收藏'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="hibit-btn inline-flex items-center gap-2 px-4 py-2 min-h-[2.75rem] bg-[#FBF6EA] dark:bg-[#161920] text-[#2A2018] dark:text-[#E8E6E1] text-xs sm:text-sm font-medium hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-[#287068] dark:text-[#65C4BB]" /> : <PixelLinkIcon className="w-4 h-4 shrink-0" />}
          <span>{copied ? '已复制链接' : '复制链接'}</span>
        </button>
      </div>
    </>
  );
}
