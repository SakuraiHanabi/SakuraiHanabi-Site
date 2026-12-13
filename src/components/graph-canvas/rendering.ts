// 关系图谱的全部绘制函数：太阳、星球节点、聚合节点、装饰星点、轨道与连线
import { ACCENT_MAIN, BG_COLOR } from './constants';
import type { DecorStar, HubNode, PlanetPalette, SimNode } from './types';
import type { ShipLogEdge } from '../../utils/blog';

// ---------- 共用小函数：描边 / 填充 / 光晕 ----------

// #RRGGBB 转 rgba 字符串
export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// 描一个圆
export function strokeCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  style: string,
  width: number
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke();
}

// 填一个圆
export function fillCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  style: string | CanvasGradient
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = style;
  ctx.fill();
}

// 以某点为中心的柔和光晕圆盘（中心亮、边缘透明）
export function glowDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  innerColor: string,
  outerColor: string
) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, innerColor);
  glow.addColorStop(1, outerColor);
  fillCircle(ctx, x, y, r, glow);
}

// 悬停 / 选中时的虚线准星环 + 四向刻度
export function drawReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  reticleR: number,
  accent: string,
  strokeUnit: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, reticleR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(227, 126, 78, 0.12)';
  ctx.fill();

  ctx.beginPath();
  ctx.setLineDash([3.5, 3]);
  ctx.arc(x, y, reticleR, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.25 * strokeUnit;
  ctx.stroke();
  ctx.setLineDash([]);

  const tickLen = 3.2;
  ctx.beginPath();
  ctx.moveTo(x - reticleR - tickLen, y);
  ctx.lineTo(x - reticleR + 1, y);
  ctx.moveTo(x + reticleR - 1, y);
  ctx.lineTo(x + reticleR + tickLen, y);
  ctx.moveTo(x, y - reticleR - tickLen);
  ctx.lineTo(x, y - reticleR + 1);
  ctx.moveTo(x, y + reticleR - 1);
  ctx.lineTo(x, y + reticleR + tickLen);
  ctx.stroke();
  ctx.restore();
}

// ---------- 星球配色 ----------

export function getPlanetPalette(node: SimNode): PlanetPalette {
  switch (node.planet) {
    case 'Timber Hearth':
      return {
        lit: '#82BC9D',
        mid: '#5B9A7D',
        shade: '#274639',
        feature: '#386350',
      };
    case 'Brittle Hollow':
      return {
        lit: '#B696DF',
        mid: '#8D6BB8',
        shade: '#2E2046',
        feature: '#1A1328',
        ring: 'rgba(182, 150, 223, 0.55)',
      };
    case "Giant's Deep":
      return {
        lit: '#78CFC6',
        mid: '#46A49B',
        shade: '#1B4947',
        feature: '#2D736D',
        ring: 'rgba(120, 207, 198, 0.65)',
      };
    case 'Hourglass Twins':
      return {
        lit: '#F2B279',
        mid: '#D98A4E',
        shade: '#5C3118',
        feature: '#AD5D28',
      };
    case 'Quantum Moon':
      return {
        lit: '#E8E4F5',
        mid: '#BEB8D4',
        shade: '#4D4866',
        feature: '#8F89AA',
        ring: 'rgba(201, 196, 220, 0.45)',
      };
    case 'Dark Bramble':
      return {
        lit: '#9FB4C9',
        mid: '#6E8196',
        shade: '#252F3D',
        feature: '#3F4E61',
      };
    default:
      return {
        lit: node.accent,
        mid: node.accent,
        shade: '#2A2018',
        feature: 'rgba(0,0,0,0.2)',
      };
  }
}

// ---------- 中央太阳 ----------

export function drawCentralSun(ctx: CanvasRenderingContext2D, camScale: number) {
  const r = 12;
  const strokeUnit = 1 / Math.sqrt(camScale);

  ctx.save();
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.5);
  halo.addColorStop(0, 'rgba(243, 156, 66, 0.36)');
  halo.addColorStop(0.55, 'rgba(227, 126, 78, 0.1)');
  halo.addColorStop(1, 'rgba(243, 156, 66, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2);
  ctx.fill();

  const core = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  core.addColorStop(0, '#FFF1C2');
  core.addColorStop(0.5, '#F39C42');
  core.addColorStop(1, '#B44A1F');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 236, 179, 0.45)';
  ctx.lineWidth = 1.1 * strokeUnit;
  ctx.stroke();
  ctx.restore();
}

// ---------- 星球文章节点 ----------

