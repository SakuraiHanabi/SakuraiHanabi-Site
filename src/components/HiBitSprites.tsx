import React from 'react';

interface SpriteProps {
  className?: string;
}

export function PixelCampfireIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Outer warm terracotta flame */}
      <rect x="7" y="1" width="2" height="2" fill="#C25224" />
      <rect x="6" y="3" width="4" height="2" fill="#C25224" />
      <rect x="5" y="5" width="6" height="3" fill="#E37E4E" />
      <rect x="4" y="7" width="8" height="3" fill="#C25224" />
      {/* Bright inner amber core */}
      <rect x="7" y="4" width="2" height="2" fill="#F2B866" />
      <rect x="6" y="6" width="4" height="3" fill="#F7D88A" />
      <rect x="7" y="8" width="2" height="2" fill="#FFF2C2" />
      {/* Pixel logs */}
      <rect x="3" y="11" width="10" height="2" fill="#5C4438" />
      <rect x="2" y="12" width="4" height="2" fill="#3D2B22" />
      <rect x="10" y="12" width="4" height="2" fill="#3D2B22" />
      <rect x="6" y="12" width="4" height="1" fill="#8E5A42" />
    </svg>
  );
}

export function PixelStarOrbitIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Center terracotta star */}
      <rect x="7" y="6" width="2" height="4" fill="#C25224" />
      <rect x="6" y="7" width="4" height="2" fill="#C25224" />
      <rect x="7" y="7" width="2" height="2" fill="#F2B866" />
      {/* Pixel orbital ring dots */}
      <rect x="2" y="7" width="1" height="2" fill="currentColor" opacity="0.35" />
      <rect x="13" y="7" width="1" height="2" fill="currentColor" opacity="0.35" />
      <rect x="4" y="4" width="1" height="1" fill="currentColor" opacity="0.45" />
      <rect x="11" y="4" width="2" height="2" fill="currentColor" opacity="0.7" />
      <rect x="3" y="11" width="2" height="2" fill="currentColor" opacity="0.55" />
      <rect x="11" y="11" width="1" height="1" fill="currentColor" opacity="0.35" />
      <rect x="7" y="2" width="2" height="1" fill="currentColor" opacity="0.3" />
      <rect x="7" y="13" width="2" height="1" fill="currentColor" opacity="0.3" />
    </svg>
  );
}

export function PixelQuillIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="11" y="2" width="3" height="2" fill="#C25224" />
      <rect x="9" y="4" width="4" height="2" fill="#E37E4E" />
      <rect x="7" y="6" width="4" height="2" fill="#C25224" />
      <rect x="5" y="8" width="4" height="2" fill="currentColor" />
      <rect x="4" y="10" width="3" height="2" fill="currentColor" />
      <rect x="2" y="12" width="2" height="2" fill="#C25224" />
      <rect x="2" y="14" width="10" height="1" fill="currentColor" opacity="0.35" />
    </svg>
  );
}

export function PixelBookmarkIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="2" width="8" height="2" fill="currentColor" />
      <rect x="4" y="4" width="8" height="8" fill="currentColor" opacity="0.85" />
      <rect x="4" y="12" width="3" height="2" fill="currentColor" />
      <rect x="9" y="12" width="3" height="2" fill="currentColor" />
      <rect x="6" y="5" width="4" height="2" fill="#FAF9F6" opacity="0.6" />
    </svg>
  );
}

export function PixelLinkIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="6" width="4" height="1" fill="currentColor" />
      <rect x="2" y="7" width="1" height="2" fill="currentColor" />
      <rect x="3" y="9" width="4" height="1" fill="currentColor" />
      <rect x="6" y="7" width="4" height="2" fill="#C25224" />
      <rect x="9" y="6" width="4" height="1" fill="currentColor" />
      <rect x="13" y="7" width="1" height="2" fill="currentColor" />
      <rect x="9" y="9" width="4" height="1" fill="currentColor" />
    </svg>
  );
}

