import React, { useEffect, useMemo, useState } from 'react';
import { navigate } from 'astro:transitions/client';
import { ArrowUpRight, LayoutGrid, Search, Share2, X } from 'lucide-react';
import { PixelBranchIcon } from './HiBitSprites';
import GraphCanvas from './GraphCanvas';
import {
  CATEGORIES,
  buildShipLogGraph,
  type BlogPostSummary,
  type ShipLogNode,
} from '../utils/blog';

interface ShipLogBoardProps {
  posts: BlogPostSummary[];
}

type ViewMode = 'rumor' | 'graph';

const MODE_STORAGE_KEY = 'hearth-shiplog-mode';

// 双击传闻卡片直接打开文章：优先用 ClientRouter 平滑切页，失败时退回整页跳转
function openArticle(slug: string) {
  const url = `/blog/${slug}/`;
  try {
    navigate(url).catch(() => {
      window.location.href = url;
    });
  } catch {
    window.location.href = url;
  }
}

const CATEGORY_COLORS: Record<string, string> = {
  '星际拓荒': '#B44A1F',
  '空间设计': '#7C5FA6',
  '前端工程': '#287068',
  '随笔手记': '#75634F',
};

export default function ShipLogBoard({ posts }: ShipLogBoardProps) {
  const { nodes, edges } = useMemo(() => buildShipLogGraph(posts), [posts]);
  // 默认不选中任何节点：未点击时图谱只展示行星轨道，不画关联连线
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [catFilter, setCatFilter] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('graph');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === 'graph' || saved === 'rumor') {
        setViewMode(saved);
      }
    } catch {
      // ignore storage access errors
    }
  }, []);

  const switchViewMode = (nextMode: ViewMode) => {
    setViewMode(nextMode);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage access errors
    }
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const hasActiveFilter = catFilter !== '全部' || trimmedQuery.length > 0;

  const matchedSlugs = useMemo(() => {
    const set = new Set<string>();
    for (const node of nodes) {
      const matchesCat = catFilter === '全部' || node.category === catFilter;
      if (!matchesCat) continue;
      if (trimmedQuery.length === 0) {
        set.add(node.slug);
        continue;
      }
      const haystack = [
        node.title,
        node.description,
        node.category,
        node.planet ?? '',
        node.frequency ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (haystack.includes(trimmedQuery)) {
        set.add(node.slug);
      }
    }
    return set;
  }, [nodes, catFilter, trimmedQuery]);

  // Sync selection against active filter without auto-selecting in graph mode
  useEffect(() => {
    if (!hasActiveFilter) return;
    if (matchedSlugs.size === 0) {
      if (selectedSlug) setSelectedSlug('');
      return;
    }
    if (selectedSlug && !matchedSlugs.has(selectedSlug)) {
      if (viewMode === 'rumor') {
        const firstMatch = nodes.find((n) => matchedSlugs.has(n.slug));
        if (firstMatch) setSelectedSlug(firstMatch.slug);
      } else {
        setSelectedSlug('');
      }
    }
  }, [hasActiveFilter, matchedSlugs, selectedSlug, nodes, viewMode]);

  const resetFilters = () => {
    setCatFilter('全部');
    setSearchQuery('');
  };

  const selectedNode: ShipLogNode | undefined = selectedSlug
    ? nodes.find((n) => n.slug === selectedSlug)
    : undefined;

  const connectedSlugs = useMemo(() => {
    if (!selectedNode) return new Set<string>();
    const set = new Set<string>(selectedNode.connections);
    for (const edge of edges) {
      if (edge.from === selectedNode.slug) set.add(edge.to);
      if (edge.to === selectedNode.slug) set.add(edge.from);
    }
    return set;
  }, [selectedNode, edges]);

  return (
    <div className="space-y-6">
      {/* Unified Search, Category Filter & View Mode Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search Input (shared by Rumor Board & Graph View) */}
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#75634F] dark:text-[#8E939E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="shiplog-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索节点标题、摘要或星球..."
              aria-label="搜索脉络节点"
              className="w-full min-h-[2.75rem] pl-9 pr-9 py-2 text-xs sm:text-sm rounded-[2px] border border-[#2A2018]/18 dark:border-white/18 bg-[#FBF6EA] dark:bg-[#14171D] text-[#2A2018] dark:text-[#E8E6E1] placeholder:text-[#8E939E] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E] [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清空搜索关键词"
                className="inline-flex items-center justify-center w-8 h-8 absolute right-1.5 top-1/2 -translate-y-1/2 rounded-[2px] text-[#75634F] dark:text-[#8E939E] hover:text-[#2A2018] dark:hover:text-[#F2F0EB] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#75634F] dark:text-[#8E939E] tabular-nums whitespace-nowrap">
              <span>
                {hasActiveFilter
                  ? `命中 ${matchedSlugs.size} / ${nodes.length} 篇`
                  : `${nodes.length} 篇文章 · ${edges.length} 条脉络连线`}
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[#B44A1F] dark:text-[#E37E4E] hover:underline font-medium cursor-pointer"
                >
                  重置
                </button>
              )}
            </div>

            <div
              className="inline-flex items-center p-0.5 rounded-[2px] border border-[#2A2018]/16 dark:border-white/16 bg-[#F4F2ED]/80 dark:bg-[#14171D]"
              role="group"
              aria-label="视图模式切换"
            >
              <button
                type="button"
                onClick={() => switchViewMode('rumor')}
                aria-pressed={viewMode === 'rumor'}
                className={`inline-flex items-center gap-1.5 min-h-[2.5rem] px-3 py-1 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'rumor'
                    ? 'bg-[#2A2018] text-[#F7F1E3] dark:bg-[#F2F0EB] dark:text-[#101216]'
                    : 'text-[#5C4E3E] dark:text-[#989EA9] hover:text-[#2A2018] dark:hover:text-[#F2F0EB]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>传闻卡片</span>
              </button>
              <button
                type="button"
                onClick={() => switchViewMode('graph')}
                aria-pressed={viewMode === 'graph'}
                className={`inline-flex items-center gap-1.5 min-h-[2.5rem] px-3 py-1 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'graph'
                    ? 'bg-[#B44A1F] text-[#FBF6EA] dark:bg-[#E37E4E] dark:text-[#101216]'
                    : 'text-[#5C4E3E] dark:text-[#989EA9] hover:text-[#2A2018] dark:hover:text-[#F2F0EB]'
                }`}
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>关系图谱</span>
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="脉络分类过滤">
          {CATEGORIES.map((cat) => {
            const active = catFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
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
      </div>

      {/* Main Split: Fixed-height Stage (identical across both modes) + Inspector Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Canvas Stage — identical height in both modes */}
        <div
          data-stage-frame
          className={`relative lg:col-span-8 hibit-card h-[440px] sm:h-[480px] ${
            viewMode === 'graph'
              ? 'bg-[#14171D] overflow-hidden'
              : 'bg-[#F4F2ED] dark:bg-[#14171D] overflow-x-auto overflow-y-hidden'
          }`}
        >
          {hasActiveFilter && matchedSlugs.size === 0 && (
            <div
              className={`absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-3 px-3.5 py-2 rounded-[2px] border text-xs ${
                viewMode === 'graph'
                  ? 'border-white/14 bg-[#1B1F28]/95 text-[#989EA9]'
                  : 'border-[#2A2018]/14 dark:border-white/14 bg-[#FBF6EA]/95 dark:bg-[#1B1F28]/95 text-[#5C4E3E] dark:text-[#989EA9]'
              }`}
            >
              <span className="truncate">
                未找到匹配{trimmedQuery ? `“${searchQuery.trim()}”` : '当前分类'}的节点
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className={`hover:underline font-medium shrink-0 cursor-pointer ${
                  viewMode === 'graph'
                    ? 'text-[#E37E4E]'
                    : 'text-[#B44A1F] dark:text-[#E37E4E]'
                }`}
              >
                重置筛选
              </button>
            </div>
          )}

          {viewMode === 'graph' ? (
            <GraphCanvas
              nodes={nodes}
              edges={edges}
              selectedSlug={selectedNode?.slug ?? ''}
              onSelectSlug={setSelectedSlug}
              matchedSlugs={matchedSlugs}
              hasActiveFilter={hasActiveFilter}
              categoryColors={CATEGORY_COLORS}
            />
          ) : (
            <div className="relative min-w-[480px] h-full p-4">
              {/* Clean Hairline Connection Lines */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {edges.map((edge) => {
                  const fromNode = nodes.find((n) => n.slug === edge.from);
                  const toNode = nodes.find((n) => n.slug === edge.to);
                  if (!fromNode || !toNode) return null;
                  const highlighted =
                    selectedNode &&
                    (edge.from === selectedNode.slug || edge.to === selectedNode.slug);
                  const edgeMatchesFilter =
                    !hasActiveFilter ||
                    (matchedSlugs.has(edge.from) && matchedSlugs.has(edge.to));
                  return (
                    <line
                      key={`${edge.from}-${edge.to}`}
                      x1={fromNode.x}
                      y1={fromNode.y}
                      x2={toNode.x}
                      y2={toNode.y}
                      stroke={highlighted && edgeMatchesFilter ? '#B44A1F' : 'currentColor'}
                      strokeOpacity={
                        !edgeMatchesFilter
                          ? 0.06
                          : highlighted
                          ? 0.85
                          : 0.16
                      }
                      strokeWidth={highlighted && edgeMatchesFilter ? 0.55 : 0.3}
                      strokeDasharray={highlighted ? undefined : '1.2 1.2'}
                      className="text-[#2A2018] dark:text-white"
                    />
                  );
                })}
              </svg>

              {/* Interactive Node Cards */}
              {nodes.map((node) => {
                const isSelected = selectedNode?.slug === node.slug;
                const isConnected = connectedSlugs.has(node.slug);
                const matchesFilter = !hasActiveFilter || matchedSlugs.has(node.slug);
                const accentColor = CATEGORY_COLORS[node.category] ?? '#B44A1F';

                return (
                  <button
                    key={node.slug}
                    type="button"
                    onClick={() => setSelectedSlug(node.slug)}
                    onDoubleClick={() => openArticle(node.slug)}
                    title="双击打开文章"
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                    }}
                    aria-label={`查看节点 ${node.title}`}
                    aria-pressed={isSelected}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 max-w-[175px] sm:max-w-[200px] text-left rounded-[2px] border px-3 py-2.5 transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? 'z-20 bg-[#FBF6EA] dark:bg-[#1B1F28] border-[#B44A1F] dark:border-[#E37E4E] shadow-[3px_3px_0_rgba(194,82,36,0.28)]'
                        : isConnected
                        ? 'z-10 bg-[#FBF6EA]/95 dark:bg-[#171B23] border-[#B44A1F]/45 dark:border-[#E37E4E]/45 shadow-[2px_2px_0_rgba(23,23,23,0.08)]'
                        : 'z-10 bg-[#FBF6EA]/90 dark:bg-[#14171D] border-[#2A2018]/16 dark:border-white/16 hover:border-[#B44A1F]/60 shadow-[2px_2px_0_rgba(23,23,23,0.06)]'
                    } ${matchesFilter ? 'opacity-100' : 'opacity-25'}`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-[#75634F] dark:text-[#8E939E] mb-1">
                      <span
                        className="inline-block w-1.5 h-1.5 shrink-0"
                        style={{ backgroundColor: accentColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{node.category}</span>
                    </div>
                    <div className="text-xs sm:text-sm font-medium text-[#2A2018] dark:text-[#F2F0EB] line-clamp-2 leading-snug">
                      {node.title}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Node Inspector Panel */}
        <aside
          aria-label="节点详情面板"
          className="lg:col-span-4 hibit-card bg-[#FBF6EA]/60 dark:bg-[#14171D] p-6 flex flex-col justify-between gap-6 lg:h-[480px] lg:overflow-y-auto"
        >
          {selectedNode ? (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                  <div className="flex items-center gap-2 min-w-0">
                    <PixelBranchIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedNode.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{selectedNode.pubDate}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSlug('')}
                    aria-label="取消选中节点"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] text-[11px] text-[#75634F] dark:text-[#8E939E] hover:text-[#B44A1F] dark:hover:text-[#E37E4E] hover:bg-[#2A2018]/5 dark:hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>取消选中</span>
                  </button>
                </div>

                <h2 className="font-display text-2xl font-medium text-[#2A2018] dark:text-[#F2F0EB]">
                  {selectedNode.title}
                </h2>

                <p className="text-sm text-[#5C4E3E] dark:text-[#989EA9] leading-relaxed">
                  {selectedNode.description}
                </p>

                {connectedSlugs.size > 0 && (
                  <div className="pt-3 border-t border-[#2A2018]/8 dark:border-white/8 space-y-2">
                    <div className="text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9]">
                      关联阅读
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {Array.from(connectedSlugs).map((slug) => {
                        const target = nodes.find((n) => n.slug === slug);
                        if (!target) return null;
                        return (
                          <button
                            key={slug}
                            type="button"
                            onClick={() => setSelectedSlug(slug)}
                            className="text-left text-xs px-3 py-2 rounded-md border border-[#2A2018]/10 dark:border-white/10 hover:border-[#B44A1F] dark:hover:border-[#E37E4E] text-[#2A2018] dark:text-[#E8E6E1] transition-colors cursor-pointer"
                          >
                            {target.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <a
                href={`/blog/${selectedNode.slug}/`} data-astro-prefetch
                className="hibit-btn inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 min-h-[2.75rem] bg-[#2A2018] text-[#F7F1E3] dark:bg-[#F2F0EB] dark:text-[#101216] text-sm font-medium hover:bg-[#B44A1F] hover:border-[#B44A1F] dark:hover:bg-[#E37E4E] dark:hover:border-[#E37E4E] dark:hover:text-white"
              >
                <span>阅读全文</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                  <PixelBranchIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>飞船日志 · 未选中节点</span>
                </div>
                <h2 className="font-display text-2xl font-medium text-[#2A2018] dark:text-[#F2F0EB]">
                  点击星球查看脉络
                </h2>
                <p className="text-sm text-[#5C4E3E] dark:text-[#989EA9] leading-relaxed">
                  {viewMode === 'graph'
                    ? '未选中星球时仅展示行星轨道；点击任意星球后，将显示它与其他文章星球的关联连线、摘要及关联阅读。'
                    : '点击左侧任意传闻卡片，即可在此查看摘要、关联篇目并跳转阅读全文。'}
                </p>
              </div>

              <div className="pt-3 border-t border-[#2A2018]/8 dark:border-white/8 space-y-2">
                <div className="text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9]">
                  快速定位文章
                </div>
                <div className="flex flex-col gap-1.5">
                  {nodes
                    .filter((n) => !hasActiveFilter || matchedSlugs.has(n.slug))
                    .slice(0, 4)
                    .map((node) => (
                      <button
                        key={node.slug}
                        type="button"
                        onClick={() => setSelectedSlug(node.slug)}
                        className="text-left text-xs px-3 py-2 rounded-md border border-[#2A2018]/10 dark:border-white/10 hover:border-[#B44A1F] dark:hover:border-[#E37E4E] text-[#2A2018] dark:text-[#E8E6E1] transition-colors truncate cursor-pointer"
                      >
                        {node.title}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
