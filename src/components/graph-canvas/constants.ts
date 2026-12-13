// 关系图谱画布的全部常量
import type { BlogCategory, OuterWildsPlanet } from '../../utils/blog';

export const MIN_SCALE = 0.45;
export const MAX_SCALE = 2.6;

// 图谱底色：深色深空底，浅色模式下也保持深底（用户故意要的效果）
export const BG_COLOR = '#14171D';
export const ACCENT_MAIN = '#E37E4E';
export const LABEL_COLOR = '#E8E6E1';
export const MUTED_LABEL_COLOR = '#989EA9';

// 开普勒同心轨道：内圈星球公转比外圈快
export const PLANET_ORBIT_SPEC: Record<
  OuterWildsPlanet,
  { radiusPx: number; angleDeg: number; speedSec: number }
> = {
  'Hourglass Twins': { radiusPx: 58, angleDeg: -135, speedSec: 26 },
  'Timber Hearth': { radiusPx: 92, angleDeg: -56, speedSec: 36 },
  'Brittle Hollow': { radiusPx: 126, angleDeg: 18, speedSec: 48 },
  "Giant's Deep": { radiusPx: 158, angleDeg: 132, speedSec: 62 },
  'Dark Bramble': { radiusPx: 178, angleDeg: 78, speedSec: 78 },
  'Quantum Moon': { radiusPx: 188, angleDeg: -156, speedSec: 90 },
};

// 分类聚合节点固定位置：最外圈轨道之外，对角线方向分布
export const CATEGORY_HUB_SPEC: Record<BlogCategory, { angleDeg: number; radiusPx: number }> = {
  '星际拓荒': { angleDeg: -135, radiusPx: 216 },
  '前端工程': { angleDeg: -45, radiusPx: 216 },
  '空间设计': { angleDeg: 45, radiusPx: 216 },
  '随笔手记': { angleDeg: 135, radiusPx: 216 },
};

export const HUB_RADIUS = 5;

// 背景装饰星点数量（不连线、不交互）
export const DECOR_STAR_COUNT = 40;
