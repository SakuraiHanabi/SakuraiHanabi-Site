// 关系图谱画布组件：行星轨道关系图谱（深色深空底）
// 只负责组件本身：refs/state、选择同步、画布主 effect 与帧调度、指针交互、控制按钮
import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed, Minus, Pause, Play, Plus } from 'lucide-react';
import type { ShipLogEdge } from '../utils/blog';
import { ACCENT_MAIN, BG_COLOR, LABEL_COLOR, MAX_SCALE, MIN_SCALE, MUTED_LABEL_COLOR } from './graph-canvas/constants';
import {
  buildHubNodes,
  buildSimNodes,
  computeNeighborSet,
  createDecorStars,
  findHit,
  findHubsForArticle,
  stepSimulation,
} from './graph-canvas/simulation';
import {
  drawCentralSun,
  drawDecorStars,
  drawHubLinks,
  drawHubNode,
  drawNodeLabel,
  drawOrbitTracks,
  drawPlanetNode,
  drawSelectedEdges,
} from './graph-canvas/rendering';
import type {
  CameraState,
  DragState,
  GraphCanvasProps,
  HubNode,
  SimNode,
} from './graph-canvas/types';
import { EMPTY_DRAG_STATE } from './graph-canvas/types';

// 背景装饰星点：模块级只生成一次，位置全站稳定
const DECOR_STARS = createDecorStars();

