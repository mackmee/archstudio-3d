import { Opening, Point2D, Room, Wall } from '@/types/floorplan';
import { distance, projectPointOntoSegment } from '@/lib/geometry';
import { getDefaultCeilingModelForRoom } from '@/data/ceilingsCatalog';

export interface DetectedRoomPolygon {
  polygon: Point2D[];
  areaSqm: number;
  centroid: Point2D;
}

/**
 * Detects wet rooms (Bathroom / WC / Shower) where waterproof Kafel or SPC is recommended.
 */
export function isWetRoomName(name: string): boolean {
  const n = (name || '').toLowerCase();
  return (
    n.includes('hammom') ||
    n.includes('sanuzel') ||
    n.includes('hojat') ||
    n.includes('dush') ||
    n.includes('bath') ||
    n.includes('wc') ||
    n.includes('toilet') ||
    n.includes('ванн') ||
    n.includes('сануз') ||
    n.includes('туалет') ||
    n.includes('душ')
  );
}

/**
 * Detects semi-wet / high-traffic zones (Kitchen / Hallway / Entry / Balcony).
 */
export function isSemiWetOrEntryRoomName(name: string): boolean {
  const n = (name || '').toLowerCase();
  return (
    n.includes('oshxon') ||
    n.includes('kitchen') ||
    n.includes('кухн') ||
    n.includes('dahliz') ||
    n.includes('yo‘lak') ||
    n.includes("yo'lak") ||
    n.includes('koridor') ||
    n.includes('hall') ||
    n.includes('entry') ||
    n.includes('коридор') ||
    n.includes('прихож') ||
    n.includes('balkon') ||
    n.includes('terassa') ||
    n.includes('veranda') ||
    n.includes('ayvon') ||
    n.includes('балкон') ||
    n.includes('террас') ||
    n.includes('qozonxon') ||
    n.includes('kateln') ||
    n.includes('котельн')
  );
}

/**
 * Smart per-room default floor material based on room function:
 * - Bathroom / Sanuzel / WC -> Waterproof Matte Travertine Kafel (60x60)
 * - Kitchen / Hallway / Balcony -> Waterproof Carrara Marble Kafel (60x120)
 * - Living / Bedroom / Kids / Office -> Warm Oak Laminate / Parket
 */
export function getDefaultFloorMaterialForRoom(
  roomName: string,
  dryFallbackId = 'floor_natural_oak'
): string {
  if (isWetRoomName(roomName)) {
    return 'tile_travertine_matte_60x60';
  }
  if (isSemiWetOrEntryRoomName(roomName)) {
    return 'tile_carrara_gloss_60x120';
  }
  return dryFallbackId || 'floor_natural_oak';
}

const ROOM_COLOR_PALETTE = [
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
  '#f97316',
  '#60a5fa',
];

/**
 * Standard even-odd ray-casting Point-in-Polygon test (2D meters).
 */
export function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  if (!poly || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Signed area of a simple polygon using the shoelace formula.
 * Positive = CCW in standard Cartesian coordinates.
 */
export function polygonSignedArea(poly: Point2D[]): number {
  if (!poly || poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/**
 * Computes a guaranteed-interior centroid for any simple polygon (including concave L/C shapes).
 */
export function polygonInteriorCentroid(poly: Point2D[]): Point2D {
  if (!poly || poly.length === 0) return { x: 0, y: 0 };
  if (poly.length < 3) return { x: poly[0].x, y: poly[0].y };

  // 1. Standard shoelace area centroid
  let a2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const cross = p1.x * p2.y - p2.x * p1.y;
    a2 += cross;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
  }

  if (Math.abs(a2) > 1e-6) {
    const raw = { x: cx / (3 * a2), y: cy / (3 * a2) };
    if (pointInPolygon(raw, poly)) {
      return { x: Number(raw.x.toFixed(3)), y: Number(raw.y.toFixed(3)) };
    }
  }

  // 2. Concave fallback: scanline widest interior horizontal chord
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  let bestPoint: Point2D = { x: poly[0].x, y: poly[0].y };
  let bestSpan = -1;
  const rows = 15;
  for (let r = 1; r <= rows; r++) {
    const y = minY + ((maxY - minY) * r) / (rows + 1);
    const xs: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        const t = (y - a.y) / (b.y - a.y);
        xs.push(a.x + t * (b.x - a.x));
      }
    }
    xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const span = xs[k + 1] - xs[k];
      if (span > bestSpan) {
        bestSpan = span;
        bestPoint = { x: (xs[k] + xs[k + 1]) / 2, y };
      }
    }
  }

  return { x: Number(bestPoint.x.toFixed(3)), y: Number(bestPoint.y.toFixed(3)) };
}

