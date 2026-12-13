import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { PixelBookmarkIcon, PixelCampfireIcon, PixelLinkIcon } from './HiBitSprites';

interface ArticleReaderToolsProps {
  slug: string;
}

export default function ArticleReaderTools({ slug }: ArticleReaderToolsProps) {
  const [progress, setProgress] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const [liked, setLiked] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const bookmarks = JSON.parse(localStorage.getItem('hearth-bookmarks') || '[]') as string[];
      const likes = JSON.parse(localStorage.getItem('hearth-likes') || '[]') as string[];
      setBookmarked(bookmarks.includes(slug));
      setLiked(likes.includes(slug));
    } catch {
      // ignore storage errors
    }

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
    return () => window.removeEventListener('scroll', onScroll);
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

  const toggleLike = () => {
    try {
      const list = JSON.parse(localStorage.getItem('hearth-likes') || '[]') as string[];
      const next = liked ? list.filter((s) => s !== slug) : [...list, slug];
      localStorage.setItem('hearth-likes', JSON.stringify(next));
      setLiked(!liked);
    } catch {
      setLiked(!liked);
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
          className={`hibit-btn inline-flex items-center gap-2 px-4 py-2 min-h-[2.75rem] text-xs sm:text-sm font-medium cursor-pointer ${
            liked
              ? 'border-[#B44A1F] bg-[#B44A1F]/10 text-[#B44A1F] dark:border-[#E37E4E] dark:text-[#E37E4E]'
              : 'bg-[#FBF6EA] dark:bg-[#161920] text-[#2A2018] dark:text-[#E8E6E1] hover:border-[#B44A1F] dark:hover:border-[#E37E4E]'
          }`}
        >
          <PixelCampfireIcon className={`w-4 h-4 shrink-0 ${liked ? '' : 'opacity-75'}`} />
          <span>{liked ? '已喜欢' : '喜欢这篇'}</span>
        </button>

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
