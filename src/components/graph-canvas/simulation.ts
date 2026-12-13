// 关系图谱的轨道与物理计算：节点初始化、角度推进、拖拽回环平滑、点中检测
import { PLANET_CATALOG, type ShipLogEdge, type ShipLogNode } from '../../utils/blog';
import { CATEGORY_HUB_SPEC, DECOR_STAR_COUNT, HUB_RADIUS, PLANET_ORBIT_SPEC } from './constants';
import type { CanvasHit, DecorStar, HubNode, SimNode } from './types';

// 固定种子伪随机数：装饰星点位置每次构建都一样，不闪烁
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 生成背景装饰星点：铺满比最外圈轨道稍大的范围，不连线、不交互
export function createDecorStars(): DecorStar[] {
  const rand = mulberry32(20261214);
  const stars: DecorStar[] = [];
  for (let i = 0; i < DECOR_STAR_COUNT; i++) {
    stars.push({
      x: (rand() * 2 - 1) * 330,
      y: (rand() * 2 - 1) * 260,
      r: 0.6 + rand() * 1.1,
      alpha: 0.15 + rand() * 0.45,
    });
  }
  return stars;
}

// 文章节点初始化：按星球分到同心轨道，保留上一帧的位置避免跳变
export function buildSimNodes(
  nodes: ShipLogNode[],
  edges: ShipLogEdge[],
  prevNodes: SimNode[],
  categoryColors: Record<string, string>
): SimNode[] {
  const degreeMap = new Map<string, number>();
  for (const edge of edges) {
    degreeMap.set(edge.from, (degreeMap.get(edge.from) ?? 0) + 1);
    degreeMap.set(edge.to, (degreeMap.get(edge.to) ?? 0) + 1);
  }

  const prevMap = new Map(prevNodes.map((n) => [n.slug, n]));
  const orbitUsage = new Map<string, number>();

  return nodes.map((node, index) => {
    const existing = prevMap.get(node.slug);
    const degree = degreeMap.get(node.slug) ?? 0;
    const radius = 11 + Math.min(4.5, degree * 1.25);

    const spec = node.planet ? PLANET_ORBIT_SPEC[node.planet] : undefined;
    const orbitKey = node.planet ?? `fallback-${index}`;
    const sameOrbitCount = orbitUsage.get(orbitKey) ?? 0;
    orbitUsage.set(orbitKey, sameOrbitCount + 1);

    const orbitRadiusPx = spec ? spec.radiusPx : 172 + (index % 2) * 26;
    const orbitSpeedSec = spec ? spec.speedSec : 72 + index * 12;
    const baseAngleDeg = spec ? spec.angleDeg : index * 72 - 90;
    const defaultAngleRad = ((baseAngleDeg + sameOrbitCount * 58) * Math.PI) / 180;

    if (existing) {
      return {
        ...existing,
        title: node.title,
        category: node.category,
        planet: node.planet,
        orbitRadiusPx,
        orbitSpeedSec,
        defaultAngleRad,
        degree,
        radius,
        accent: categoryColors[node.category] ?? '#B44A1F',
      };
    }

    return {
      slug: node.slug,
      title: node.title,
      category: node.category,
      planet: node.planet,
      orbitRadiusPx,
      orbitSpeedSec,
      angleRad: defaultAngleRad,
      radialOffsetPx: 0,
      defaultAngleRad,
      x: Math.cos(defaultAngleRad) * orbitRadiusPx,
      y: Math.sin(defaultAngleRad) * orbitRadiusPx,
      fx: null,
      fy: null,
      degree,
      radius,
      accent: categoryColors[node.category] ?? '#B44A1F',
      focusOpacity: 1,
    };
  });
}