export function PixelSunIcon({ className = 'w-3.5 h-3.5' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="7" y="1" width="2" height="2" fill="#E37E4E" />
      <rect x="7" y="13" width="2" height="2" fill="#E37E4E" />
      <rect x="1" y="7" width="2" height="2" fill="#E37E4E" />
      <rect x="13" y="7" width="2" height="2" fill="#E37E4E" />
      <rect x="3" y="3" width="2" height="2" fill="#E37E4E" />
      <rect x="11" y="3" width="2" height="2" fill="#E37E4E" />
      <rect x="3" y="11" width="2" height="2" fill="#E37E4E" />
      <rect x="11" y="11" width="2" height="2" fill="#E37E4E" />
      <rect x="5" y="5" width="6" height="6" fill="#F2B866" />
    </svg>
  );
}

export function PixelMoonIcon({ className = 'w-3.5 h-3.5' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="2" width="5" height="2" fill="currentColor" />
      <rect x="4" y="4" width="4" height="2" fill="currentColor" />
      <rect x="3" y="6" width="3" height="4" fill="currentColor" />
      <rect x="4" y="10" width="4" height="2" fill="currentColor" />
      <rect x="6" y="12" width="5" height="2" fill="currentColor" />
      <rect x="11" y="10" width="2" height="2" fill="currentColor" />
      <rect x="12" y="4" width="1" height="1" fill="#C25224" />
    </svg>
  );
}

export function PixelBranchIcon({ className = 'w-3.5 h-3.5' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="2" width="3" height="3" fill="#C25224" />
      <rect x="10" y="3" width="3" height="3" fill="#2E7D75" />
      <rect x="3" y="11" width="3" height="3" fill="currentColor" />
      <rect x="4" y="5" width="1" height="6" fill="currentColor" opacity="0.65" />
      <rect x="5" y="7" width="6" height="1" fill="currentColor" opacity="0.65" />
      <rect x="11" y="6" width="1" height="2" fill="currentColor" opacity="0.65" />
    </svg>
  );
}

export function PixelMessageIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="3" width="12" height="1" fill="currentColor" />
      <rect x="1" y="4" width="1" height="7" fill="currentColor" />
      <rect x="14" y="4" width="1" height="7" fill="currentColor" />
      <rect x="2" y="11" width="3" height="1" fill="currentColor" />
      <rect x="7" y="11" width="7" height="1" fill="currentColor" />
      <rect x="4" y="12" width="1" height="2" fill="currentColor" />
      <rect x="5" y="13" width="1" height="1" fill="currentColor" />
      <rect x="6" y="12" width="1" height="1" fill="currentColor" />
      <rect x="4" y="6" width="2" height="2" fill="#C25224" />
      <rect x="7" y="6" width="2" height="2" fill="#E37E4E" />
      <rect x="10" y="6" width="2" height="2" fill="#F2B866" />
    </svg>
  );
}

export function PixelRocketIcon({ className = 'w-4 h-4' }: SpriteProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* 尖顶 */}
      <rect x="7" y="1" width="2" height="1" fill="#E37E4E" />
      <rect x="6" y="2" width="4" height="1" fill="#C25224" />
      {/* 陶土红箭身 */}
      <rect x="6" y="3" width="4" height="6" fill="#C25224" />
      {/* 琥珀舷窗 */}
      <rect x="7" y="4" width="2" height="2" fill="#F2B866" />
      {/* 橙色腰带 */}
      <rect x="6" y="7" width="4" height="1" fill="#E37E4E" />
      {/* 两侧尾翼 */}
      <rect x="4" y="8" width="2" height="2" fill="#5C4438" />
      <rect x="10" y="8" width="2" height="2" fill="#5C4438" />
      {/* 喷口 */}
      <rect x="6" y="9" width="4" height="1" fill="#C25224" />
      {/* 小火焰 */}
      <rect x="7" y="10" width="2" height="1" fill="#F2B866" />
      <rect x="7" y="11" width="2" height="1" fill="#E37E4E" />
    </svg>
  );
}
