import React, { useEffect, useMemo, useState } from 'react';
import { Search, ArrowUpRight, X } from 'lucide-react';
import {
  CATEGORIES,
  filterPosts,
  type BlogPostSummary,
} from '../utils/blog';
import MarkdownPreview from './MarkdownPreview';

export interface LocalDraftPost extends BlogPostSummary {
  content: string;
  isLocal?: boolean;
}

interface BlogExplorerProps {
  initialPosts: BlogPostSummary[];
}

export default function BlogExplorer({ initialPosts }: BlogExplorerProps) {
  const [category, setCategory] = useState<string>('全部');
  const [query, setQuery] = useState<string>('');
  const [localPosts, setLocalPosts] = useState<LocalDraftPost[]>([]);
  const [activeLocalPost, setActiveLocalPost] = useState<LocalDraftPost | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const catParam = params.get('category');
      if (catParam) setCategory(catParam);
    } catch {
      // ignore invalid URL params
    }

    try {
      const raw = localStorage.getItem('hearth-local-posts');
      if (raw) {
        const parsed = JSON.parse(raw) as LocalDraftPost[];
        if (Array.isArray(parsed)) {
          setLocalPosts(parsed.map((p) => ({ ...p, isLocal: true })));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const combinedPosts = useMemo(() => {
    return [...localPosts, ...initialPosts].sort((a, b) =>
      b.pubDate.localeCompare(a.pubDate)
    );
  }, [localPosts, initialPosts]);

  const filtered = useMemo(
    () =>
      filterPosts(combinedPosts, {
        category,
        query,
      }),
    [combinedPosts, category, query]
  );

  const hasActiveFilters = category !== '全部' || query.trim().length > 0;

  const resetFilters = () => {
    setCategory('全部');
    setQuery('');
  };

  return (
    <div className="space-y-10">
      {/* Minimalist Filter & Search Toolbar */}
      <section
        aria-label="文章筛选"
        className="pb-6 border-b border-[#2A2018]/8 dark:border-white/8 space-y-5"
      >
        <div className="max-w-md">
          <label
            htmlFor="blog-search-input"
            className="block text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9] mb-1.5"
          >
            搜索文章标题、摘要或关键词
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#75634F] dark:text-[#8E939E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="blog-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入关键词，例如：Astro、设计、星际拓荒..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-[2px] border border-[#2A2018]/18 dark:border-white/18 bg-[#FBF6EA] dark:bg-[#14171D] text-[#2A2018] dark:text-[#E8E6E1] placeholder:text-[#8E939E] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E]"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="文章分类筛选">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  aria-pressed={active}
                  className={`min-h-[2.75rem] px-3.5 py-1 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[#2A2018] text-[#F7F1E3] border-[#2A2018] dark:bg-[#F2F0EB] dark:text-[#101216] dark:border-[#F2F0EB]'
                      : 'border-[#2A2018]/16 dark:border-white/16 text-[#5C4E3E] dark:text-[#989EA9] hover:border-[#B44A1F] hover:text-[#2A2018] dark:hover:border-[#E37E4E] dark:hover:text-[#F2F0EB]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-[#75634F] dark:text-[#8E939E]">
            <span className="tabular-nums" data-testid="post-count">
              共 {filtered.length} 篇文章
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#B44A1F] dark:text-[#E37E4E] hover:underline font-medium cursor-pointer"
              >
                重置筛选
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filtered Posts List */}
      {filtered.length === 0 ? (
        <div className="hibit-card px-6 py-14 text-center space-y-3 bg-[#FBF6EA]/60 dark:bg-[#14171D]">
          <p className="font-display text-xl text-[#2A2018] dark:text-[#F2F0EB]">
            暂时没有找到匹配的文章
          </p>
          <p className="text-sm text-[#5C4E3E] dark:text-[#989EA9]">
            试着换一个关键词，或者查看全部分类。
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="hibit-btn mt-2 px-4 py-2 text-xs font-medium bg-[#2A2018] text-[#F7F1E3] dark:bg-[#F2F0EB] dark:text-[#101216] cursor-pointer"
          >
            显示全部文章
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#2A2018]/8 dark:divide-white/8 border-b border-[#2A2018]/8 dark:border-white/8">
          {filtered.map((post) => {
            const isLocal = 'isLocal' in post && Boolean((post as LocalDraftPost).isLocal);
            return (
              <article
                key={post.slug}
                className="py-7 flex flex-col md:flex-row md:items-center justify-between gap-6 group"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                    <span className="font-medium text-[#B44A1F] dark:text-[#E37E4E]">
                      {post.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={post.pubDate} className="tabular-nums font-mono">
                      {post.pubDate}
                    </time>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{post.readingMinutes} 分钟阅读</span>
                    {isLocal && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#287068] dark:text-[#65C4BB]">本地草稿</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-display text-xl sm:text-2xl font-medium text-[#2A2018] dark:text-[#F2F0EB] group-hover:text-[#B44A1F] dark:group-hover:text-[#E37E4E] transition-colors">
                    {isLocal ? (
                      <button
                        type="button"
                        onClick={() => setActiveLocalPost(post as LocalDraftPost)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        {post.title}
                      </button>
                    ) : (
                      <a href={`/blog/${post.slug}/`} data-astro-prefetch>
                        {post.title}
                      </a>
                    )}
                  </h2>

                  <p className="text-sm text-[#5C4E3E] dark:text-[#989EA9] leading-relaxed max-w-2xl">
                    {post.description}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  {post.coverImageWebp && post.coverImageJpg ? (
                    <div className="w-28 h-20 hibit-card overflow-hidden bg-[#16181E] hidden sm:block">
                      <picture>
                        <source srcSet={post.coverImageWebp} type="image/webp" />
                        <img
                          src={post.coverImageJpg}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </picture>
                    </div>
                  ) : (
                    post.coverImage && (
                      <div className="w-28 h-20 hibit-card overflow-hidden bg-[#16181E] hidden sm:block">
                        <img
                          src={post.coverImage}
                          alt={post.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )
                  )}

                  {isLocal ? (
                    <button
                      type="button"
                      onClick={() => setActiveLocalPost(post as LocalDraftPost)}
                      className="hibit-btn inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[2.75rem] bg-[#FBF6EA] dark:bg-[#161920] text-xs font-medium text-[#2A2018] dark:text-[#E8E6E1] hover:border-[#B44A1F] dark:hover:border-[#E37E4E] whitespace-nowrap cursor-pointer"
                    >
                      <span>预览草稿</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <a
                      href={`/blog/${post.slug}/`} data-astro-prefetch
                      aria-label={`阅读 ${post.title}`}
                      className="inline-flex items-center min-h-[2.75rem] gap-1.5 text-xs font-medium text-[#75634F] dark:text-[#8E939E] group-hover:text-[#B44A1F] dark:group-hover:text-[#E37E4E] transition-colors whitespace-nowrap"
                    >
                      <span>阅读</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Reader for Local Saved Drafts */}
      {activeLocalPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="local-post-dialog-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="hibit-frame w-full max-w-3xl max-h-[85vh] overflow-y-auto bg-[#F5EFE2] dark:bg-[#14171D] p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#2A2018]/10 dark:border-white/10 pb-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                  <span className="text-[#287068] dark:text-[#65C4BB] font-medium">本地草稿预览</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLocalPost.category}</span>
                </div>
                <h3
                  id="local-post-dialog-title"
                  className="font-display text-2xl font-medium text-[#2A2018] dark:text-[#F2F0EB]"
                >
                  {activeLocalPost.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveLocalPost(null)}
                aria-label="关闭本地草稿预览"
                className="w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-md border border-[#2A2018]/12 dark:border-white/12 hover:bg-black/5 dark:hover:bg-[#FBF6EA]/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <MarkdownPreview markdown={activeLocalPost.content} />
          </div>
        </div>
      )}
    </div>
  );
}
