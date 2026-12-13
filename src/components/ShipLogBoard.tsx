import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PixelBranchIcon } from './HiBitSprites';
import {
  CATEGORIES,
  buildShipLogGraph,
  type BlogPostSummary,
  type ShipLogNode,
} from '../utils/blog';

interface ShipLogBoardProps {
  posts: BlogPostSummary[];
}

const CATEGORY_COLORS: Record<string, string> = {
  '星际拓荒': '#B44A1F',
  '空间设计': '#7C5FA6',
  '前端工程': '#287068',
  '随笔手记': '#75634F',
};

export default function ShipLogBoard({ posts }: ShipLogBoardProps) {
  const { nodes, edges } = useMemo(() => buildShipLogGraph(posts), [posts]);
  const [selectedSlug, setSelectedSlug] = useState<string>(nodes[0]?.slug ?? '');
  const [catFilter, setCatFilter] = useState<string>('全部');

  const selectedNode: ShipLogNode | undefined =
    nodes.find((n) => n.slug === selectedSlug) ?? nodes[0];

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
      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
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

        <p className="text-xs text-[#75634F] dark:text-[#8E939E] tabular-nums">
          {nodes.length} 篇文章 · {edges.length} 条脉络连线
        </p>
      </div>

      {/* Main Split: Rumor Map Canvas + Inspector Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Interactive Rumor Board */}
        <div className="lg:col-span-8 hibit-card bg-[#F4F2ED] dark:bg-[#14171D] overflow-x-auto">
          <div className="relative min-w-[480px] min-h-[420px] h-full p-4">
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
                return (
                  <line
                    key={`${edge.from}-${edge.to}`}
                    x1={fromNode.x}
                    y1={fromNode.y}
                    x2={toNode.x}
                    y2={toNode.y}
                    stroke={highlighted ? '#B44A1F' : 'currentColor'}
                    strokeOpacity={highlighted ? 0.85 : 0.16}
                    strokeWidth={highlighted ? 0.55 : 0.3}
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
              const matchesCategory =
                catFilter === '全部' || node.category === catFilter;
              const accentColor = CATEGORY_COLORS[node.category] ?? '#B44A1F';

              return (
                <button
                  key={node.slug}
                  type="button"
                  onClick={() => setSelectedSlug(node.slug)}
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
                  } ${matchesCategory ? 'opacity-100' : 'opacity-35'}`}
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
        </div>

        {/* Node Inspector Panel */}
        <aside
          aria-label="节点详情面板"
          className="lg:col-span-4 hibit-card bg-[#FBF6EA]/60 dark:bg-[#14171D] p-6 flex flex-col justify-between gap-6"
        >
          {selectedNode ? (
            <>
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                  <PixelBranchIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{selectedNode.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{selectedNode.pubDate}</span>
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
            <p className="text-sm text-[#75634F] dark:text-[#8E939E]">
              暂无可展示的文章节点。
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