interface RawSegment {
  a: Point2D;
  b: Point2D;
}

function segmentIntersection(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D
): { pt: Point2D; t: number; u: number } | null {
  const denom = (a2.x - a1.x) * (b2.y - b1.y) - (a2.y - a1.y) * (b2.x - b1.x);
  if (Math.abs(denom) < 1e-8) return null;
  const t = ((b1.x - a1.x) * (b2.y - b1.y) - (b1.y - a1.y) * (b2.x - b1.x)) / denom;
  const u = ((b1.x - a1.x) * (a2.y - a1.y) - (b1.y - a1.y) * (a2.x - a1.x)) / denom;
  return {
    pt: { x: a1.x + t * (a2.x - a1.x), y: a1.y + t * (a2.y - a1.y) },
    t,
    u,
  };
}

/**
 * Planar-graph minimum-cycle face detector:
 * 1. Snaps near-coincident wall endpoints (<= 0.15m).
 * 2. Splits all T-junctions & X-crossings into clean planar edges.
 * 3. Prunes dangling degree-1 wall spurs so cycles remain clean simple polygons.
 * 4. Extracts all minimal interior closed faces (excluding outer building shell)
 *    with area >= 1.0 m².
 */
export function extractClosedRoomPolygons(
  walls: Wall[],
  snapTol = 0.15
): DetectedRoomPolygon[] {
  if (!walls || walls.length < 3) return [];

  // 1. Clone valid segments
  const segs: RawSegment[] = walls
    .filter((w) => distance(w.start, w.end) >= 0.08)
    .map((w) => ({
      a: { x: w.start.x, y: w.start.y },
      b: { x: w.end.x, y: w.end.y },
    }));

  if (segs.length < 3) return [];

  // 2. Cluster / snap close endpoints
  const allPts: Point2D[] = [];
  segs.forEach((s) => {
    allPts.push(s.a, s.b);
  });

  const clusters: { x: number; y: number; members: Point2D[] }[] = [];
  for (const pt of allPts) {
    let found = null;
    for (const c of clusters) {
      if (Math.hypot(pt.x - c.x, pt.y - c.y) <= snapTol) {
        found = c;
        break;
      }
    }
    if (found) {
      found.members.push(pt);
      const n = found.members.length;
      found.x = found.members.reduce((acc, m) => acc + m.x, 0) / n;
      found.y = found.members.reduce((acc, m) => acc + m.y, 0) / n;
    } else {
      clusters.push({ x: pt.x, y: pt.y, members: [pt] });
    }
  }
  for (const c of clusters) {
    const rx = Number(c.x.toFixed(3));
    const ry = Number(c.y.toFixed(3));
    for (const m of c.members) {
      m.x = rx;
      m.y = ry;
    }
  }

  // 3. Collect all split points along each segment (T-junctions + X-crossings)
  const splitParams: number[][] = segs.map(() => [0, 1]);

  for (let i = 0; i < segs.length; i++) {
    const si = segs[i];
    const lenI = distance(si.a, si.b);
    if (lenI < 0.05) continue;

    for (let j = 0; j < segs.length; j++) {
      if (i === j) continue;
      const sj = segs[j];

      // T-junction: endpoints of sj landing on interior of si
      for (const ep of [sj.a, sj.b]) {
        const proj = projectPointOntoSegment(ep, si.a, si.b);
        if (proj.distance <= snapTol && proj.ratio > 0.02 && proj.ratio < 0.98) {
          splitParams[i].push(proj.ratio);
        }
      }

      // X-crossing (only test i < j)
      if (i < j) {
        const inter = segmentIntersection(si.a, si.b, sj.a, sj.b);
        if (inter && inter.t > 0.02 && inter.t < 0.98 && inter.u > 0.02 && inter.u < 0.98) {
          splitParams[i].push(inter.t);
          splitParams[j].push(inter.u);
        }
      }
    }
  }

  // Build canonical vertex list + undirected edges
  const vertices: Point2D[] = [];
  const getVertexId = (pt: Point2D): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (Math.hypot(vertices[i].x - pt.x, vertices[i].y - pt.y) <= snapTol * 0.85) {
        return i;
      }
    }
    vertices.push({ x: Number(pt.x.toFixed(3)), y: Number(pt.y.toFixed(3)) });
    return vertices.length - 1;
  };

  const edgeSet = new Set<string>();
  const undirectedEdges: Array<[number, number]> = [];

  for (let i = 0; i < segs.length; i++) {
    const si = segs[i];
    const ts = splitParams[i]
      .slice()
      .sort((a, b) => a - b)
      .filter((t, idx, arr) => idx === 0 || t - arr[idx - 1] > 0.01);

    for (let k = 0; k + 1 < ts.length; k++) {
      const t0 = ts[k];
      const t1 = ts[k + 1];
      const p0: Point2D = {
        x: si.a.x + (si.b.x - si.a.x) * t0,
        y: si.a.y + (si.b.y - si.a.y) * t0,
      };
      const p1: Point2D = {
        x: si.a.x + (si.b.x - si.a.x) * t1,
        y: si.a.y + (si.b.y - si.a.y) * t1,
      };
      const u = getVertexId(p0);
      const v = getVertexId(p1);
      if (u === v) continue;
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        undirectedEdges.push([u, v]);
      }
    }
  }

  // 4. Iteratively prune dangling degree-1 vertices (open wall spurs)
  const adj = new Map<number, Set<number>>();
  for (const [u, v] of undirectedEdges) {
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u)!.add(v);
    adj.get(v)!.add(u);
  }

  let pruned = true;
  while (pruned) {
    pruned = false;
    for (const [v, nbrs] of adj.entries()) {
      if (nbrs.size === 1) {
        const onlyNbr = Array.from(nbrs)[0];
        adj.get(onlyNbr)?.delete(v);
        nbrs.clear();
        pruned = true;
      }
    }
  }

  // 5. Sort outgoing neighbors at each vertex by polar angle (CCW)
  const sortedNbrs = new Map<number, number[]>();
  for (const [u, nbrs] of adj.entries()) {
    if (nbrs.size < 2) continue;
    const pu = vertices[u];
    const list = Array.from(nbrs).sort((a, b) => {
      const angA = Math.atan2(vertices[a].y - pu.y, vertices[a].x - pu.x);
      const angB = Math.atan2(vertices[b].y - pu.y, vertices[b].x - pu.x);
      return angA - angB;
    });
    sortedNbrs.set(u, list);
  }

  // 6. Half-edge minimum-cycle face traversal
  const visitedHalfEdges = new Set<string>();
  const rawFaces: Array<{ polygon: Point2D[]; signedArea: number }> = [];

  for (const [u, nbrs] of sortedNbrs.entries()) {
    for (const v of nbrs) {
      const startKey = `${u}->${v}`;
      if (visitedHalfEdges.has(startKey)) continue;

      const cycleVerts: number[] = [];
      let curU = u;
      let curV = v;
      let guard = 0;

      while (guard < 256) {
        guard++;
        const heKey = `${curU}->${curV}`;
        if (visitedHalfEdges.has(heKey)) break;
        visitedHalfEdges.add(heKey);
        cycleVerts.push(curU);

        const nextList = sortedNbrs.get(curV);
        if (!nextList || nextList.length < 2) {
          cycleVerts.length = 0;
          break;
        }
        const backIdx = nextList.indexOf(curU);
        if (backIdx === -1) {
          cycleVerts.length = 0;
          break;
        }
        // Take previous neighbor in CCW order => traces minimal interior faces with positive area
        const nextW = nextList[(backIdx - 1 + nextList.length) % nextList.length];
        curU = curV;
        curV = nextW;

        if (curU === u && curV === v) {
          break;
        }
      }

      if (cycleVerts.length >= 3 && curU === u && curV === v) {
        const poly = cycleVerts.map((vid) => ({ ...vertices[vid] }));
        const signed = polygonSignedArea(poly);
        rawFaces.push({ polygon: poly, signedArea: signed });
      }
    }
  }

  // Keep minimal interior faces (positive signed area >= 1.0 m²)
  const positiveFaces = rawFaces
    .filter((f) => f.signedArea >= 1.0)
    .map((f) => ({
      polygon: f.polygon,
      areaSqm: Number(f.signedArea.toFixed(2)),
      centroid: polygonInteriorCentroid(f.polygon),
    }));

  // Deduplicate any identical cycles (same rounded centroid & area)
  const unique: DetectedRoomPolygon[] = [];
  for (const face of positiveFaces) {
    const dup = unique.some(
      (u) =>
        Math.abs(u.areaSqm - face.areaSqm) < 0.08 &&
        Math.hypot(u.centroid.x - face.centroid.x, u.centroid.y - face.centroid.y) < 0.2
    );
    if (!dup) unique.push(face);
  }

  return unique;
}

