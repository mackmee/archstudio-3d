import { Wall, Opening, Room, PlacedFurniture } from '@/types/floorplan';
import { estimateRoomArea } from '@/lib/wallGeometry';
import { getFurnitureCatalogItem } from '@/data/furniture';

export interface Clean2DSnapshotParams {
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture?: PlacedFurniture[];
  width?: number;
  height?: number;
}

/**
 * Renders a crisp, centered, high-resolution 2D CAD floorplan image (pure white paper,
 * walls, door swing arcs, window glass double-lines, furniture CAD silhouettes, and room labels + m²)
 * with zero UI toolbars or overlays. Works cleanly from both 2D and 3D modes.
 */
export function captureClean2DSnapshot({
  walls,
  openings,
  rooms,
  furniture = [],
  width = 1280,
  height = 960,
}: Clean2DSnapshotParams): string | null {
  if (typeof document === 'undefined' || walls.length === 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Crisp white architectural presentation background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // 2. Compute bounding box of walls in meters
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  walls.forEach((w) => {
    minX = Math.min(minX, w.start.x, w.end.x);
    maxX = Math.max(maxX, w.start.x, w.end.x);
    minY = Math.min(minY, w.start.y, w.end.y);
    maxY = Math.max(maxY, w.start.y, w.end.y);
  });

  const spanX = Math.max(2, maxX - minX);
  const spanY = Math.max(2, maxY - minY);

  const marginPx = 88;
  const availW = width - marginPx * 2;
  const availH = height - marginPx * 2;
  const ppm = Math.min(availW / spanX, availH / spanY);

  const planW = spanX * ppm;
  const planH = spanY * ppm;
  const offsetX = (width - planW) / 2 - minX * ppm;
  const offsetY = (height - planH) / 2 - minY * ppm;

  const toX = (mx: number) => offsetX + mx * ppm;
  const toY = (my: number) => offsetY + my * ppm;

  // 3. Subtle architectural drafting grid (1m spacing)
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 1;
  const gridStartX = Math.floor(minX) - 1;
  const gridEndX = Math.ceil(maxX) + 1;
  const gridStartY = Math.floor(minY) - 1;
  const gridEndY = Math.ceil(maxY) + 1;

  for (let gx = gridStartX; gx <= gridEndX; gx++) {
    const px = toX(gx);
    ctx.beginPath();
    ctx.moveTo(px, marginPx * 0.45);
    ctx.lineTo(px, height - marginPx * 0.45);
    ctx.stroke();
  }
  for (let gy = gridStartY; gy <= gridEndY; gy++) {
    const py = toY(gy);
    ctx.beginPath();
    ctx.moveTo(marginPx * 0.45, py);
    ctx.lineTo(width - marginPx * 0.45, py);
    ctx.stroke();
  }

  // 4. Subtle CAD Furniture Silhouettes (anchors exact room functions for Top-Down AI Render)
  furniture.forEach((item) => {
    const cat = getFurnitureCatalogItem(item.catalogId);
    if (cat.modelType === 'wall_art') return;

    const fx = toX(item.position[0]);
    const fy = toY(item.position[2]);
    const wPx = (cat.dimensions.width || 1.0) * (item.scale || 1.0) * ppm;
    const dPx = (cat.dimensions.depth || 0.8) * (item.scale || 1.0) * ppm;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(-item.rotationY);

    ctx.beginPath();
    ctx.roundRect(-wPx / 2, -dPx / 2, wPx, dPx, 5);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#94a3b8';
    ctx.stroke();

    ctx.restore();
  });

  // 5. Structural Walls (Crisp Architectural CAD Weight)
  ctx.lineCap = 'square';
  walls.forEach((w) => {
    const x1 = toX(w.start.x);
    const y1 = toY(w.start.y);
    const x2 = toX(w.end.x);
    const y2 = toY(w.end.y);
    const thickPx = Math.max(5, (w.thickness || 0.18) * ppm);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = thickPx;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });

  // 6. Openings: Door Swing Arcs & Window Double Glass Lines
  openings.forEach((op) => {
    const wall = walls.find((w) => w.id === op.wallId);
    if (!wall) return;

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const wallLen = Math.hypot(dx, dy);
    if (wallLen < 0.05) return;

    const angle = Math.atan2(dy, dx);
    const cx = toX(wall.start.x + dx * op.positionRatio);
    const cy = toY(wall.start.y + dy * op.positionRatio);
    const opW = op.width * ppm;
    const wallThickPx = Math.max(6, (wall.thickness || 0.18) * ppm);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Punch clean white gap in wall
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-opW / 2, -wallThickPx / 2 - 2, opW, wallThickPx + 4);

    if (op.type === 'window') {
      // Architectural double-line window glass
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.strokeRect(-opW / 2, -wallThickPx / 2 + 1, opW, wallThickPx - 2);
      ctx.beginPath();
      ctx.moveTo(-opW / 2, 0);
      ctx.lineTo(opW / 2, 0);
      ctx.stroke();
    } else {
      // Door jambs + 90-degree architectural swing arc + leaf
      const flipDir = op.flip ? -1 : 1;
      const hingeX = -opW / 2;

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hingeX, 0);
      ctx.lineTo(hingeX, flipDir * opW);
      ctx.stroke();

      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      if (flipDir > 0) {
        ctx.arc(hingeX, 0, opW, 0, Math.PI / 2, false);
      } else {
        ctx.arc(hingeX, 0, opW, -Math.PI / 2, 0, false);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  });

  // 7. Room Names & Calculated m² Area Labels
  rooms.forEach((room) => {
    const rx = toX(room.x);
    const ry = toY(room.y);
    const areaSqm = estimateRoomArea(room, walls);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '700 17px ui-sans-serif, system-ui, -apple-system, sans-serif';
    const nameMetrics = ctx.measureText(room.name);
    const pillW = Math.max(96, nameMetrics.width + 26);
    const pillH = 44;

    ctx.beginPath();
    ctx.roundRect(rx - pillW / 2, ry - pillH / 2, pillW, pillH, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#cbd5e1';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.fillText(room.name, rx, ry - 8);

    ctx.font = '600 13px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#0284c7';
    ctx.fillText(`${areaSqm} m²`, rx, ry + 11);

    ctx.restore();
  });

  // 8. Overall Outer Dimensions Caption at Bottom
  ctx.fillStyle = '#64748b';
  ctx.font = '600 14px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${spanX.toFixed(1)} m × ${spanY.toFixed(1)} m`,
    width / 2,
    height - 28
  );

  return canvas.toDataURL('image/jpeg', 0.92);
}
