export type BlogCategory = '星际拓荒' | '前端工程' | '随笔手记' | '空间设计';

export type OuterWildsPlanet =
  | 'Timber Hearth'
  | 'Brittle Hollow'
  | "Giant's Deep"
  | 'Hourglass Twins'
  | 'Quantum Moon'
  | 'Dark Bramble';

export type SignalFrequency =
  | 'Outer Wilds Ventures'
  | 'Quantum Fluctuations'
  | 'Nomai Architecture'
  | 'Hearthian Craft';

export interface BlogPostSummary {
  slug: string;
  title: string;
  description: string;
  pubDate: string; // ISO date string
  category: BlogCategory;
  planet?: OuterWildsPlanet;
  frequency?: SignalFrequency;
  coverImage?: string;
  coverImageWebp?: string; // 构建时自动转出的 WebP 地址（/_astro/xxx.webp）
  coverImageJpg?: string; // 构建时自动转出的 JPG 回落地址（/_astro/xxx.jpg）
  featured?: boolean;
  connections: string[];
  coordinates?: string;
  readingMinutes: number;
}

export interface PlanetInfo {
  id: OuterWildsPlanet;
  zhName: string;
  subtitle: string;
  orbitRadius: number; // percentage of orrery radius (0..100)
  orbitSpeedSec: number;
  initialAngleDeg: number;
  sizePx: number;
  color: string;
  ring?: boolean;
  frequency: SignalFrequency;
  brief: string;
}

export const PLANET_CATALOG: PlanetInfo[] = [
  {
    id: 'Hourglass Twins',
    zhName: '沙漏双星',
    subtitle: 'Ember Twin & Ash Twin',
    orbitRadius: 24,
    orbitSpeedSec: 26,
    initialAngleDeg: 22,
    sizePx: 14,
    color: '#D98A4E',
    frequency: 'Nomai Architecture',
    brief: '流沙在双子星之间往复倾泻，时间在这里以可见的颗粒悄然流逝。',
  },
  {
    id: 'Timber Hearth',
    zhName: '木炉星',
    subtitle: 'Homeworld & Observatory',
    orbitRadius: 38,
    orbitSpeedSec: 36,
    initialAngleDeg: 145,
    sizePx: 16,
    color: '#5B9A7D',
    frequency: 'Outer Wilds Ventures',
    brief: '松林、瀑布与永恒燃烧的篝火。所有远航都从这里抬头仰望星空开始。',
  },
  {
    id: 'Brittle Hollow',
    zhName: '碎空星',
    subtitle: 'Hanging City & Black Hole',
    orbitRadius: 52,
    orbitSpeedSec: 48,
    initialAngleDeg: 230,
    sizePx: 17,
    color: '#8D6BB8',
    frequency: 'Nomai Architecture',
    brief: '脆弱的地壳之下悬浮着古老的悬空城，每一次坠落都通往白洞站的另一端。',
  },
  {
    id: "Giant's Deep",
    zhName: '深巨星',
    subtitle: 'Ocean Cyclones & Probe Cannon',
    orbitRadius: 68,
    orbitSpeedSec: 62,
    initialAngleDeg: 325,
    sizePx: 22,
    color: '#46A49B',
    ring: true,
    frequency: 'Hearthian Craft',
    brief: '无尽深绿海浪与巨型气旋翻涌，轨道探测炮永远在云层之上静静旋转。',
  },
  {
    id: 'Dark Bramble',
    zhName: '黑棘星',
    subtitle: 'Folded Space & Lost Signals',
    orbitRadius: 83,
    orbitSpeedSec: 78,
    initialAngleDeg: 78,
    sizePx: 16,
    color: '#6E8196',
    frequency: 'Outer Wilds Ventures',
    brief: '迷雾与折叠空间交织的星骸，唯有信号镜与足够慢的推力才能穿过静谧。',
  },
  {
    id: 'Quantum Moon',
    zhName: '量子卫星',
    subtitle: 'Sixth Location',
    orbitRadius: 94,
    orbitSpeedSec: 44,
    initialAngleDeg: 190,
    sizePx: 11,
    color: '#C9C4DC',
    frequency: 'Quantum Fluctuations',
    brief: '当你移开视线，它便会跃迁至下一颗行星的轨道；唯有凝视能将它锚定。',
  },
];

export const CATEGORIES: ('全部' | BlogCategory)[] = [
  '全部',
  '星际拓荒',
  '前端工程',
  '空间设计',
  '随笔手记',
];

export const FREQUENCIES: ('全部频段' | SignalFrequency)[] = [
  '全部频段',
  'Outer Wilds Ventures',
  'Nomai Architecture',
  'Hearthian Craft',
  'Quantum Fluctuations',
];