/**
 * Estimates overlap area between two polygons using fast interior grid sampling.
 */
function estimatePolygonOverlap(polyA: Point2D[], polyB: Point2D[]): number {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const p of polyA) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 0.05 || h < 0.05) return 0;

  const steps = 8;
  let hits = 0;
  for (let ix = 0; ix < steps; ix++) {
    const x = minX + ((ix + 0.5) / steps) * w;
    for (let iy = 0; iy < steps; iy++) {
      const y = minY + ((iy + 0.5) / steps) * h;
      const pt = { x, y };
      if (pointInPolygon(pt, polyA) && pointInPolygon(pt, polyB)) {
        hits++;
      }
    }
  }
  return (hits / (steps * steps)) * (w * h);
}

/**
 * Dynamically recomputes `rooms[]` from current `walls[]` while preserving
 * room names, colors, and floor/ceiling finishes across merges, resizes, and splits.
 */
export function recomputeRoomsFromWalls(
  walls: Wall[],
  previousRooms: Room[],
  language: 'uz' | 'ru' = 'uz'
): Room[] {
  if (!walls || walls.length === 0) return [];

  const detected = extractClosedRoomPolygons(walls);
  if (detected.length === 0) {
    // User may still be halfway through drawing an open wall chain; preserve existing manual rooms
    return previousRooms;
  }

  // Score every (detectedIdx, prevRoomIdx) pair
  interface MatchCandidate {
    detIdx: number;
    prevIdx: number;
    score: number;
  }
  const candidates: MatchCandidate[] = [];

  detected.forEach((det, detIdx) => {
    previousRooms.forEach((prev, prevIdx) => {
      let score = 0;
      const prevCenterInside = pointInPolygon({ x: prev.x, y: prev.y }, det.polygon);

      if (prev.polygon && prev.polygon.length >= 3) {
        const overlap = estimatePolygonOverlap(det.polygon, prev.polygon);
        if (overlap > 0.15) {
          // Prefer largest overlapping previous room (crucial when merging 2 rooms!)
          score += overlap * 10;
        }
      }

      if (prevCenterInside) {
        // Bonus weighted by previous room area so the larger room wins when merging 2 rooms
        score += 50 + (prev.areaSqm || 4) * 2;
      } else {
        const dist = Math.hypot(det.centroid.x - prev.x, det.centroid.y - prev.y);
        if (dist < 1.8) {
          score += Math.max(0, 12 - dist * 6);
        }
      }

      if (score > 0.5) {
        candidates.push({ detIdx, prevIdx, score });
      }
    });
  });

  candidates.sort((a, b) => b.score - a.score);

  const assignedDet = new Map<number, Room>();
  const usedPrev = new Set<number>();

  for (const c of candidates) {
    if (assignedDet.has(c.detIdx) || usedPrev.has(c.prevIdx)) continue;
    const prev = previousRooms[c.prevIdx];
    const det = detected[c.detIdx];
    usedPrev.add(c.prevIdx);

    assignedDet.set(c.detIdx, {
      ...prev,
      x: det.centroid.x,
      y: det.centroid.y,
      polygon: det.polygon,
      areaSqm: det.areaSqm,
      floorMaterialId: prev.floorMaterialId || getDefaultFloorMaterialForRoom(prev.name),
    });
  }

  // Build final rooms array (assign clean auto-names for newly split/created rooms)
  let newRoomCounter = 1;
  const result: Room[] = detected.map((det, detIdx) => {
    const matched = assignedDet.get(detIdx);
    if (matched) return matched;

    const autoName =
      language === 'ru'
        ? `Новая комната ${newRoomCounter}`
        : `Yangi xona ${newRoomCounter}`;
    newRoomCounter++;

    return {
      id: `room_auto_${Math.round(det.centroid.x * 10)}_${Math.round(det.centroid.y * 10)}_${detIdx}`,
      name: autoName,
      x: det.centroid.x,
      y: det.centroid.y,
      color: ROOM_COLOR_PALETTE[(detIdx + previousRooms.length) % ROOM_COLOR_PALETTE.length],
      polygon: det.polygon,
      areaSqm: det.areaSqm,
      floorMaterialId: getDefaultFloorMaterialForRoom(autoName),
      ceilingModelId: getDefaultCeilingModelForRoom(autoName),
      ceilingLedColor: 'warm',
    };
  });

  return result;
}