export function drawPlanetNode(
  ctx: CanvasRenderingContext2D,
  node: SimNode,
  isHovered: boolean,
  isSelected: boolean,
  camScale: number,
  accentMain: string
) {
  const r = isHovered ? node.radius + 1.5 : node.radius;
  const palette = getPlanetPalette(node);
  const strokeUnit = 1 / Math.sqrt(camScale);

  if (isHovered || isSelected) {
    drawReticle(ctx, node.x, node.y, r + (isHovered ? 8.5 : 6.5), accentMain, strokeUnit);
  }

  // 星环后半圈
  if (palette.ring) {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(-0.34);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.44, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 1.6 * strokeUnit;
    ctx.stroke();
    ctx.restore();
  }

  // 沙漏双星的伴星 + 流沙桥
  if (node.planet === 'Hourglass Twins') {
    const twinX = node.x + r * 0.92;
    const twinY = node.y - r * 0.56;
    const twinR = r * 0.44;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(node.x + r * 0.2, node.y - r * 0.12);
    ctx.lineTo(twinX, twinY);
    ctx.strokeStyle = 'rgba(242, 178, 121, 0.72)';
    ctx.lineWidth = 1.4 * strokeUnit;
    ctx.stroke();

    const twinGrad = ctx.createRadialGradient(
      twinX - twinR * 0.3,
      twinY - twinR * 0.3,
      twinR * 0.1,
      twinX,
      twinY,
      twinR
    );
    twinGrad.addColorStop(0, '#E8DFD1');
    twinGrad.addColorStop(0.55, '#B5A897');
    twinGrad.addColorStop(1, '#584E43');
    ctx.beginPath();
    ctx.arc(twinX, twinY, twinR, 0, Math.PI * 2);
    ctx.fillStyle = twinGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 23, 29, 0.9)';
    ctx.lineWidth = 1 * strokeUnit;
    ctx.stroke();
    ctx.restore();
  }

  // 星球主体球面
  ctx.save();
  ctx.beginPath();
  ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createRadialGradient(
    node.x - r * 0.36,
    node.y - r * 0.36,
    r * 0.12,
    node.x + r * 0.1,
    node.y + r * 0.1,
    r * 1.18
  );
  grad.addColorStop(0, palette.lit);
  grad.addColorStop(0.58, palette.mid);
  grad.addColorStop(1, palette.shade);
  ctx.fillStyle = grad;
  ctx.fillRect(node.x - r - 1, node.y - r - 1, r * 2 + 2, r * 2 + 2);

  if (node.planet === "Giant's Deep" || node.planet === 'Hourglass Twins') {
    ctx.fillStyle = palette.feature;
    ctx.globalAlpha *= 0.45;
    ctx.beginPath();
    ctx.ellipse(node.x, node.y - r * 0.28, r * 1.1, r * 0.16, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + r * 0.24, r * 1.05, r * 0.18, -0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.planet === 'Timber Hearth') {
    ctx.fillStyle = palette.feature;
    ctx.globalAlpha *= 0.65;
    ctx.beginPath();
    ctx.arc(node.x - r * 0.28, node.y + r * 0.15, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(node.x + r * 0.35, node.y - r * 0.2, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#F2B866';
    ctx.beginPath();
    ctx.arc(node.x - r * 0.15, node.y - r * 0.1, Math.max(1.5, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
  } else if (node.planet === 'Brittle Hollow') {
    ctx.strokeStyle = palette.feature;
    ctx.lineWidth = 1.4 * strokeUnit;
    ctx.beginPath();
    ctx.moveTo(node.x - r * 0.7, node.y - r * 0.1);
    ctx.lineTo(node.x - r * 0.1, node.y + r * 0.15);
    ctx.lineTo(node.x + r * 0.55, node.y - r * 0.25);
    ctx.stroke();
    ctx.fillStyle = '#0D0B14';
    ctx.beginPath();
    ctx.arc(node.x + r * 0.1, node.y + r * 0.12, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.planet === 'Quantum Moon') {
    ctx.fillStyle = palette.feature;
    ctx.globalAlpha *= 0.5;
    ctx.beginPath();
    ctx.arc(node.x - r * 0.3, node.y - r * 0.15, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(node.x + r * 0.25, node.y + r * 0.28, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(node.x + r * 0.22, node.y - r * 0.36, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  strokeCircle(
    ctx,
    node.x,
    node.y,
    r,
    isSelected || isHovered ? accentMain : 'rgba(255, 255, 255, 0.22)',
    (isSelected || isHovered ? 1.8 : 1.1) * strokeUnit
  );

  // 星环前半圈
  if (palette.ring) {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(-0.34);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.44, 0, 0, Math.PI);
    ctx.strokeStyle = palette.ring;
    ctx.lineWidth = 1.8 * strokeUnit;
    ctx.stroke();
    ctx.restore();
  }

  if (node.planet === 'Timber Hearth') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(node.x - r * 1.15, node.y - r * 0.72, Math.max(2.1, r * 0.18), 0, Math.PI * 2);
    ctx.fillStyle = '#D5D1C8';
    ctx.fill();
    ctx.restore();
  }
}

// ---------- 聚合节点（星球 / 分类小发光圆点） ----------

export function drawHubNode(
  ctx: CanvasRenderingContext2D,
  hub: HubNode,
  isHovered: boolean,
  isHighlighted: boolean,
  camScale: number
) {
  const r = isHovered ? hub.radius + 1 : hub.radius;
  const strokeUnit = 1 / Math.sqrt(camScale);

  if (isHovered || isHighlighted) {
    drawReticle(ctx, hub.x, hub.y, r + 7, ACCENT_MAIN, strokeUnit);
  }

  // 光晕
  glowDisc(
    ctx,
    hub.x,
    hub.y,
    r * 3.6,
    hexToRgba(hub.accent, isHighlighted || isHovered ? 0.5 : 0.28),
    hexToRgba(hub.accent, 0)
  );

  // 圆点本体：亮色中心 + 描边
  const core = ctx.createRadialGradient(
    hub.x - r * 0.3,
    hub.y - r * 0.3,
    r * 0.1,
    hub.x,
    hub.y,
    r
  );
  core.addColorStop(0, '#FFFFFF');
  core.addColorStop(0.45, hub.accent);
  core.addColorStop(1, hub.accent);
  fillCircle(ctx, hub.x, hub.y, r, core);
  strokeCircle(ctx, hub.x, hub.y, r, 'rgba(255, 255, 255, 0.5)', 1 * strokeUnit);
}

// ---------- 背景装饰星点 ----------

export function drawDecorStars(ctx: CanvasRenderingContext2D, stars: DecorStar[]) {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  for (const star of stars) {
    ctx.globalAlpha = star.alpha;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- 同心轨道环 ----------

export function drawOrbitTracks(
  ctx: CanvasRenderingContext2D,
  orbitRadii: number[],
  activeOrbitRadius: number | undefined,
  strokeUnit: number
) {
  for (const orbitR of orbitRadii) {
    const isActiveOrbit = activeOrbitRadius === orbitR;
    ctx.save();
    ctx.beginPath();
    if (!isActiveOrbit) {
      ctx.setLineDash([4, 5]);
    }
    ctx.arc(0, 0, orbitR, 0, Math.PI * 2);
    ctx.strokeStyle = isActiveOrbit
      ? 'rgba(227, 126, 78, 0.36)'
      : 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = (isActiveOrbit ? 1.25 : 0.9) * strokeUnit;
    ctx.stroke();
    ctx.restore();
  }
}

// ---------- 选中文章的跨轨道连线（仅选中时显示） ----------

export function drawSelectedEdges(
  ctx: CanvasRenderingContext2D,
  edges: ShipLogEdge[],
  nodeMap: Map<string, SimNode>,
  selectedSlug: string,
  matchedSlugs: Set<string>,
  filterActive: boolean,
  accentMain: string,
  strokeUnit: number
) {
  for (const edge of edges) {
    if (edge.from !== selectedSlug && edge.to !== selectedSlug) continue;
    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) continue;

    const matchesFilter =
      !filterActive || (matchedSlugs.has(fromNode.slug) && matchedSlugs.has(toNode.slug));
    if (!matchesFilter) continue;

    ctx.beginPath();
    ctx.moveTo(fromNode.x, fromNode.y);
    ctx.lineTo(toNode.x, toNode.y);
    ctx.strokeStyle = accentMain;
    ctx.lineWidth = 1.8 * strokeUnit;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---------- 选中文章到所属聚合节点的连线（仅选中时显示） ----------

export function drawHubLinks(
  ctx: CanvasRenderingContext2D,
  articleNode: SimNode,
  planetHub: HubNode | undefined,
  categoryHub: HubNode | undefined,
  accentMain: string,
  strokeUnit: number
) {
  ctx.save();
  ctx.strokeStyle = accentMain;
  ctx.lineWidth = 1.8 * strokeUnit;
  ctx.globalAlpha = 0.85;
  for (const hub of [planetHub, categoryHub]) {
    if (!hub) continue;
    ctx.beginPath();
    ctx.moveTo(articleNode.x, articleNode.y);
    ctx.lineTo(hub.x, hub.y);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- 节点标题 ----------

export function drawNodeLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  text: string,
  fontSize: number,
  fontWeight: number,
  color: string
) {
  ctx.font = `${fontWeight} ${fontSize}px "Noto Sans SC", "JetBrains Mono", sans-serif`;
  const labelY = y + radius + 10;
  ctx.strokeStyle = BG_COLOR;
  ctx.lineWidth = 3.5;
  ctx.strokeText(text, x, labelY);
  ctx.fillStyle = color;
  ctx.fillText(text, x, labelY);
}
