import React, { useCallback, useEffect, useState } from 'react';
import { PixelMessageIcon } from './HiBitSprites';
import { getTurnstileToken } from '../utils/turnstile';

export interface CommentItem {
  id: number | string;
  nickname: string;
  content: string;
  created_at: string;
  pendingLocal?: boolean;
}

interface CommentBoardProps {
  postId: string;
  heading?: string;
  subtitle?: string;
  placeholder?: string;
  emptyText?: string;
  headingLevel?: 'h2' | 'h3';
}

const NICKNAME_KEY = 'hearth-comment-nickname';

function pendingStorageKey(postId: string): string {
  return `hearth-pending-comments:${postId}`;
}

function formatCommentTime(raw: string): string {
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return raw;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())} ${pad(
    parsed.getHours()
  )}:${pad(parsed.getMinutes())}`;
}

export default function CommentBoard({
  postId,
  heading = '读者留言',
  subtitle = '无需登录，留下一句话；经站长审核后公开显示在下方。',
  placeholder = '写下你的想法，支持 Ctrl / Cmd + Enter 发送…',
  emptyText = '篝火旁还很安静，来写下第一条留言吧。',
  headingLevel = 'h2',
}: CommentBoardProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [pendingItems, setPendingItems] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [backendUnavailable, setBackendUnavailable] = useState(false);

  const [nickname, setNickname] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  // Turnstile 不可用（脚本加载失败 / 超时，已重试过）：不堵死提交，留言照样进审核
  const [turnstileUnavailable, setTurnstileUnavailable] = useState(false);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/comments?post=${encodeURIComponent(postId)}`);
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setBackendUnavailable(true);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        if (res.status === 503) {
          setBackendUnavailable(true);
        }
        return;
      }
      setBackendUnavailable(false);
      const list = Array.isArray(data.comments) ? (data.comments as CommentItem[]) : [];
      setComments(list);

      // 若本次会话提交过的待审核留言已经出现在公开列表里，就移除本地待审核提示
      try {
        const rawPending = sessionStorage.getItem(pendingStorageKey(postId));
        if (rawPending) {
          const saved = JSON.parse(rawPending) as CommentItem[];
          const approvedIds = new Set(list.map((c) => String(c.id)));
          const remaining = saved.filter((item) => !approvedIds.has(String(item.id)));
          setPendingItems(remaining);
          sessionStorage.setItem(pendingStorageKey(postId), JSON.stringify(remaining));
        }
      } catch {
        // ignore storage errors
      }
    } catch {
      setBackendUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    try {
      const savedNickname = localStorage.getItem(NICKNAME_KEY);
      if (savedNickname) setNickname(savedNickname);
      const rawPending = sessionStorage.getItem(pendingStorageKey(postId));
      if (rawPending) {
        const parsed = JSON.parse(rawPending);
        if (Array.isArray(parsed)) setPendingItems(parsed as CommentItem[]);
      }
    } catch {
      // ignore storage errors
    }

    void loadComments();
  }, [postId, loadComments]);

  const submitComment = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;

    const cleanName = nickname.trim();
    const cleanContent = content.trim();

    if (cleanName.length < 1 || cleanName.length > 20) {
      setErrorMessage('请填写 1-20 个字的昵称');
      return;
    }
    if (cleanContent.length < 1 || cleanContent.length > 500) {
      setErrorMessage('留言内容需要 1-500 个字');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      localStorage.setItem(NICKNAME_KEY, cleanName);
    } catch {
      // ignore storage errors
    }

    try {
      // Turnstile 拿不到 token（加载失败 / 超时，已自动重试 2 次）时返回 null：
      // 不堵死提交，照常发留言，后端进 pending 待站长审核
      const turnstileToken = await getTurnstileToken('comment');
      if (turnstileToken === null) setTurnstileUnavailable(true);

      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          post_id: postId,
          nickname: cleanName,
          content: cleanContent,
          // 没有 token 就不传这个字段，后端按“验证不可用”放行进审核
          turnstile_token: turnstileToken ?? undefined,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('留言服务暂不可用，请稍后重试');
      }

      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || '留言发送失败，请稍后重试');
      }

      const newPending: CommentItem = {
        id: data.id ?? `local-${Date.now()}`,
        nickname: cleanName,
        content: cleanContent,
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
        pendingLocal: true,
      };

      setPendingItems((prev) => {
        const next = [newPending, ...prev].slice(0, 10);
        try {
          sessionStorage.setItem(pendingStorageKey(postId), JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });

      setContent('');
      setStatusMessage(data.message || '留言已提交，等待站长审核后公开显示');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '留言发送失败，请稍后重试');
      // 提交失败 / 被拒后也清空内容框，只保留昵称（昵称存在 localStorage 里，下次自动填好）
      // 注意：网络断了这种没确认结果的失败也会清掉草稿，访客要重打一遍
      setContent('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void submitComment();
    }
  };

  const HeadingTag = headingLevel;
  const visibleItems = [...pendingItems, ...comments];

  return (
    <section
      aria-label={heading}
      className="pt-8 border-t border-[#2A2018]/8 dark:border-white/8 space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <PixelMessageIcon className="w-4 h-4 text-[#B44A1F] dark:text-[#E37E4E] shrink-0" />
            <HeadingTag className="font-display text-xl sm:text-2xl font-medium text-[#2A2018] dark:text-[#F2F0EB]">
              {heading}
            </HeadingTag>
          </div>
          <p className="text-xs sm:text-sm text-[#5C4E3E] dark:text-[#989EA9] leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#75634F] dark:text-[#8E939E] font-mono tabular-nums">
          <span>{loading ? '读取中…' : `${comments.length} 条已公开`}</span>
          {!backendUnavailable && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => void loadComments()}
                disabled={loading}
                className="hover:text-[#B44A1F] dark:hover:text-[#E37E4E] transition-colors cursor-pointer disabled:opacity-50"
              >
                刷新
              </button>
            </>
          )}
        </div>
      </div>

      {/* Message Composer */}
      <form
        onSubmit={submitComment}
        className="hibit-card bg-[#FBF6EA]/60 dark:bg-[#14171D] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#5C4E3E] dark:text-[#989EA9]">
              <span>你的昵称</span>
              <span className="font-mono tabular-nums text-[11px] text-[#75634F] dark:text-[#8E939E]">
                {nickname.trim().length}/20
              </span>
            </div>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={20}
              placeholder="怎么称呼你？"
              autoComplete="nickname"
              className="w-full px-3 py-2 text-sm bg-[#FAF9F6] dark:bg-[#101216] text-[#2A2018] dark:text-[#F2F0EB] border border-[#2A2018]/18 dark:border-white/15 rounded-[2px] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E] placeholder:text-[#75634F]/55 dark:placeholder:text-[#8E939E]/60"
            />
          </label>

          <p className="text-xs text-[#75634F] dark:text-[#8E939E] sm:text-right leading-relaxed">
            同一访客每 60 秒限发一条 · 无需注册登录
          </p>
        </div>

        <label className="block space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#5C4E3E] dark:text-[#989EA9]">
            <span>留言内容</span>
            <span className="font-mono tabular-nums text-[11px] text-[#75634F] dark:text-[#8E939E]">
              {content.trim().length}/500
            </span>
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            maxLength={500}
            rows={3}
            placeholder={placeholder}
            className="hearth-textarea w-full min-h-[5.5rem] max-h-[16rem] overflow-y-auto px-3 py-2.5 text-sm leading-relaxed bg-[#FAF9F6] dark:bg-[#101216] text-[#2A2018] dark:text-[#F2F0EB] border border-[#2A2018]/18 dark:border-white/15 rounded-[2px] focus:outline-none focus:border-[#B44A1F] dark:focus:border-[#E37E4E] placeholder:text-[#75634F]/55 dark:placeholder:text-[#8E939E]/60 resize-y"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="hibit-btn inline-flex items-center gap-2 px-4 py-2 min-h-[2.75rem] bg-[#B44A1F] text-[#FAF9F6] dark:bg-[#E37E4E] dark:text-[#101216] text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <PixelMessageIcon className="w-4 h-4 shrink-0" />
            <span>{submitting ? '验证提交中…' : '发送留言'}</span>
          </button>

          <div className="flex-1 min-w-[12rem] text-xs leading-relaxed sm:text-right">
            {errorMessage ? (
              <span role="alert" className="text-[#B44A1F] dark:text-[#E37E4E]">
                {errorMessage}
              </span>
            ) : statusMessage ? (
              <span role="status" className="text-[#287068] dark:text-[#65C4BB]">
                {statusMessage}
              </span>
            ) : turnstileUnavailable ? (
              <span className="text-[#75634F] dark:text-[#8E939E]">
                人机验证未加载，留言仍会进入审核
              </span>
            ) : null}
          </div>
        </div>
      </form>

      {/* Dialogue / Message Thread */}
      {loading && visibleItems.length === 0 ? (
        <p className="text-xs text-[#75634F] dark:text-[#8E939E] py-4">
          正在同步观测站留言记录…
        </p>
      ) : visibleItems.length === 0 ? (
        <p className="text-sm text-[#75634F] dark:text-[#8E939E] py-4">
          {emptyText}
        </p>
      ) : (
        <ol className="divide-y divide-[#2A2018]/8 dark:divide-white/8">
          {visibleItems.map((item) => (
            <li
              key={`${item.pendingLocal ? 'pending' : 'approved'}-${item.id}`}
              className="py-5 first:pt-2 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#75634F] dark:text-[#8E939E]">
                <span className="font-medium text-[#2A2018] dark:text-[#F2F0EB]">
                  {item.nickname}
                </span>
                <span aria-hidden="true">·</span>
                <time dateTime={item.created_at} className="font-mono tabular-nums">
                  {formatCommentTime(item.created_at)}
                </time>
                {item.pendingLocal && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#B44A1F] dark:text-[#E37E4E]">
                      待站长审核（仅当前会话可见）
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm text-[#33291E] dark:text-[#DDD8CE] leading-relaxed whitespace-pre-wrap break-words">
                {item.content}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