// 聚合节点初始化：星球 hub 放在各自轨道环的 spec 角度处（静态不公转），
// 分类 hub 放在外圈固定位置；只为实际有文章用到的星球 / 分类建 hub
export function buildHubNodes(
  nodes: ShipLogNode[],
  categoryColors: Record<string, string>
): HubNode[] {
  const hubs: HubNode[] = [];

  // 星球 hub：按轨道半径从内到外排序
  const usedPlanets = Array.from(
    new Set(nodes.map((n) => n.planet).filter((p): p is NonNullable<typeof p> => !!p))
  ).sort((a, b) => PLANET_ORBIT_SPEC[a].radiusPx - PLANET_ORBIT_SPEC[b].radiusPx);

  for (const planet of usedPlanets) {
    const first = nodes.find((n) => n.planet === planet);
    if (!first) continue;
    const spec = PLANET_ORBIT_SPEC[planet];
    const angleRad = (spec.angleDeg * Math.PI) / 180;
    const info = PLANET_CATALOG.find((p) => p.id === planet);
    hubs.push({
      id: `hub-planet-${planet}`,
      kind: 'planet',
      label: info?.zhName ?? planet,
      targetSlug: first.slug,
      planet,
      x: Math.cos(angleRad) * spec.radiusPx,
      y: Math.sin(angleRad) * spec.radiusPx,
      radius: HUB_RADIUS,
      accent: info?.color ?? categoryColors[first.category] ?? '#B44A1F',
      focusOpacity: 1,
    });
  }

  // 分类 hub：只建有文章的分类
  const usedCategories = Array.from(new Set(nodes.map((n) => n.category)));
  for (const category of usedCategories) {
    const first = nodes.find((n) => n.category === category);
    const spec = CATEGORY_HUB_SPEC[category];
    if (!first || !spec) continue;
    const angleRad = (spec.angleDeg * Math.PI) / 180;
    hubs.push({
      id: `hub-category-${category}`,
      kind: 'category',
      label: category,
      targetSlug: first.slug,
      category,
      x: Math.cos(angleRad) * spec.radiusPx,
      y: Math.sin(angleRad) * spec.radiusPx,
      radius: HUB_RADIUS,
      accent: categoryColors[category] ?? '#B44A1F',
      focusOpacity: 1,
    });
  }

  return hubs;
}

// 找出某篇文章的两个聚合节点（星球 hub、分类 hub），用于选中时画连线
export function findHubsForArticle(
  node: SimNode,
  hubs: HubNode[]
): { planetHub?: HubNode; categoryHub?: HubNode } {
  return {
    planetHub: node.planet ? hubs.find((h) => h.kind === 'planet' && h.planet === node.planet) : undefined,
    categoryHub: hubs.find((h) => h.kind === 'category' && h.category === node.category),
  };
}

// 推进一帧模拟：公转角度前进、拖拽产生的径向偏移平滑回环
// 返回本帧之后是否还需要继续画下一帧
export function stepSimulation(
  simNodes: SimNode[],
  dtSec: number,
  orbitActive: boolean
): boolean {
  let needsNextFrame = false;

  for (const node of simNodes) {
    if (node.fx !== null && node.fy !== null) {
      node.x = node.fx;
      node.y = node.fy;
      node.angleRad = Math.atan2(node.y, node.x);
      node.radialOffsetPx = Math.hypot(node.x, node.y) - node.orbitRadiusPx;
      continue;
    }

    if (orbitActive && dtSec > 0) {
      const angularSpeed = (Math.PI * 2) / Math.max(8, node.orbitSpeedSec);
      node.angleRad += angularSpeed * dtSec;
    }

    // 被拖出轨道的径向偏移平滑滑回精确轨道环，不回弹
    if (Math.abs(node.radialOffsetPx) > 0.25) {
      node.radialOffsetPx *= Math.pow(0.03, Math.max(0.016, dtSec));
      needsNextFrame = true;
    } else {
      node.radialOffsetPx = 0;
    }

    const currentR = node.orbitRadiusPx + node.radialOffsetPx;
    node.x = Math.cos(node.angleRad) * currentR;
    node.y = Math.sin(node.angleRad) * currentR;
  }

  return needsNextFrame;
}

// 选中文章的邻居集合（自身 + 连线两端），用于画连线和高亮判断
export function computeNeighborSet(selectedSlug: string, edges: ShipLogEdge[]): Set<string> {
  const neighborSet = new Set<string>();
  if (!selectedSlug) return neighborSet;
  neighborSet.add(selectedSlug);
  for (const edge of edges) {
    if (edge.from === selectedSlug) neighborSet.add(edge.to);
    if (edge.to === selectedSlug) neighborSet.add(edge.from);
  }
  return neighborSet;
}

// 世界坐标点中检测：先查文章节点，再查聚合节点
export function findHit(
  simNodes: SimNode[],
  hubNodes: HubNode[],
  wx: number,
  wy: number,
  scale: number
): CanvasHit | null {
  const hitPad = 8 / scale;
  for (let i = simNodes.length - 1; i >= 0; i--) {
    const node = simNodes[i];
    const dx = wx - node.x;
    const dy = wy - node.y;
    const r = node.radius + hitPad;
    if (dx * dx + dy * dy <= r * r) {
      return { kind: 'article', node };
    }
  }
  for (let i = hubNodes.length - 1; i >= 0; i--) {
    const hub = hubNodes[i];
    const dx = wx - hub.x;
    const dy = wy - hub.y;
    const r = hub.radius + hitPad;
    if (dx * dx + dy * dy <= r * r) {
      return { kind: 'hub', node: hub };
    }
  }
  return null;
}
