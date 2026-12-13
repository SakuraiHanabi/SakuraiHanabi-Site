import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFrontmatterMarkdown,
  buildShipLogGraph,
  computeOrbitPosition,
  estimateReadingMinutes,
  filterPosts,
  formatIsoDate,
  generateSignalWavePath,
  getSolarPhaseInfo,
  slugifyTitle,
  validateDraftInput,
  type BlogPostSummary,
} from './blog';

const SAMPLE_POSTS: BlogPostSummary[] = [
  {
    slug: 'campfire-notes',
    title: '木炉星篝火旁的 22 分钟',
    description: '关于星际拓荒如何用好奇心取代任务清单。',
    pubDate: '2026-12-08',
    category: '星际拓荒',
    planet: 'Timber Hearth',
    frequency: 'Outer Wilds Ventures',
    connections: ['nomai-architecture'],
    readingMinutes: 5,
  },
  {
    slug: 'nomai-architecture',
    title: '挪麦人的螺旋建筑与知识锁',
    description: '把信息本身变成钥匙的关卡设计哲学。',
    pubDate: '2026-12-02',
    category: '空间设计',
    planet: 'Brittle Hollow',
    frequency: 'Nomai Architecture',
    connections: ['campfire-notes', 'astro-observatory'],
    readingMinutes: 7,
  },
  {
    slug: 'astro-observatory',
    title: '用 Astro 搭建无数据库的个人观测站',
    description: '如何把纯静态 Markdown 博客部署到个人沙盒服务器。',
    pubDate: '2026-11-24',
    category: '前端工程',
    planet: "Giant's Deep",
    frequency: 'Hearthian Craft',
    connections: ['nomai-architecture'],
    readingMinutes: 6,
  },
];

test('estimateReadingMinutes handles mixed Chinese and English prose', () => {
  const shortText = '木炉星的松林间飘来烤棉花糖的香气。';
  assert.equal(estimateReadingMinutes(shortText), 1);

  const longChinese = '星光与篝火'.repeat(220); // 1100 CJK chars -> ~3 mins
  assert.equal(estimateReadingMinutes(longChinese), 3);
});

test('filterPosts narrows by category, planet, frequency, and search query', () => {
  assert.equal(filterPosts(SAMPLE_POSTS, { category: '全部' }).length, 3);
  assert.equal(filterPosts(SAMPLE_POSTS, { category: '前端工程' }).length, 1);
  assert.equal(filterPosts(SAMPLE_POSTS, { planet: 'Brittle Hollow' })[0]?.slug, 'nomai-architecture');
  assert.equal(filterPosts(SAMPLE_POSTS, { frequency: 'Outer Wilds Ventures' }).length, 1);
  assert.equal(filterPosts(SAMPLE_POSTS, { query: '沙盒服务器' })[0]?.slug, 'astro-observatory');
  assert.equal(filterPosts(SAMPLE_POSTS, { query: '不存在的关键词' }).length, 0);
});

test('validateDraftInput rejects empty or too-short required fields', () => {
  const invalid = validateDraftInput({ title: 'A', description: 'short', content: 'tiny' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.description);
  assert.ok(invalid.errors.content);

  const valid = validateDraftInput({
    title: '量子卫星观测记录',
    description: '记录第六位置上的短暂静谧与思考。',
    content: '当你不再看着量子卫星时，它会跃迁到另一个轨道。',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('buildFrontmatterMarkdown outputs valid YAML frontmatter and body', () => {
  const md = buildFrontmatterMarkdown({
    title: 'Test "Quote" Log',
    description: 'Testing Astro markdown export',
    category: '前端工程',
    planet: 'Timber Hearth',
    frequency: 'Hearthian Craft',
    pubDate: '2026-12-12',
    content: '## Hello Cosmos\n\nCampfire ready.',
  });

  assert.match(md, /^---\n/);
  assert.match(md, /title: "Test \\"Quote\\" Log"/);
  assert.match(md, /pubDate: 2026-12-12/);
  assert.match(md, /planet: "Timber Hearth"/);
  assert.match(md, /## Hello Cosmos/);
});

test('buildShipLogGraph deduplicates undirected edges and filters missing targets', () => {
  const withDangling: BlogPostSummary[] = [
    ...SAMPLE_POSTS,
    {
      ...SAMPLE_POSTS[0],
      slug: 'quantum-moon',
      planet: 'Quantum Moon',
      connections: ['non-existent-slug'],
    },
  ];

  const graph = buildShipLogGraph(withDangling);
  assert.equal(graph.nodes.length, 4);
  // campfire <-> nomai (1), nomai <-> astro (1) => 2 unique edges
  assert.equal(graph.edges.length, 2);
  assert.equal(graph.nodes.find((n) => n.slug === 'quantum-moon')?.connections.length, 0);
});

test('slugifyTitle and formatIsoDate format cleanly', () => {
  assert.equal(slugifyTitle('Outer Wilds Notes!'), 'outer-wilds-notes');
  assert.match(slugifyTitle('纯中文标题'), /^field-log-\d{8}$/);
  assert.equal(formatIsoDate('2026-12-12T00:00:00Z'), '2026-12-12');
});

test('computeOrbitPosition returns bounded coordinates and perspective depthScale', () => {
  const front = computeOrbitPosition(50, 40, 90, 0); // sin(90deg) = 1 -> front of orbit
  const back = computeOrbitPosition(50, 40, 270, 0); // sin(270deg) = -1 -> back of orbit
  assert.ok(front.depthScale > back.depthScale);
  assert.ok(front.y > back.y);
});

test('getSolarPhaseInfo transitions through main sequence, red giant, and supernova', () => {
  assert.equal(getSolarPhaseInfo(120).phaseLabel, '主序恒星期');
  assert.equal(getSolarPhaseInfo(1000).phaseLabel, '红巨星膨胀');
  assert.equal(getSolarPhaseInfo(1250).phaseLabel, '超新星临界');
});

test('generateSignalWavePath produces a valid SVG path string', () => {
  const d = generateSignalWavePath('Quantum Fluctuations', 0.5, 240, 36, 24);
  assert.ok(d.startsWith('M 0.0 '));
  assert.ok(d.includes(' L 240.0 '));
});