/**
 * Finds all wall segments whose interior face (+Z left or -Z right) borders a given room polygon.
 * Guarantees "Shu xonaga qo‘llash" NEVER paints exterior facades or neighboring rooms!
 */
export function getRoomInteriorWallFaces(
  room: Room,
  walls: Wall[]
): Array<{ wallId: string; inwardSide: 'left' | 'right' }> {
  let poly = room.polygon;
  if (!poly || poly.length < 3) {
    const detected = extractClosedRoomPolygons(walls);
    const containing = detected.find((d) => pointInPolygon({ x: room.x, y: room.y }, d.polygon));
    poly = containing?.polygon;
  }

  if (!poly || poly.length < 3) return [];

  const results: Array<{ wallId: string; inwardSide: 'left' | 'right' }> = [];

  for (const wall of walls) {
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.08) continue;

    // Exact 2D normal for WallMesh3D Side A (+Z local -> left) and Side B (-Z local -> right)
    const nxLeft = -dy / len;
    const nyLeft = dx / len;

    // Sample 3 positions along the wall to support long merged or shared walls
    const offsets = [0.22, 0.35];
    let leftHits = 0;
    let rightHits = 0;

    for (const t of [0.25, 0.5, 0.75]) {
      const px = wall.start.x + dx * t;
      const py = wall.start.y + dy * t;
      for (const off of offsets) {
        if (pointInPolygon({ x: px + nxLeft * off, y: py + nyLeft * off }, poly)) {
          leftHits++;
        }
        if (pointInPolygon({ x: px - nxLeft * off, y: py - nyLeft * off }, poly)) {
          rightHits++;
        }
      }
    }

    if (leftHits > 0 && leftHits >= rightHits) {
      results.push({ wallId: wall.id, inwardSide: 'left' });
    } else if (rightHits > 0 && rightHits > leftHits) {
      results.push({ wallId: wall.id, inwardSide: 'right' });
    }
  }

  return results;
}

