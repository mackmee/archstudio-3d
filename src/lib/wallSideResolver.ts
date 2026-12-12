import { Point2D, Room, Wall } from '@/types/floorplan';
import { extractClosedRoomPolygons, pointInPolygon } from '@/lib/roomTopology';

export interface ResolvedWallSides {
  leftRoom: Room | null;
  rightRoom: Room | null;
  isExterior: boolean;
  /** Which side is interior if exterior wall ('left' | 'right' | null) */
  interiorSide: 'left' | 'right' | null;
  leftLabel: string;
  rightLabel: string;
  bothLabel: string;
  /** Concise short labels for compact pill buttons */
  leftShortLabel: string;
  rightShortLabel: string;
}

/**
 * Resolves each face of a 3D wall (`left` = +Z local / materialLeftId, `right` = -Z local / materialRightId)
 * into human-friendly, room-aware architectural labels:
 * - Exterior walls: "Ichki tomon (Mehmonxona)" vs "Tashqi tomon (Fasad)"
 * - Interior partition walls: "Mehmonxona tomoni" vs "Yotoqxona tomoni"
 */
export function resolveWallSides(
  wall: Wall,
  rooms: Room[],
  allWalls: Wall[],
  language: 'uz' | 'ru' = 'uz'
): ResolvedWallSides {
  const isRu = language === 'ru';
  const bothLabel = isRu ? 'Обе стороны' : 'Ikkala tomon';

  const dx = wall.end.x - wall.start.x;
  const dy = wall.end.y - wall.start.y;
  const len = Math.hypot(dx, dy);

  if (len < 0.05) {
    return {
      leftRoom: null,
      rightRoom: null,
      isExterior: false,
      interiorSide: null,
      leftLabel: isRu ? 'Внутренняя сторона' : 'Ichki tomon',
      rightLabel: isRu ? 'Наружная сторона' : 'Tashqi tomon',
      bothLabel,
      leftShortLabel: isRu ? 'Внутренняя' : 'Ichki tomon',
      rightShortLabel: isRu ? 'Наружная' : 'Tashqi tomon',
    };
  }

  // Ensure rooms have live polygons for accurate containment tests
  const hasPolys = rooms.some((r) => r.polygon && r.polygon.length >= 3);
  const fallbackPolys = !hasPolys ? extractClosedRoomPolygons(allWalls) : [];

  const roomWithPoly: Array<{ room: Room; polygon: Point2D[] }> = [];
  for (const r of rooms) {
    if (r.polygon && r.polygon.length >= 3) {
      roomWithPoly.push({ room: r, polygon: r.polygon });
    } else {
      const hit = fallbackPolys.find((p) => pointInPolygon({ x: r.x, y: r.y }, p.polygon));
      if (hit) {
        roomWithPoly.push({ room: r, polygon: hit.polygon });
      }
    }
  }

  // Exact 2D normal for WallMesh3D local +Z (`left`) and local -Z (`right`)
  const nx = -dy / len;
  const ny = dx / len;

  const findRoomAtOffset = (sign: 1 | -1): Room | null => {
    const sampleTs = [0.5, 0.28, 0.72];
    const sampleDists = [0.25, 0.45];

    for (const dist of sampleDists) {
      const votes = new Map<string, { room: Room; count: number }>();
      for (const t of sampleTs) {
        const px = wall.start.x + dx * t + sign * nx * dist;
        const py = wall.start.y + dy * t + sign * ny * dist;
        for (const entry of roomWithPoly) {
          if (pointInPolygon({ x: px, y: py }, entry.polygon)) {
            const cur = votes.get(entry.room.id);
            if (cur) cur.count++;
            else votes.set(entry.room.id, { room: entry.room, count: 1 });
          }
        }
      }
      if (votes.size > 0) {
        let best: { room: Room; count: number } | null = null;
        for (const v of votes.values()) {
          if (!best || v.count > best.count) best = v;
        }
        if (best) return best.room;
      }
    }

    // Fallback when floorplan has open walls (no closed polygons yet): check if a room centroid sits cleanly on this side within 2.4m
    if (roomWithPoly.length === 0 && rooms.length > 0) {
      const midX = (wall.start.x + wall.end.x) / 2;
      const midY = (wall.start.y + wall.end.y) / 2;
      let nearest: { room: Room; dist: number } | null = null;
      for (const r of rooms) {
        const vx = r.x - midX;
        const vy = r.y - midY;
        const dot = (vx * nx + vy * ny) * sign;
        if (dot > 0.25) {
          const d = Math.hypot(vx, vy);
          if (d < 2.6 && (!nearest || d < nearest.dist)) {
            nearest = { room: r, dist: d };
          }
        }
      }
      if (nearest) return nearest.room;
    }

    return null;
  };

  const leftRoom = findRoomAtOffset(1);
  const rightRoom = findRoomAtOffset(-1);

  // Case 1: Interior Partition Wall separating 2 distinct rooms
  if (leftRoom && rightRoom && leftRoom.id !== rightRoom.id) {
    return {
      leftRoom,
      rightRoom,
      isExterior: false,
      interiorSide: null,
      leftLabel: isRu ? `Со стороны: ${leftRoom.name}` : `${leftRoom.name} tomoni`,
      rightLabel: isRu ? `Со стороны: ${rightRoom.name}` : `${rightRoom.name} tomoni`,
      bothLabel,
      leftShortLabel: leftRoom.name,
      rightShortLabel: rightRoom.name,
    };
  }

  // Case 2: Exterior Wall — left (+Z) is interior room, right (-Z) is outside facade
  if (leftRoom && !rightRoom) {
    return {
      leftRoom,
      rightRoom: null,
      isExterior: true,
      interiorSide: 'left',
      leftLabel: isRu ? `Внутренняя (${leftRoom.name})` : `Ichki tomon (${leftRoom.name})`,
      rightLabel: isRu ? 'Наружная (Фасад)' : 'Tashqi tomon (Fasad)',
      bothLabel,
      leftShortLabel: isRu ? `Внутр. (${leftRoom.name})` : `Ichki (${leftRoom.name})`,
      rightShortLabel: isRu ? 'Фасад' : 'Tashqi (Fasad)',
    };
  }

  // Case 3: Exterior Wall — right (-Z) is interior room, left (+Z) is outside facade
  if (rightRoom && !leftRoom) {
    return {
      leftRoom: null,
      rightRoom,
      isExterior: true,
      interiorSide: 'right',
      leftLabel: isRu ? 'Наружная (Фасад)' : 'Tashqi tomon (Fasad)',
      rightLabel: isRu ? `Внутренняя (${rightRoom.name})` : `Ichki tomon (${rightRoom.name})`,
      bothLabel,
      leftShortLabel: isRu ? 'Фасад' : 'Tashqi (Fasad)',
      rightShortLabel: isRu ? `Внутр. (${rightRoom.name})` : `Ichki (${rightRoom.name})`,
    };
  }

  // Case 4: Same room on both sides (freestanding island partition) or unclosed perimeter
  const sharedName = leftRoom?.name || rightRoom?.name;
  return {
    leftRoom,
    rightRoom,
    isExterior: false,
    interiorSide: null,
    leftLabel: sharedName
      ? isRu
        ? `Внутренняя 1 (${sharedName})`
        : `Ichki tomon 1 (${sharedName})`
      : isRu
      ? 'Внутренняя сторона'
      : 'Ichki tomon',
    rightLabel: sharedName
      ? isRu
        ? `Внутренняя 2 (${sharedName})`
        : `Ichki tomon 2 (${sharedName})`
      : isRu
      ? 'Наружная сторона'
      : 'Tashqi tomon',
    bothLabel,
    leftShortLabel: isRu ? 'Сторона 1' : 'Ichki 1',
    rightShortLabel: isRu ? 'Сторона 2' : 'Ichki 2',
  };
}
