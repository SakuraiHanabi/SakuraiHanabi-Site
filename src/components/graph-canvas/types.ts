// 关系图谱画布共用的全部类型定义
import type {
  BlogCategory,
  OuterWildsPlanet,
  ShipLogEdge,
  ShipLogNode,
} from '../../utils/blog';

export interface GraphCanvasProps {
  nodes: ShipLogNode[];
  edges: ShipLogEdge[];
  selectedSlug: string;
  onSelectSlug: (slug: string) => void;
  matchedSlugs: Set<string>;
  hasActiveFilter: boolean;
  categoryColors: Record<string, string>;
}

// 文章节点在画布上的模拟状态：沿各自星球轨道公转
export interface SimNode {
  slug: string;
  title: string;
  category: string;
  planet?: OuterWildsPlanet;
  orbitRadiusPx: number;
  orbitSpeedSec: number;
  angleRad: number;
  radialOffsetPx: number;
  defaultAngleRad: number;
  x: number;
  y: number;
  fx: number | null;
  fy: number | null;
  degree: number;
  radius: number;
  accent: string;
  focusOpacity: number;
}

// 星球 / 分类聚合节点：静态小圆点，点中后选中该组第一篇文章
export interface HubNode {
  id: string;
  kind: 'planet' | 'category';
  label: string;
  // 点击后要选中的真实文章 slug（一定是文章，不会是 hub 自己的 id）
  targetSlug: string;
  planet?: OuterWildsPlanet;
  category?: BlogCategory;
  x: number;
  y: number;
  radius: number;
  accent: string;
  focusOpacity: number;
}

// 画布点中结果：文章节点或聚合节点
export type CanvasHit =
  | { kind: 'article'; node: SimNode }
  | { kind: 'hub'; node: HubNode };

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

export interface PlanetPalette {
  lit: string;
  mid: string;
  shade: string;
  feature: string;
  ring?: string;
}

// 背景装饰星点：固定种子生成，位置稳定不闪烁
export interface DecorStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

// 指针拖拽状态：拖文章节点 / 点聚合节点 / 平移视角 / 双指缩放
export interface DragState {
  type: 'node' | 'hub' | 'pan' | 'pinch' | null;
  nodeSlug: string | null;
  hubId: string | null;
  startClientX: number;
  startClientY: number;
  lastClientX: number;
  lastClientY: number;
  startCamX: number;
  startCamY: number;
  movedDistance: number;
}

export const EMPTY_DRAG_STATE: DragState = {
  type: null,
  nodeSlug: null,
  hubId: null,
  startClientX: 0,
  startClientY: 0,
  lastClientX: 0,
  lastClientY: 0,
  startCamX: 0,
  startCamY: 0,
  movedDistance: 0,
};