/**
 * Ensures every room has its closed polygon, areaSqm, and a smart default floorMaterialId
 * without ever overwriting existing user-chosen room floors.
 */
export function hydrateRoomsFloorTopology(
  walls: Wall[],
  rooms: Room[],
  dryFallbackId = 'floor_natural_oak'
): Room[] {
  if (!walls || walls.length < 3) {
    return rooms.map((r) => ({
      ...r,
      floorMaterialId: r.floorMaterialId || getDefaultFloorMaterialForRoom(r.name, dryFallbackId),
    }));
  }

  const detected = extractClosedRoomPolygons(walls);
  if (detected.length === 0) {
    return rooms.map((r) => ({
      ...r,
      floorMaterialId: r.floorMaterialId || getDefaultFloorMaterialForRoom(r.name, dryFallbackId),
    }));
  }

  if (rooms.length === 0) {
    return recomputeRoomsFromWalls(walls, []);
  }

  const usedDet = new Set<number>();
  return rooms.map((r) => {
    let poly = r.polygon && r.polygon.length >= 3 ? r.polygon : undefined;
    let areaSqm = r.areaSqm;

    if (!poly) {
      let bestIdx = -1;
      let bestScore = -Infinity;
      detected.forEach((det, idx) => {
        if (usedDet.has(idx)) return;
        const inside = pointInPolygon({ x: r.x, y: r.y }, det.polygon);
        const dist = Math.hypot(det.centroid.x - r.x, det.centroid.y - r.y);
        const score = (inside ? 100 : 0) - dist * 5;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      });
      if (bestIdx >= 0 && bestScore > -15) {
        usedDet.add(bestIdx);
        poly = detected[bestIdx].polygon;
        areaSqm = detected[bestIdx].areaSqm;
      }
    }

    return {
      ...r,
      polygon: poly,
      areaSqm: areaSqm ?? (poly ? Number(Math.abs(polygonSignedArea(poly)).toFixed(2)) : r.areaSqm),
      floorMaterialId: r.floorMaterialId || getDefaultFloorMaterialForRoom(r.name, dryFallbackId),
      ceilingModelId: r.ceilingModelId || getDefaultCeilingModelForRoom(r.name),
      ceilingLedColor: r.ceilingLedColor || 'warm',
    };
  });
}

