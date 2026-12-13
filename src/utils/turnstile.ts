// Turnstile 隐形验证：只在点赞 / 留言这类需要校验的操作前拿 token
// 模式是隐形（Invisible）：正常访客不弹任何框，只有可疑访问才由 Turnstile 自己处理
// 站点密钥（Site Key）是公开的，可以写进前端代码；密钥（Secret）只放在 Cloudflare 环境变量里，绝不进仓库

export const TURNSTILE_SITE_KEY = '0x4AAAAAAGtjP4M-TBQU5g6y';

const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// Turnstile 脚本暴露在 window.turnstile 上，这里只做类型声明
declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: { sitekey: string; size: 'invisible'; callback?: (token: string) => void }
      ) => string;
      execute: (widgetId: string, options?: { action?: string }) => void;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;
let widgetId: string | null = null;
// 小组件容器：启用局部导航后 body 会在切页时整体替换，容器会被销毁；
// 下次拿 token 前要检查容器还在不在文档里，不在就重新渲染一个。
let widgetContainer: HTMLElement | null = null;
// 等待 Turnstile 回调返回 token 的 resolve 队列
let pendingResolve: ((token: string) => void) | null = null;
let pendingReject: ((err: Error) => void) | null = null;

// 加载 Turnstile 脚本（全站只加载一次）
function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('没有浏览器环境'));
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Turnstile 脚本加载失败'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

// 在页面里渲染一个隐形小组件（只渲染一次，藏在 body 末尾，不显示）
// 切页后旧容器已不在文档里时，先把旧小组件注销再重新渲染。
async function ensureWidget(): Promise<string> {
  if (widgetId && window.turnstile && widgetContainer?.isConnected) return widgetId;
  if (widgetId && window.turnstile) {
    try {
      window.turnstile.remove(widgetId);
    } catch {
      // 旧小组件已随页面销毁，注销失败不用管，直接重新渲染
    }
    widgetId = null;
    widgetContainer = null;
  }
  await loadTurnstileScript();
  const turnstile = window.turnstile;
  if (!turnstile) throw new Error('Turnstile 未加载');
  const container = document.createElement('div');
  container.setAttribute('aria-hidden', 'true');
  container.style.display = 'none';
  document.body.appendChild(container);
  widgetContainer = container;
  widgetId = turnstile.render(container, {
    sitekey: TURNSTILE_SITE_KEY,
    size: 'invisible',
    callback: (token: string) => {
      // 拿到 token 后立刻 reset，小组件才能下一次再用
      if (widgetId) turnstile.reset(widgetId);
      pendingResolve?.(token);
      pendingResolve = null;
      pendingReject = null;
    },
  });
  return widgetId;
}

// 拿一次 Turnstile token：先校验，成功才返回 token；失败 / 超时抛错，调用方按失败处理
export async function getTurnstileToken(action: string): Promise<string> {
  const turnstile = window.turnstile;
  const id = await ensureWidget();
  if (!turnstile) throw new Error('Turnstile 未加载');
  return new Promise<string>((resolve, reject) => {
    pendingResolve = resolve;
    pendingReject = reject;
    // 15 秒拿不到 token 就当失败，不让按钮一直卡住
    const timer = window.setTimeout(() => {
      pendingResolve = null;
      pendingReject = null;
      reject(new Error('人机验证超时，请重试'));
    }, 15000);
    // 超时后若回调晚到，把定时器清掉，避免 resolve 已结算的 Promise 被重复处理
    const originalResolve = pendingResolve;
    pendingResolve = (token: string) => {
      window.clearTimeout(timer);
      originalResolve(token);
    };
    turnstile.execute(id, { action });
  });
}
