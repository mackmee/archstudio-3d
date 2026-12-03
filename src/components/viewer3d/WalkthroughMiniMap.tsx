'use client';

import React, { useEffect, useRef, useMemo } from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTranslation } from '@/lib/i18n';
import { Compass } from 'lucide-react';

export interface WalkthroughPose {
  x: number;
  z: number;
  yaw: number; // Radians from euler.y
}

interface WalkthroughMiniMapProps {
  poseRef: React.MutableRefObject<WalkthroughPose>;
  onTeleport: (worldX: number, worldZ: number) => void;
}

export const WalkthroughMiniMap: React.FC<WalkthroughMiniMapProps> = ({
  poseRef,
  onTeleport,
}) => {
  const { walls, openings, openDoors, view3dSettings } = useFloorplanStore();
  const { language, theme } = usePreferencesStore();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isWalkthrough = view3dSettings.cameraMode === 'walkthrough';

  // Compute plan bounding box for crisp auto-fit radar projection
  const bounds = useMemo(() => {
    if (walls.length === 0) {
      return { minX: -5, maxX: 5, minZ: -5, maxZ: 5, span: 10 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    walls.forEach((w) => {
      minX = Math.min(minX, w.start.x, w.end.x);
      maxX = Math.max(maxX, w.start.x, w.end.x);
      minZ = Math.min(minZ, w.start.y, w.end.y);
      maxZ = Math.max(maxZ, w.start.y, w.end.y);
    });
    const pad = 1.0;
    const width = Math.max(4, maxX - minX + pad * 2);
    const height = Math.max(4, maxZ - minZ + pad * 2);
    const span = Math.max(width, height);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    return {
      minX: cx - span / 2,
      maxX: cx + span / 2,
      minZ: cz - span / 2,
      maxZ: cz + span / 2,
      span,
    };
  }, [walls]);

  // Smooth HiDPI rAF radar renderer (zero React re-renders per frame)
  useEffect(() => {
    if (!isWalkthrough) return;
    let animId = 0;

    const size = 150;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
          canvas.width = size * dpr;
          canvas.height = size * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, size, size);

          const isLight = theme === 'light';
          const padPx = 10;
          const inner = size - padPx * 2;
          const toPxX = (wx: number) => padPx + ((wx - bounds.minX) / bounds.span) * inner;
          const toPxY = (wz: number) => padPx + ((wz - bounds.minZ) / bounds.span) * inner;

          // Subtle radar concentric rings
          ctx.strokeStyle = isLight ? 'rgba(148, 163, 184, 0.25)' : 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, inner * 0.28, 0, Math.PI * 2);
          ctx.arc(size / 2, size / 2, inner * 0.48, 0, Math.PI * 2);
          ctx.stroke();

          // Draw Walls
          ctx.lineCap = 'round';
          walls.forEach((w) => {
            const isExt = w.thickness > 0.2;
            ctx.strokeStyle = isExt
              ? isLight
                ? '#0f172a'
                : '#e2e8f0'
              : isLight
              ? '#475569'
              : '#94a3b8';
            ctx.lineWidth = isExt ? 2.6 : 1.6;
            ctx.beginPath();
            ctx.moveTo(toPxX(w.start.x), toPxY(w.start.y));
            ctx.lineTo(toPxX(w.end.x), toPxY(w.end.y));
            ctx.stroke();
          });

          // Draw Doors (Closed = amber bar, Open = glowing emerald dot/arc)
          openings
            .filter((op) => op.type === 'door')
            .forEach((op) => {
              const wall = walls.find((w) => w.id === op.wallId);
              if (!wall) return;
              const dx = wall.end.x - wall.start.x;
              const dy = wall.end.y - wall.start.y;
              const wx = wall.start.x + dx * op.positionRatio;
              const wy = wall.start.y + dy * op.positionRatio;
              const px = toPxX(wx);
              const py = toPxY(wy);
              const isDoorOpen = Boolean(openDoors[op.id]);

              ctx.fillStyle = isDoorOpen ? '#10b981' : '#f59e0b';
              ctx.beginPath();
              ctx.arc(px, py, isDoorOpen ? 3.2 : 2.5, 0, Math.PI * 2);
              ctx.fill();
            });

          // Draw Live User Position & Rotating FOV Cone
          const pose = poseRef.current;
          const ux = toPxX(pose.x);
          const uy = toPxY(pose.z);

          // Camera forward in XZ plane for THREE Euler YXZ with rotation.y = yaw:
          // forward = (-sin(yaw), -cos(yaw))
          const dirX = -Math.sin(pose.yaw);
          const dirY = -Math.cos(pose.yaw);
          const headingAngle = Math.atan2(dirY, dirX);
          const coneHalfAngle = (38 * Math.PI) / 180;
          const coneLen = 30;

          const grad = ctx.createRadialGradient(ux, uy, 2, ux, uy, coneLen);
          grad.addColorStop(0, 'rgba(6, 182, 212, 0.55)');
          grad.addColorStop(1, 'rgba(6, 182, 212, 0.02)');

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(ux, uy);
          ctx.arc(ux, uy, coneLen, headingAngle - coneHalfAngle, headingAngle + coneHalfAngle);
          ctx.closePath();
          ctx.fill();

          // Glowing outer user ring
          ctx.fillStyle = 'rgba(6, 182, 212, 0.28)';
          ctx.beginPath();
          ctx.arc(ux, uy, 7.5, 0, Math.PI * 2);
          ctx.fill();

          // Crisp user dot
          ctx.fillStyle = '#06b6d4';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(ux, uy, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [isWalkthrough, walls, openings, openDoors, bounds, poseRef, theme]);

  if (!isWalkthrough || walls.length === 0) return null;

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const padPx = 10;
    const inner = rect.width - padPx * 2;
    if (inner <= 0) return;

    const worldX = bounds.minX + ((clickX - padPx) / inner) * bounds.span;
    const worldZ = bounds.minZ + ((clickY - padPx) / inner) * bounds.span;
    onTeleport(worldX, worldZ);
  };

  return (
    <div className="absolute top-4 left-4 z-30 select-none animate-in fade-in zoom-in-95 duration-200">
      <div className="rounded-2xl bg-white/88 dark:bg-slate-950/82 backdrop-blur-xl border border-slate-200 dark:border-white/15 shadow-2xl p-2 flex flex-col items-center gap-1">
        <div className="w-full flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
            <Compass className="w-3 h-3" />
            <span>{getTranslation(language, 'miniMapRadarTitle')}</span>
          </span>
          <span className="text-[9px] text-slate-400 font-medium">
            {getTranslation(language, 'miniMapClickHint')}
          </span>
        </div>

        <canvas
          ref={canvasRef}
          onClick={handleClick}
          style={{ width: 150, height: 150 }}
          className="rounded-xl bg-slate-100/70 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 cursor-crosshair block"
          title={getTranslation(language, 'miniMapClickTooltip')}
        />
      </div>
    </div>
  );
};