export interface DoorThresholdTransition {
  openingId: string;
  centerX: number;
  centerZ: number;
  width: number;
  angleRad: number;
  roomAId: string;
  roomBId: string;
  materialAId: string;
  materialBId: string;
}

/**
 * Finds all interior doors separating two rooms with different floor materials
 * so both 3D rendering and Smeta can place/count exact transition strips (Porojek).
 */
export function findDoorThresholdTransitions(
  walls: Wall[],
  openings: Opening[],
  rooms: Room[],
  fallbackFloorId = 'floor_natural_oak'
): DoorThresholdTransition[] {
  if (!walls.length || !openings.length || rooms.length < 2) return [];

  const hydratedRooms = hydrateRoomsFloorTopology(walls, rooms, fallbackFloorId);
  const roomsWithPoly = hydratedRooms.filter((r) => r.polygon && r.polygon.length >= 3);
  if (roomsWithPoly.length < 2) return [];

  const wallMap = new Map(walls.map((w) => [w.id, w]));
  const transitions: DoorThresholdTransition[] = [];

  for (const op of openings) {
    if (op.type !== 'door') continue;
    const wall = wallMap.get(op.wallId);
    if (!wall) continue;

    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.2) continue;

    const cx = wall.start.x + dx * op.positionRatio;
    const cy = wall.start.y + dy * op.positionRatio;
    const nx = -dy / len;
    const ny = dx / len;
    const probeDist = Math.max(0.28, (wall.thickness || 0.15) * 0.5 + 0.22);

    const ptA = { x: cx + nx * probeDist, y: cy + ny * probeDist };
    const ptB = { x: cx - nx * probeDist, y: cy - ny * probeDist };

    const roomA = roomsWithPoly.find((r) => pointInPolygon(ptA, r.polygon!));
    const roomB = roomsWithPoly.find((r) => pointInPolygon(ptB, r.polygon!));

    if (!roomA || !roomB || roomA.id === roomB.id) continue;

    const matA = roomA.floorMaterialId || fallbackFloorId;
    const matB = roomB.floorMaterialId || fallbackFloorId;
    if (matA !== matB) {
      transitions.push({
        openingId: op.id,
        centerX: cx,
        centerZ: cy,
        width: op.width,
        angleRad: Math.atan2(dy, dx),
        roomAId: roomA.id,
        roomBId: roomB.id,
        materialAId: matA,
        materialBId: matB,
      });
    }
  }

  return transitions;
}