export function estimateReadingMinutes(markdown: string): number {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_\-\[\]()!]/g, ' ');

  const cjkMatches = stripped.match(/[\u4e00-\u9fff\u3040-\u30ff]/g) || [];
  const latinText = stripped.replace(/[\u4e00-\u9fff\u3040-\u30ff]/g, ' ');
  const latinWords = latinText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);

  const minutes = cjkMatches.length / 360 + latinWords.length / 200;
  return Math.max(1, Math.round(minutes));
}

export function formatIsoDate(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '2026-12-12';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function slugifyTitle(title: string): string {
  const ascii = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (ascii.length >= 3) {
    return ascii;
  }
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `field-log-${datePart}`;
}

export interface FilterOptions {
  category?: string;
  planet?: string;
  frequency?: string;
  query?: string;
}

export function filterPosts(
  posts: BlogPostSummary[],
  options: FilterOptions
): BlogPostSummary[] {
  const q = (options.query ?? '').trim().toLowerCase();

  return posts.filter((post) => {
    if (options.category && options.category !== '全部' && post.category !== options.category) {
      return false;
    }
    if (options.planet && options.planet !== '全部星球' && post.planet !== options.planet) {
      return false;
    }
    if (
      options.frequency &&
      options.frequency !== '全部频段' &&
      post.frequency !== options.frequency
    ) {
      return false;
    }
    if (q.length > 0) {
      const haystack = [
        post.title,
        post.description,
        post.category,
        post.planet,
        post.frequency,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export interface DraftValidationResult {
  valid: boolean;
  errors: {
    title?: string;
    description?: string;
    content?: string;
  };
}

export function validateDraftInput(input: {
  title: string;
  description: string;
  content: string;
}): DraftValidationResult {
  const errors: DraftValidationResult['errors'] = {};

  if (!input.title || input.title.trim().length < 2) {
    errors.title = '请输入至少 2 个字符的文章标题';
  }
  if (!input.description || input.description.trim().length < 6) {
    errors.description = '请输入至少 6 个字符的简要摘要';
  }
  if (!input.content || input.content.trim().length < 10) {
    errors.content = '正文内容至少需要 10 个字符';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildFrontmatterMarkdown(input: {
  title: string;
  description: string;
  category: BlogCategory;
  planet?: OuterWildsPlanet;
  frequency?: SignalFrequency;
  coordinates?: string;
  pubDate?: string;
  content: string;
}): string {
  const safeTitle = input.title.trim().replace(/"/g, '\\"');
  const safeDesc = input.description.trim().replace(/"/g, '\\"');
  const dateStr = input.pubDate || new Date().toISOString().slice(0, 10);

  const lines = [
    '---',
    `title: "${safeTitle}"`,
    `description: "${safeDesc}"`,
    `pubDate: ${dateStr}`,
    `category: "${input.category}"`,
  ];

  if (input.planet) {
    lines.push(`planet: "${input.planet}"`);
  }
  if (input.frequency) {
    lines.push(`frequency: "${input.frequency}"`);
  }
  if (input.coordinates && input.coordinates.trim()) {
    lines.push(`coordinates: "${input.coordinates.trim().replace(/"/g, '\\"')}"`);
  }

  lines.push('featured: false', 'connections: []', '---', '', input.content.trim(), '');
  return lines.join('\n');
}

export interface ShipLogNode {
  slug: string;
  title: string;
  planet?: OuterWildsPlanet;
  category: BlogCategory;
  frequency?: SignalFrequency;
  description: string;
  pubDate: string;
  x: number; // 0..100 percentage
  y: number; // 0..100 percentage
  connections: string[];
}

export interface ShipLogEdge {
  from: string;
  to: string;
}

const PLANET_CLUSTERS: Record<OuterWildsPlanet, { x: number; y: number }> = {
  'Timber Hearth': { x: 20, y: 40 },
  'Hourglass Twins': { x: 52, y: 16 },
  'Brittle Hollow': { x: 80, y: 38 },
  "Giant's Deep": { x: 23, y: 80 },
  'Dark Bramble': { x: 81, y: 78 },
  'Quantum Moon': { x: 64, y: 76 },
};

const CATEGORY_CLUSTERS: Record<BlogCategory, { x: number; y: number }> = {
  '星际拓荒': { x: 24, y: 34 },
  '空间设计': { x: 76, y: 32 },
  '前端工程': { x: 28, y: 74 },
  '随笔手记': { x: 70, y: 72 },
};

export function buildShipLogGraph(posts: BlogPostSummary[]): {
  nodes: ShipLogNode[];
  edges: ShipLogEdge[];
} {
  const clusterCounts: Record<string, number> = {};
  const slugSet = new Set(posts.map((p) => p.slug));

  const nodes: ShipLogNode[] = posts.map((post) => {
    const clusterKey = post.planet ?? post.category;
    const base = post.planet
      ? PLANET_CLUSTERS[post.planet]
      : (CATEGORY_CLUSTERS[post.category] ?? { x: 50, y: 50 });
    const idx = clusterCounts[clusterKey] ?? 0;
    clusterCounts[clusterKey] = idx + 1;

    const offsetAngle = idx * 2.1;
    const offsetRadius = idx === 0 ? 0 : 12;
    const x = Math.max(12, Math.min(88, base.x + Math.cos(offsetAngle) * offsetRadius));
    const y = Math.max(16, Math.min(84, base.y + Math.sin(offsetAngle) * offsetRadius));

    return {
      slug: post.slug,
      title: post.title,
      planet: post.planet,
      category: post.category,
      frequency: post.frequency,
      description: post.description,
      pubDate: post.pubDate,
      x,
      y,
      connections: post.connections.filter((target) => slugSet.has(target) && target !== post.slug),
    };
  });

  const edgeKeys = new Set<string>();
  const edges: ShipLogEdge[] = [];

  for (const node of nodes) {
    for (const target of node.connections) {
      const pairKey = [node.slug, target].sort().join('::');
      if (!edgeKeys.has(pairKey)) {
        edgeKeys.add(pairKey);
        edges.push({ from: node.slug, to: target });
      }
    }
  }

  return { nodes, edges };
}

export interface OrbitPoint {
  x: number;
  y: number;
  depthScale: number;
}

export function computeOrbitPosition(
  orbitRadius: number,
  orbitSpeedSec: number,
  initialAngleDeg: number,
  elapsedSec: number,
  centerX = 210,
  centerY = 152,
  tiltY = 0.56
): OrbitPoint {
  const rx = orbitRadius * 1.92;
  const ry = rx * tiltY;
  const angularVelocity = 360 / Math.max(1, orbitSpeedSec);
  const angleDeg = initialAngleDeg + elapsedSec * angularVelocity;
  const rad = (angleDeg * Math.PI) / 180;
  const x = centerX + Math.cos(rad) * rx;
  const y = centerY + Math.sin(rad) * ry;
  // Subtle perspective depth: front half of orbit (sin > 0) slightly larger
  const depthScale = 0.88 + ((Math.sin(rad) + 1) / 2) * 0.24;

  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    depthScale: Number(depthScale.toFixed(3)),
  };
}

export interface SolarPhaseInfo {
  phaseLabel: string;
  sunColor: string;
  coronaScale: number;
  progressPct: number;
}

export function getSolarPhaseInfo(elapsedSec: number): SolarPhaseInfo {
  const cycleSec = 22 * 60;
  const normalized = ((elapsedSec % cycleSec) + cycleSec) % cycleSec;
  const ratio = normalized / cycleSec;
  const progressPct = Math.round(ratio * 100);

  if (ratio < 0.65) {
    return {
      phaseLabel: '主序恒星期',
      sunColor: '#F39C42',
      coronaScale: 1,
      progressPct,
    };
  }
  if (ratio < 0.9) {
    return {
      phaseLabel: '红巨星膨胀',
      sunColor: '#E85334',
      coronaScale: 1.24,
      progressPct,
    };
  }
  return {
    phaseLabel: '超新星临界',
    sunColor: '#72B9FF',
    coronaScale: 1.42,
    progressPct,
  };
}

const FREQUENCY_HARMONICS: Record<SignalFrequency, { cycles: number; harmonic: number; amp: number }> = {
  'Outer Wilds Ventures': { cycles: 2.5, harmonic: 1.5, amp: 0.72 },
  'Nomai Architecture': { cycles: 4.0, harmonic: 3.0, amp: 0.65 },
  'Hearthian Craft': { cycles: 3.0, harmonic: 2.0, amp: 0.8 },
  'Quantum Fluctuations': { cycles: 5.5, harmonic: 4.5, amp: 0.88 },
};

export function generateSignalWavePath(
  frequency: SignalFrequency,
  phase: number,
  width = 240,
  height = 36,
  samples = 48
): string {
  const spec = FREQUENCY_HARMONICS[frequency] ?? FREQUENCY_HARMONICS['Outer Wilds Ventures'];
  const midY = height / 2;
  const parts: string[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = (t * width).toFixed(1);
    // Taper ends smoothly with a Hann envelope so edges rest at baseline
    const envelope = Math.sin(Math.PI * t);
    const wave =
      Math.sin(t * Math.PI * 2 * spec.cycles + phase) * 0.68 +
      Math.sin(t * Math.PI * 2 * spec.harmonic - phase * 1.4) * 0.32;
    const y = (midY + wave * envelope * (midY * 0.82) * spec.amp).toFixed(1);
    parts.push(i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
  }

  return parts.join(' ');
}

