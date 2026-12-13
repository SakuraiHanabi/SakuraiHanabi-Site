import React, { useEffect, useState } from 'react';
import { Download, FileText, Pencil, Save, Send, Trash2, Sparkles } from 'lucide-react';
import {
  buildFrontmatterMarkdown,
  estimateReadingMinutes,
  slugifyTitle,
  validateDraftInput,
  type BlogCategory,
} from '../utils/blog';
import type { LocalDraftPost } from './BlogExplorer';
import MarkdownPreview from './MarkdownPreview';

// 已发布文章（写作台页面构建时从仓库文章列表传入，供“改已发布文章”选）
export interface PublishedPostItem {
  slug: string;
  title: string;
  category: string;
  pubDate: string;
}

const STORAGE_KEY = 'hearth-local-posts';

const TEMPLATE_CONTENT = `## 写在前面

在沙盒服务器的安静夜晚，记录下关于今天折腾与思考的片段。

## 几点笔记

- **零数据库架构**：用纯静态 Markdown 文件维护内容，清晰而持久。
- **保持好奇**：哪怕推倒重来，每一次探索的经验都会留下来。

> “宇宙很大，慢慢去探索吧。”`;

export default function MarkdownWorkbench({ publishedPosts = [] }: { publishedPosts?: PublishedPostItem[] }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BlogCategory>('随笔手记');
  const [content, setContent] = useState('');

  const [errors, setErrors] = useState<{ title?: string; description?: string; content?: string }>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<LocalDraftPost[]>([]);

  // 在线发布状态：idle（未发布）/ confirm（等用户确认）/ publishing（提交中）
  // / success（已提交）/ error（失败，显示后端返回的原因）
  const [publishState, setPublishState] = useState<'idle' | 'confirm' | 'publishing' | 'success' | 'error'>('idle');
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);

  // 改已发布文章状态：editingSlug 为空是写新文章，非空是在改这篇已发布文章
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [editState, setEditState] = useState<'idle' | 'loading' | 'saving' | 'success' | 'error'>('idle');
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccessUrl, setEditSuccessUrl] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalDraftPost[];
        if (Array.isArray(parsed)) setSavedDrafts(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistDrafts = (next: LocalDraftPost[]) => {
    setSavedDrafts(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSaveLocal = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateDraftInput({ title, description, content });
    setErrors(validation.errors);
    if (!validation.valid) {
      setStatusMessage(null);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const slug = `${slugifyTitle(title)}-${Date.now().toString().slice(-4)}`;
    const newDraft: LocalDraftPost = {
      slug,
      title: title.trim(),
      description: description.trim(),
      pubDate: today,
      category,
      readingMinutes: estimateReadingMinutes(content),
      connections: [],
      content: content.trim(),
      isLocal: true,
    };

    persistDrafts([newDraft, ...savedDrafts]);
    setStatusMessage('已保存到本地浏览器，并同步显示在“文章”列表顶部。');
  };

  const handleExportMarkdown = () => {
    const validation = validateDraftInput({ title, description, content });
    setErrors(validation.errors);
    if (!validation.valid) {
      setStatusMessage(null);
      return;
    }

    const mdContent = buildFrontmatterMarkdown({
      title,
      description,
      category,
      content,
    });

    const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyTitle(title)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('已导出标准 Astro .md 文件，放入 src/content/blog/ 即可构建上线。');
  };

  const handleDeleteDraft = (slug: string) => {
    persistDrafts(savedDrafts.filter((d) => d.slug !== slug));
    setStatusMessage('已删除该本地草稿。');
  };

  const handleLoadDraft = (draft: LocalDraftPost) => {
    setTitle(draft.title);
    setDescription(draft.description);
    setCategory(draft.category);
    setContent(draft.content);
    setErrors({});
    setEditingSlug(null);
    setEditState('idle');
    setStatusMessage(`已载入草稿「${draft.title}」到编辑器。`);
  };

  // 从已发布文章里选一篇，载入原文到编辑器
  const handleLoadPublished = async () => {
    if (!selectedSlug) return;
    setEditState('loading');
    setEditError(null);
    setEditSuccessUrl(null);
    try {
      const res = await fetch(`/api/edit?slug=${encodeURIComponent(selectedSlug)}`);
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setEditError(data.error || '载入文章失败，请稍后重试');
        setEditState('error');
        return;
      }
      setTitle(data.title || '');
      setDescription(data.description || '');
      setCategory((data.category || '随笔手记') as BlogCategory);
      setContent(data.content || '');
      setErrors({});
      setEditingSlug(data.slug);
      setEditState('idle');
      setStatusMessage(`已载入已发布文章「${data.title}」到编辑器，改完点“保存修改”。`);
    } catch {
      setEditError('连接服务器失败，请检查网络后重试');
      setEditState('error');
    }
  };

  // 取消修改：回到写新文章，清空编辑器
  const handleCancelEdit = () => {
    setEditingSlug(null);
    setTitle('');
    setDescription('');
    setCategory('随笔手记');
    setContent('');
    setErrors({});
    setEditState('idle');
    setEditError(null);
    setEditSuccessUrl(null);
    setStatusMessage(null);
  };

  // 保存修改：把改好的内容发给 /api/edit，后端更新仓库里的 .md 文件
  const handleSaveEdit = async () => {
    if (!editingSlug) return;
    const validation = validateDraftInput({ title, description, content });
    setErrors(validation.errors);
    if (!validation.valid) {
      setStatusMessage(null);
      return;
    }
    setEditState('saving');
    setEditError(null);
    try {
      const res = await fetch('/api/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          slug: editingSlug,
          title: title.trim(),
          description: description.trim(),
          category,
          content: content.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setEditError(data.error || '保存失败，请稍后重试');
        setEditState('error');
        return;
      }
      setEditSuccessUrl(data.url);
      setEditState('success');
      setStatusMessage(null);
    } catch {
      setEditError('连接服务器失败，请检查网络后重试');
      setEditState('error');
    }
  };

  // 点“发布到网站”：先校验，过了才弹出确认框，不直接发
  const handlePublishClick = () => {
    const validation = validateDraftInput({ title, description, content });
    setErrors(validation.errors);
    if (!validation.valid) {
      setStatusMessage(null);
      return;
    }
    setPublishError(null);
    setPublishedUrl(null);
    setPublishState('confirm');
  };

  // 确认发布：把标题、简介、分类、正文发给 /api/publish，后端提交到仓库
  const handleConfirmPublish = async () => {
    setPublishState('publishing');
    setPublishError(null);
    try {
      const res = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          content: content.trim(),
          slug: slugifyTitle(title),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setPublishError(data.error || '发布失败，请稍后重试');
        setPublishState('error');
        return;
      }
      setPublishedUrl(data.url);
      setPublishState('success');
      setStatusMessage(null);
    } catch {
      setPublishError('连接服务器失败，请检查网络后重试');
      setPublishState('error');
    }
  };

  const handleFillTemplate = () => {
    if (!title.trim()) setTitle('周末的静态博客搭建笔记');
    if (!description.trim()) setDescription('记录一次沙盒服务器上的静态博客部署与排版整理。');
    setContent(TEMPLATE_CONTENT);
    setErrors({});
    setStatusMessage('已填入文章模板。');
  };

  return (
    <div className="space-y-10">
      {/* 改已发布文章：从已发布列表里选一篇，载入原文到编辑器 */}
      {publishedPosts.length > 0 && (
        <div className="hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-medium text-[#2A2018] dark:text-[#F2F0EB]">
              改已发布文章
            </h2>
            {editingSlug && (
              <span className="text-xs font-medium text-[#B44A1F] dark:text-[#E37E4E]">
                正在修改：{title.trim() || editingSlug}（文章链接不变）
              </span>
            )}
          </div>
          <p className="text-xs text-[#75634F] dark:text-[#8E939E] leading-relaxed">
            选一篇已发布的文章载入编辑器，改完点“保存修改”，不用再导出上传。文章页上没有编辑入口，只有写作台能改。
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              disabled={editState === 'loading'}
              aria-label="选择要修改的已发布文章"
              className="flex-1 min-w-[12rem] px-3 py-2.5 min-h-[2.75rem] text-sm rounded-md border border-[#2A2018]/12 dark:border-white/12 bg-[#FBF6EA] dark:bg-[#14171D] text-[#2A2018] dark:text-[#E8E6E1]"
            >
              <option value="">选一篇文章…</option>
              {publishedPosts.map((post) => (
                <option key={post.slug} value={post.slug}>
                  {post.title}（{post.pubDate}）
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleLoadPublished}
              disabled={!selectedSlug || editState === 'loading'}
              className="hibit-btn inline-flex items-center gap-2 px-5 py-2.5 min-h-[2.75rem] bg-[#FBF6EA] dark:bg-[#161920] text-[#2A2018] dark:text-[#E8E6E1] text-sm font-medium hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <Pencil className="w-4 h-4" />
              <span>{editState === 'loading' ? '载入中…' : '载入编辑'}</span>
            </button>
            {editingSlug && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center px-5 py-2.5 min-h-[2.75rem] text-sm font-medium rounded-[2px] border border-[#2A2018]/16 dark:border-white/16 hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer"
              >
                取消修改，写新文章
              </button>
            )}
          </div>
          {editState === 'error' && editError && (
            <p role="alert" className="text-sm font-medium text-[#B44A1F] dark:text-[#E37E4E]">
              {editError}
            </p>
          )}
          {editState === 'success' && editSuccessUrl && (
            <div role="status" className="space-y-2">
              <p className="text-sm font-medium text-[#287068] dark:text-[#65C4BB]">
                已提交，正在构建部署，约半分钟后上线。
              </p>
              <p className="text-sm">
                <a href={editSuccessUrl} className="text-[#B44A1F] dark:text-[#E37E4E] hover:underline">
                  查看文章：{editSuccessUrl}
                </a>
              </p>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSaveLocal} noValidate className="space-y-6">
        {/* Metadata Grid */}
        <div className="hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2A2018]/8 dark:border-white/8">
            <h2 className="font-display text-lg font-medium text-[#2A2018] dark:text-[#F2F0EB]">
              文章元信息 (Frontmatter)
            </h2>
            <button
              type="button"
              onClick={handleFillTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[2.75rem] rounded-[2px] border border-[#2A2018]/16 dark:border-white/16 text-xs font-medium hover:border-[#B44A1F] dark:hover:border-[#E37E4E] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B44A1F] dark:text-[#E37E4E]" />
              <span>载入文章模板</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5">
              <label htmlFor="draft-title" className="block text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9] mb-1.5">
                文章标题 *
              </label>
              <input
                id="draft-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：用 Astro 搭建零数据库博客"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#2A2018]/12 dark:border-white/12 bg-[#FBF6EA] dark:bg-[#14171D] text-[#2A2018] dark:text-[#E8E6E1] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E]"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-[#B44A1F] dark:text-[#E37E4E]">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="md:col-span-5">
              <label htmlFor="draft-description" className="block text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9] mb-1.5">
                简要摘要 *
              </label>
              <input
                id="draft-description"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="一两句话概括这篇文章的核心内容"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#2A2018]/12 dark:border-white/12 bg-[#FBF6EA] dark:bg-[#14171D] text-[#2A2018] dark:text-[#E8E6E1] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E]"
              />
              {errors.description && (
                <p role="alert" className="mt-1 text-xs text-[#B44A1F] dark:text-[#E37E4E]">
                  {errors.description}
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label htmlFor="draft-category" className="block text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9] mb-1.5">
                文章分类
              </label>
              <select
                id="draft-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as BlogCategory)}
                className="w-full px-3 py-2.5 text-sm rounded-md border border-[#2A2018]/12 dark:border-white/12 bg-[#FBF6EA] dark:bg-[#14171D] text-[#2A2018] dark:text-[#E8E6E1]"
              >
                <option value="随笔手记">随笔手记</option>
                <option value="前端工程">前端工程</option>
                <option value="空间设计">空间设计</option>
                <option value="星际拓荒">星际拓荒</option>
              </select>
            </div>
          </div>
        </div>

        {/* Split Editor & Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <div className="flex flex-col hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-5">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="draft-content" className="text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9]">
                Markdown 正文 *
              </label>
              <span className="text-xs font-mono tabular-nums text-[#75634F] dark:text-[#8E939E]">
                约 {estimateReadingMinutes(content)} 分钟阅读
              </span>
            </div>
            <textarea
              id="draft-content"
              rows={15}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="使用标准 Markdown 语法书写正文..."
              className="flex-1 w-full p-4 font-mono text-sm leading-relaxed rounded-[2px] border border-[#2A2018]/16 dark:border-white/16 bg-[#FBF6EA] dark:bg-[#101216] text-[#2A2018] dark:text-[#E8E6E1] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E] resize-y"
            />
            {errors.content && (
              <p role="alert" className="mt-2 text-xs text-[#B44A1F] dark:text-[#E37E4E]">
                {errors.content}
              </p>
            )}
          </div>

          <div className="flex flex-col hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-6 overflow-y-auto max-h-[520px]">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5C4E3E] dark:text-[#989EA9] pb-3 mb-4 border-b border-[#2A2018]/8 dark:border-white/8">
              <FileText className="w-3.5 h-3.5 text-[#B44A1F] dark:text-[#E37E4E]" />
              <span>实时排版预览</span>
            </div>
            <MarkdownPreview markdown={content} />
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="hibit-btn inline-flex items-center gap-2 px-5 py-2.5 min-h-[2.75rem] bg-[#2A2018] text-[#F7F1E3] dark:bg-[#F2F0EB] dark:text-[#101216] text-sm font-medium hover:bg-[#B44A1F] hover:border-[#B44A1F] dark:hover:bg-[#E37E4E] dark:hover:border-[#E37E4E] dark:hover:text-white cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>保存到本地列表</span>
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="hibit-btn inline-flex items-center gap-2 px-5 py-2.5 min-h-[2.75rem] bg-[#FBF6EA] dark:bg-[#161920] text-[#2A2018] dark:text-[#E8E6E1] text-sm font-medium hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>导出 Astro .md 文件</span>
            </button>

            {editingSlug ? (
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={editState === 'saving'}
                className="hibit-btn inline-flex items-center gap-2 px-5 py-2.5 min-h-[2.75rem] bg-[#B44A1F] text-[#FBF6EA] dark:bg-[#E37E4E] dark:text-[#101216] text-sm font-medium hover:bg-[#93391A] dark:hover:bg-[#C96A3E] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                <Send className="w-4 h-4" />
                <span>{editState === 'saving' ? '保存中…' : '保存修改'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePublishClick}
                disabled={publishState === 'publishing'}
                className="hibit-btn inline-flex items-center gap-2 px-5 py-2.5 min-h-[2.75rem] bg-[#B44A1F] text-[#FBF6EA] dark:bg-[#E37E4E] dark:text-[#101216] text-sm font-medium hover:bg-[#93391A] dark:hover:bg-[#C96A3E] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                <Send className="w-4 h-4" />
                <span>{publishState === 'publishing' ? '发布中…' : '发布到网站'}</span>
              </button>
            )}
          </div>

          {statusMessage && (
            <p role="status" className="text-xs sm:text-sm font-medium text-[#287068] dark:text-[#65C4BB]">
              {statusMessage}
            </p>
          )}
        </div>

        {/* 发布确认框：点“发布到网站”后出现，确认一次才真正提交 */}
        {publishState === 'confirm' && (
          <div className="hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-5 space-y-3" role="alertdialog" aria-label="确认发布">
            <p className="text-sm font-medium text-[#2A2018] dark:text-[#F2F0EB]">
              确认发布这篇文章吗？发布后会提交到仓库并自动部署上线。
            </p>
            <p className="text-xs text-[#75634F] dark:text-[#8E939E]">
              标题：{title.trim()}　·　分类：{category}　·　文件名：{slugifyTitle(title)}.md
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleConfirmPublish}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[2.75rem] bg-[#B44A1F] text-[#FBF6EA] dark:bg-[#E37E4E] dark:text-[#101216] text-sm font-medium rounded-[2px] hover:bg-[#93391A] dark:hover:bg-[#C96A3E] cursor-pointer"
              >
                确认发布
              </button>
              <button
                type="button"
                onClick={() => setPublishState('idle')}
                className="inline-flex items-center px-5 py-2.5 min-h-[2.75rem] text-sm font-medium rounded-[2px] border border-[#2A2018]/16 dark:border-white/16 hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {/* 发布成功：给文章链接，部署约半分钟后能打开 */}
        {publishState === 'success' && publishedUrl && (
          <div className="hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-5 space-y-2" role="status">
            <p className="text-sm font-medium text-[#287068] dark:text-[#65C4BB]">
              已提交，正在构建部署，约半分钟后上线。
            </p>
            <p className="text-sm">
              <a href={publishedUrl} className="text-[#B44A1F] dark:text-[#E37E4E] hover:underline">
                查看文章：{publishedUrl}
              </a>
            </p>
          </div>
        )}

        {/* 发布失败：显示后端返回的原因，不吞错 */}
        {publishState === 'error' && publishError && (
          <div className="hibit-card bg-[#FBF6EA]/50 dark:bg-[#14171D] p-5 space-y-3" role="alert">
            <p className="text-sm font-medium text-[#B44A1F] dark:text-[#E37E4E]">
              发布失败：{publishError}
            </p>
            <button
              type="button"
              onClick={() => setPublishState('idle')}
              className="inline-flex items-center px-5 py-2.5 min-h-[2.75rem] text-sm font-medium rounded-[2px] border border-[#2A2018]/16 dark:border-white/16 hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer"
            >
              知道了
            </button>
          </div>
        )}
      </form>

      {/* Saved Local Drafts */}
      <section aria-label="本地已保存草稿" className="pt-8 border-t border-[#2A2018]/8 dark:border-white/8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-medium text-[#2A2018] dark:text-[#F2F0EB]">
            本地草稿箱
          </h2>
          <span className="text-xs text-[#75634F] dark:text-[#8E939E] tabular-nums">
            {savedDrafts.length} 篇本地草稿
          </span>
        </div>

        {savedDrafts.length === 0 ? (
          <p className="text-sm text-[#75634F] dark:text-[#8E939E]">
            暂无本地草稿。点击“保存到本地列表”后，文章会安全保存在当前浏览器中，并可直接进入“文章”页面预览。
          </p>
        ) : (
          <div className="divide-y divide-[#2A2018]/8 dark:divide-white/8 border-t border-b border-[#2A2018]/8 dark:border-white/8">
            {savedDrafts.map((draft) => (
              <div key={draft.slug} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                    <span>{draft.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{draft.pubDate}</span>
                  </div>
                  <div className="font-medium text-[#2A2018] dark:text-[#F2F0EB]">
                    {draft.title}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLoadDraft(draft)}
                    className="min-h-[2.75rem] px-3 py-1.5 rounded-md border border-[#2A2018]/15 dark:border-white/15 text-xs font-medium hover:border-[#B44A1F] dark:hover:border-[#E37E4E] cursor-pointer"
                  >
                    载入编辑
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDraft(draft.slug)}
                    aria-label={`删除草稿 ${draft.title}`}
                    className="inline-flex items-center gap-1 min-h-[2.75rem] px-3 py-1.5 rounded-md border border-[#2A2018]/15 dark:border-white/15 text-xs font-medium text-[#B44A1F] dark:text-[#E37E4E] hover:bg-[#B44A1F]/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>删除</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