export default function GraphCanvas({
  nodes,
  edges,
  selectedSlug,
  onSelectSlug,
  matchedSlugs,
  hasActiveFilter,
  categoryColors,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const simNodesRef = useRef<SimNode[]>([]);
  const hubNodesRef = useRef<HubNode[]>([]);
  const edgesRef = useRef<ShipLogEdge[]>(edges);
  const selectedSlugRef = useRef<string>(selectedSlug);
  const hoveredSlugRef = useRef<string | null>(null);
  const hoveredHubIdRef = useRef<string | null>(null);
  const matchedSlugsRef = useRef<Set<string>>(matchedSlugs);
  const hasActiveFilterRef = useRef<boolean>(hasActiveFilter);
  const onSelectSlugRef = useRef(onSelectSlug);
  const cameraRef = useRef<CameraState>({ x: 0, y: 0, scale: 1 });
  const isOrbitPausedRef = useRef<boolean>(false);
  const lastTimestampRef = useRef<number | null>(null);
  const scheduleDrawRef = useRef<() => void>(() => {});

  const dragRef = useRef<DragState>({ ...EMPTY_DRAG_STATE });

  // 多指触摸追踪：双指缩放要同时记住两根手指的位置，单指状态机管不过来
  const activePointersRef = useRef(new Map<number, { x: number; y: number }>());
  // 双指缩放起始状态：以落下第二根手指那一刻为准，之后只跟距离比走
  const pinchRef = useRef({
    startDist: 0,
    startScale: 1,
    startMidX: 0,
    startMidY: 0,
    startCamX: 0,
    startCamY: 0,
    smoothScale: 1,
  });

  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [isOrbitPaused, setIsOrbitPaused] = useState<boolean>(false);

  useEffect(() => {
    selectedSlugRef.current = selectedSlug;
    scheduleDrawRef.current();
  }, [selectedSlug]);

  useEffect(() => {
    matchedSlugsRef.current = matchedSlugs;
    hasActiveFilterRef.current = hasActiveFilter;
    scheduleDrawRef.current();
  }, [matchedSlugs, hasActiveFilter]);

  useEffect(() => {
    onSelectSlugRef.current = onSelectSlug;
  }, [onSelectSlug]);

  useEffect(() => {
    edgesRef.current = edges;
    scheduleDrawRef.current();
  }, [edges]);

  // 尊重 prefers-reduced-motion：初始即暂停公转
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      isOrbitPausedRef.current = true;
      setIsOrbitPaused(true);
    }
    const onChange = (e: MediaQueryListEvent) => {
      isOrbitPausedRef.current = e.matches;
      setIsOrbitPaused(e.matches);
      lastTimestampRef.current = null;
      scheduleDrawRef.current();
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // 初始化行星节点与聚合节点
  useEffect(() => {
    simNodesRef.current = buildSimNodes(nodes, edges, simNodesRef.current, categoryColors);
    hubNodesRef.current = buildHubNodes(nodes, categoryColors);
    scheduleDrawRef.current();
  }, [nodes, edges, categoryColors]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 640;
    let height = container.clientHeight || 440;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const isInitialMount =
      simNodesRef.current.length > 0 &&
      cameraRef.current.x === 0 &&
      cameraRef.current.y === 0 &&
      cameraRef.current.scale === 1;
    if (isInitialMount && width < 480) {
      cameraRef.current.scale = 0.72;
      setZoomPercent(72);
    }

    let rafId = 0;
    let isDrawingScheduled = false;

    const scheduleDraw = () => {
      if (isDrawingScheduled) return;
      isDrawingScheduled = true;
      rafId = window.requestAnimationFrame(renderFrame);
    };
    scheduleDrawRef.current = scheduleDraw;

    const syncCanvasSize = () => {
      width = Math.max(280, container.clientWidth);
      height = Math.max(360, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      scheduleDraw();
    };

    const resizeObserver = new ResizeObserver(syncCanvasSize);

    const renderFrame = (timestamp: number) => {
      isDrawingScheduled = false;
      const simNodes = simNodesRef.current;
      const hubNodes = hubNodesRef.current;
      const simEdges = edgesRef.current;
      const selectedSlug = selectedSlugRef.current;
      const activeMatched = matchedSlugsRef.current;
      const filterActive = hasActiveFilterRef.current;

      const prevTs = lastTimestampRef.current;
      lastTimestampRef.current = timestamp;
      const dtSec = prevTs !== null ? Math.min(0.05, Math.max(0, (timestamp - prevTs) / 1000)) : 0;

      // 用户暂停、拖星球、悬停星球时平滑暂停公转
      const orbitActive =
        !isOrbitPausedRef.current &&
        dragRef.current.type !== 'node' &&
        hoveredSlugRef.current === null;

      let needsNextFrame = orbitActive;
      if (stepSimulation(simNodes, dtSec, orbitActive)) {
        needsNextFrame = true;
      }

      const neighborSet = computeNeighborSet(selectedSlug, simEdges);
      const nodeMap = new Map(simNodes.map((n) => [n.slug, n]));
      const selectedNode = selectedSlug ? nodeMap.get(selectedSlug) : undefined;
      const selectedHubs = selectedNode
        ? findHubsForArticle(selectedNode, hubNodes)
        : { planetHub: undefined, categoryHub: undefined };

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 深色深空底（浅色模式下也一样）
      ctx.fillStyle = BG_COLOR;
      ctx.fillRect(0, 0, width, height);

      const cam = cameraRef.current;
      const centerX = width / 2 + cam.x;
      const centerY = height / 2 + cam.y;

      const gridStep = 36 * cam.scale;
      if (gridStep >= 14) {
        const offsetX = ((centerX % gridStep) + gridStep) % gridStep;
        const offsetY = ((centerY % gridStep) + gridStep) % gridStep;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        for (let gx = offsetX; gx < width; gx += gridStep) {
          for (let gy = offsetY; gy < height; gy += gridStep) {
            ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
          }
        }
      }

      ctx.translate(centerX, centerY);
      ctx.scale(cam.scale, cam.scale);

      // 背景装饰星点：画在网格点之前、底色之后
      drawDecorStars(ctx, DECOR_STARS);

      const accentMain = ACCENT_MAIN;
      const labelColor = LABEL_COLOR;
      const mutedLabelColor = MUTED_LABEL_COLOR;
      const strokeUnit = 1 / Math.sqrt(cam.scale);

      // 同心行星轨道环
      const uniqueOrbits = Array.from(new Set(simNodes.map((n) => n.orbitRadiusPx))).sort(
        (a, b) => a - b
      );
      drawOrbitTracks(ctx, uniqueOrbits, selectedNode?.orbitRadiusPx, strokeUnit);

      drawCentralSun(ctx, cam.scale);

      // 仅选中文章时显示连线：文章间连线 + 文章到聚合节点的连线
      if (selectedSlug && selectedNode) {
        drawSelectedEdges(
          ctx,
          simEdges,
          nodeMap,
          selectedSlug,
          activeMatched,
          filterActive,
          accentMain,
          strokeUnit
        );
        drawHubLinks(ctx, selectedNode, selectedHubs.planetHub, selectedHubs.categoryHub, accentMain, strokeUnit);
      }

      const hideAllLabels = cam.scale <= MIN_SCALE + 0.05;
      const showAllLabels = cam.scale >= 0.68;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';

      const sortedNodes = [...simNodes].sort((a, b) => {
        const score = (n: SimNode) =>
          n.slug === hoveredSlugRef.current
            ? 4
            : n.slug === selectedSlugRef.current
            ? 3
            : filterActive && activeMatched.has(n.slug)
            ? 2
            : neighborSet.has(n.slug)
            ? 1
            : 0;
        return score(a) - score(b);
      });

      for (const node of sortedNodes) {
        const isHovered = node.slug === hoveredSlugRef.current;
        const isSelected = node.slug === selectedSlugRef.current;
        const isNeighbor = neighborSet.has(node.slug);
        const matchesFilter = !filterActive || activeMatched.has(node.slug);

        let targetOpacity = 1;
        if (filterActive && !matchesFilter && !isHovered) {
          targetOpacity = 0.14;
        } else if (
          selectedSlug &&
          !isNeighbor &&
          !isHovered &&
          !isSelected &&
          !(filterActive && matchesFilter)
        ) {
          targetOpacity = 0.44;
        }

        const deltaOpacity = targetOpacity - node.focusOpacity;
        if (Math.abs(deltaOpacity) > 0.008) {
          node.focusOpacity += deltaOpacity * 0.25;
          needsNextFrame = true;
        } else {
          node.focusOpacity = targetOpacity;
        }

        ctx.save();
        ctx.globalAlpha = node.focusOpacity;

        drawPlanetNode(ctx, node, isHovered, isSelected, cam.scale, accentMain);

        const shouldDrawLabel =
          !hideAllLabels &&
          (showAllLabels ||
            isHovered ||
            isSelected ||
            isNeighbor ||
            (filterActive && matchesFilter));

        if (shouldDrawLabel) {
          const fontSize = Math.max(10.5, 12 / Math.pow(cam.scale, 0.25));
          const labelText =
            node.title.length > 16 && !isHovered && !isSelected
              ? `${node.title.slice(0, 15)}…`
              : node.title;
          drawNodeLabel(
            ctx,
            node.x,
            node.y,
            node.radius,
            labelText,
            fontSize,
            isSelected || isHovered || (filterActive && matchesFilter) ? 600 : 500,
            isSelected || isHovered || (filterActive && matchesFilter)
              ? labelColor
              : isNeighbor
              ? labelColor
              : mutedLabelColor
          );
        }

        ctx.restore();
      }

      // 聚合节点画在文章节点之上
      for (const hub of hubNodes) {
        const isHovered = hub.id === hoveredHubIdRef.current;
        const isHighlighted =
          hub.id === selectedHubs.planetHub?.id || hub.id === selectedHubs.categoryHub?.id;
        const matchesFilter = !filterActive || activeMatched.has(hub.targetSlug);

        let targetOpacity = 1;
        if (filterActive && !matchesFilter && !isHovered) {
          targetOpacity = 0.18;
        }
        const deltaOpacity = targetOpacity - hub.focusOpacity;
        if (Math.abs(deltaOpacity) > 0.008) {
          hub.focusOpacity += deltaOpacity * 0.25;
          needsNextFrame = true;
        } else {
          hub.focusOpacity = targetOpacity;
        }

        ctx.save();
        ctx.globalAlpha = hub.focusOpacity;
        drawHubNode(ctx, hub, isHovered, isHighlighted, cam.scale);

        if (!hideAllLabels) {
          drawNodeLabel(
            ctx,
            hub.x,
            hub.y,
            hub.radius,
            hub.label,
            Math.max(10, 11 / Math.pow(cam.scale, 0.25)),
            isHovered || isHighlighted ? 600 : 500,
            isHovered || isHighlighted ? labelColor : mutedLabelColor
          );
        }
        ctx.restore();
      }

      ctx.restore();
      if (needsNextFrame) {
        scheduleDraw();
      } else {
        lastTimestampRef.current = null;
      }
    };

    syncCanvasSize();
    resizeObserver.observe(container);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, []);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      wx: (sx - rect.width / 2 - cam.x) / cam.scale,
      wy: (sy - rect.height / 2 - cam.y) / cam.scale,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cam = cameraRef.current;

      const factor = Math.exp(-e.deltaY * 0.0014);
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, cam.scale * factor));
      if (nextScale === cam.scale) return;

      const wx = (sx - rect.width / 2 - cam.x) / cam.scale;
      const wy = (sy - rect.height / 2 - cam.y) / cam.scale;

      cam.scale = nextScale;
      cam.x = sx - rect.width / 2 - wx * nextScale;
      cam.y = sy - rect.height / 2 - wy * nextScale;
      setZoomPercent(Math.round(nextScale * 100));
      scheduleDrawRef.current();
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    // 先记下这根手指
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // 第二根手指落下：进入双指缩放，不再走单指拖拽
    if (activePointersRef.current.size >= 2) {
      const drag = dragRef.current;
      // 之前要是在拖星球，先把星球松开，别让它被钉在原地
      if (drag.type === 'node' && drag.nodeSlug) {
        const target = simNodesRef.current.find((n) => n.slug === drag.nodeSlug);
        if (target) {
          target.fx = null;
          target.fy = null;
        }
      }
      if (drag.type !== 'pinch') {
        const pts = [...activePointersRef.current.values()];
        const rect = canvas.getBoundingClientRect();
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const cam = cameraRef.current;
        pinchRef.current = {
          startDist: Math.max(1, dist),
          startScale: cam.scale,
          startMidX: midX,
          startMidY: midY,
          startCamX: cam.x,
          startCamY: cam.y,
          smoothScale: cam.scale,
        };
        dragRef.current = { ...EMPTY_DRAG_STATE, type: 'pinch' };
      }
      scheduleDrawRef.current();
      return;
    }

    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const hit = findHit(simNodesRef.current, hubNodesRef.current, wx, wy, cameraRef.current.scale);

    if (hit?.kind === 'article') {
      hit.node.fx = hit.node.x;
      hit.node.fy = hit.node.y;
      dragRef.current = {
        ...EMPTY_DRAG_STATE,
        type: 'node',
        nodeSlug: hit.node.slug,
        startClientX: e.clientX,
        startClientY: e.clientY,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
      };
    } else if (hit?.kind === 'hub') {
      // 聚合节点是静态的，不可拖动，只响应点击
      dragRef.current = {
        ...EMPTY_DRAG_STATE,
        type: 'hub',
        hubId: hit.node.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
      };
    } else {
      dragRef.current = {
        ...EMPTY_DRAG_STATE,
        type: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        lastClientX: e.clientX,
        lastClientY: e.clientY,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
      };
    }
    scheduleDrawRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // 记下这根手指的最新位置（双指缩放要同时看两根手指）
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    const drag = dragRef.current;

    // 双指缩放：只跟两根手指的距离比走，不跟单指那套 lastClient 算
    if (drag.type === 'pinch') {
      const pts = [...activePointersRef.current.values()];
      const canvas = canvasRef.current;
      if (!canvas || pts.length < 2) return;
      const rect = canvas.getBoundingClientRect();
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const pinch = pinchRef.current;
      if (pinch.startDist <= 0) return;
      // 目标缩放按双指距离比算，再做一次平滑，滤掉触摸采样的抖动
      const targetScale = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, pinch.startScale * (dist / pinch.startDist))
      );
      pinch.smoothScale += (targetScale - pinch.smoothScale) * 0.5;
      if (Math.abs(targetScale - pinch.smoothScale) < 0.001) {
        pinch.smoothScale = targetScale;
      }
      const nextScale = pinch.smoothScale;
      // 缩放中心跟住双指中点：中点压住的世界坐标点不动
      const wx = (pinch.startMidX - rect.width / 2 - pinch.startCamX) / pinch.startScale;
      const wy = (pinch.startMidY - rect.height / 2 - pinch.startCamY) / pinch.startScale;
      const cam = cameraRef.current;
      cam.scale = nextScale;
      cam.x = midX - rect.width / 2 - wx * nextScale;
      cam.y = midY - rect.height / 2 - wy * nextScale;
      setZoomPercent(Math.round(nextScale * 100));
      scheduleDrawRef.current();
      return;
    }

    if (drag.type === 'node' && drag.nodeSlug) {
      const dx = e.clientX - drag.lastClientX;
      const dy = e.clientY - drag.lastClientY;
      drag.movedDistance += Math.hypot(dx, dy);
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;

      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      const target = simNodesRef.current.find((n) => n.slug === drag.nodeSlug);
      if (target) {
        target.fx = wx;
        target.fy = wy;
        target.x = wx;
        target.y = wy;
      }
      scheduleDrawRef.current();
      return;
    }

    if (drag.type === 'hub') {
      const dx = e.clientX - drag.lastClientX;
      const dy = e.clientY - drag.lastClientY;
      drag.movedDistance += Math.hypot(dx, dy);
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;
      return;
    }

    if (drag.type === 'pan') {
      const dx = e.clientX - drag.lastClientX;
      const dy = e.clientY - drag.lastClientY;
      drag.movedDistance += Math.hypot(dx, dy);
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;

      cameraRef.current.x = drag.startCamX + (e.clientX - drag.startClientX);
      cameraRef.current.y = drag.startCamY + (e.clientY - drag.startClientY);
      scheduleDrawRef.current();
      return;
    }

    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const hit = findHit(simNodesRef.current, hubNodesRef.current, wx, wy, cameraRef.current.scale);
    const nextHover = hit?.kind === 'article' ? hit.node.slug : null;
    const nextHubHover = hit?.kind === 'hub' ? hit.node.id : null;
    if (hoveredSlugRef.current !== nextHover || hoveredHubIdRef.current !== nextHubHover) {
      hoveredSlugRef.current = nextHover;
      hoveredHubIdRef.current = nextHubHover;
      setHoveredSlug(nextHover);
      setHoveredHubId(nextHubHover);
      if (nextHover === null && nextHubHover === null) {
        lastTimestampRef.current = null;
      }
      scheduleDrawRef.current();
    }
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    // 先把抬起的手指从追踪里去掉
    activePointersRef.current.delete(e.pointerId);
    const remaining = [...activePointersRef.current.values()];
    const drag = dragRef.current;

    // 双指缩放结束：一根手指抬起后，剩下那根手指转为单指平移，
    // 起点就是它现在的位置，不跳变；movedDistance 置大，避免抬手被当成点击
    if (drag.type === 'pinch') {
      if (remaining.length >= 2) {
        // 三根手指时抬起一根：剩下两根继续缩放，以当前状态重新起算
        const rect = canvas?.getBoundingClientRect();
        const cam = cameraRef.current;
        if (rect) {
          pinchRef.current = {
            startDist: Math.max(
              1,
              Math.hypot(remaining[0].x - remaining[1].x, remaining[0].y - remaining[1].y)
            ),
            startScale: cam.scale,
            startMidX: (remaining[0].x + remaining[1].x) / 2 - rect.left,
            startMidY: (remaining[0].y + remaining[1].y) / 2 - rect.top,
            startCamX: cam.x,
            startCamY: cam.y,
            smoothScale: cam.scale,
          };
        }
      } else if (remaining.length === 1) {
        dragRef.current = {
          ...EMPTY_DRAG_STATE,
          type: 'pan',
          startClientX: remaining[0].x,
          startClientY: remaining[0].y,
          lastClientX: remaining[0].x,
          lastClientY: remaining[0].y,
          startCamX: cameraRef.current.x,
          startCamY: cameraRef.current.y,
          movedDistance: 999,
        };
      } else {
        dragRef.current = { ...EMPTY_DRAG_STATE };
      }
      lastTimestampRef.current = null;
      scheduleDrawRef.current();
      return;
    }

    // 还有手指按着时不结算点击，等最后一根手指抬起
    if (activePointersRef.current.size > 0) return;

    if (drag.type === 'node' && drag.nodeSlug) {
      const target = simNodesRef.current.find((n) => n.slug === drag.nodeSlug);
      if (target) {
        target.fx = null;
        target.fy = null;
      }
      if (drag.movedDistance <= 5) {
        const nextSlug = selectedSlugRef.current === drag.nodeSlug ? '' : drag.nodeSlug;
        onSelectSlugRef.current(nextSlug);
      }
    } else if (drag.type === 'hub' && drag.hubId) {
      // 聚合节点点击：选中该组第一篇真实文章（绝不传 hub 自己的 id）
      if (drag.movedDistance <= 5) {
        const hub = hubNodesRef.current.find((h) => h.id === drag.hubId);
        if (hub) {
          const nextSlug = selectedSlugRef.current === hub.targetSlug ? '' : hub.targetSlug;
          onSelectSlugRef.current(nextSlug);
        }
      }
    } else if (drag.type === 'pan' && drag.movedDistance <= 5 && selectedSlugRef.current) {
      onSelectSlugRef.current('');
    }

    dragRef.current = { ...EMPTY_DRAG_STATE };
    lastTimestampRef.current = null;
    scheduleDrawRef.current();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const hit = findHit(simNodesRef.current, hubNodesRef.current, wx, wy, cameraRef.current.scale);
    // 双击只对文章节点跳转文章页，聚合节点不跳转
    if (hit?.kind === 'article') {
      window.location.href = `/blog/${hit.node.slug}/`;
    }
  };

  const adjustZoom = (multiplier: number) => {
    const cam = cameraRef.current;
    const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, cam.scale * multiplier));
    cam.scale = nextScale;
    setZoomPercent(Math.round(nextScale * 100));
    scheduleDrawRef.current();
  };

  const toggleOrbitMotion = () => {
    const nextPaused = !isOrbitPausedRef.current;
    isOrbitPausedRef.current = nextPaused;
    setIsOrbitPaused(nextPaused);
    lastTimestampRef.current = null;
    scheduleDrawRef.current();
  };

  const resetView = () => {
    const width = containerRef.current?.clientWidth ?? 640;
    const defaultScale = width < 480 ? 0.72 : 1;
    cameraRef.current = { x: 0, y: 0, scale: defaultScale };
    setZoomPercent(Math.round(defaultScale * 100));
    for (const node of simNodesRef.current) {
      node.angleRad = node.defaultAngleRad;
      node.radialOffsetPx = 0;
      node.x = Math.cos(node.defaultAngleRad) * node.orbitRadiusPx;
      node.y = Math.sin(node.defaultAngleRad) * node.orbitRadiusPx;
      node.fx = null;
      node.fy = null;
    }
    lastTimestampRef.current = null;
    scheduleDrawRef.current();
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full select-none overflow-hidden bg-[#14171D]"
    >
      <canvas
        ref={canvasRef}
        aria-label="行星轨道关系图谱"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onPointerLeave={() => {
          if (
            dragRef.current.type === null &&
            activePointersRef.current.size === 0 &&
            (hoveredSlugRef.current !== null || hoveredHubIdRef.current !== null)
          ) {
            hoveredSlugRef.current = null;
            hoveredHubIdRef.current = null;
            setHoveredSlug(null);
            setHoveredHubId(null);
            lastTimestampRef.current = null;
            scheduleDrawRef.current();
          }
        }}
        onDoubleClick={handleDoubleClick}
        className={`block w-full h-full touch-none ${
          hoveredSlug || hoveredHubId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* 左下角操作提示（仅桌面端） */}
      <div className="hidden sm:block pointer-events-none absolute left-3.5 bottom-3 text-[11px] text-[#8E939E] bg-[#14171D]/85 px-1.5 py-0.5 rounded-[2px]">
        行星沿轨道公转 · 点击星球展示关联连线 · 缩放到最小时隐藏标题
      </div>

      {/* 左下角操作提示（仅手机端） */}
      <div className="sm:hidden pointer-events-none absolute left-3.5 bottom-3 text-[11px] text-[#8E939E] bg-[#14171D]/85 px-1.5 py-0.5 rounded-[2px]">
        双指缩放 · 单指拖动 · 点星球看关联
      </div>

      {/* 右下角图谱轨道与缩放控制 */}
      <div
        className="absolute right-3 bottom-3 flex items-center gap-1 bg-[#1B1F28]/92 border border-white/14 rounded-[2px] p-0.5 shadow-[2px_2px_0_rgba(0,0,0,0.45)]"
        role="group"
        aria-label="图谱缩放控制"
      >
        <button
          type="button"
          onClick={toggleOrbitMotion}
          aria-label={isOrbitPaused ? '继续轨道公转' : '暂停轨道公转'}
          aria-pressed={!isOrbitPaused}
          title={isOrbitPaused ? '继续公转' : '暂停公转'}
          className="inline-flex items-center justify-center w-11 h-11 md:w-8 md:h-8 rounded-[2px] text-[#989EA9] hover:text-[#E37E4E] hover:bg-white/6 transition-colors cursor-pointer"
        >
          {isOrbitPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
        <span aria-hidden="true" className="w-px h-4 bg-white/12 mx-0.5" />
        <button
          type="button"
          onClick={() => adjustZoom(0.82)}
          aria-label="缩小图谱"
          title="缩小"
          className="inline-flex items-center justify-center w-11 h-11 md:w-8 md:h-8 rounded-[2px] text-[#989EA9] hover:text-[#F2F0EB] hover:bg-white/6 transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[11px] font-mono tabular-nums text-[#989EA9] select-none">
          {zoomPercent}%
        </span>
        <button
          type="button"
          onClick={() => adjustZoom(1.22)}
          aria-label="放大图谱"
          title="放大"
          className="inline-flex items-center justify-center w-11 h-11 md:w-8 md:h-8 rounded-[2px] text-[#989EA9] hover:text-[#F2F0EB] hover:bg-white/6 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <span aria-hidden="true" className="w-px h-4 bg-white/12 mx-0.5" />
        <button
          type="button"
          onClick={resetView}
          aria-label="重置图谱视角"
          title="重置视角"
          className="inline-flex items-center justify-center w-11 h-11 md:w-8 md:h-8 rounded-[2px] text-[#989EA9] hover:text-[#E37E4E] hover:bg-white/6 transition-colors cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
