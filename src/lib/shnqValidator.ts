import { Wall, Opening, Room, BimWallSystem } from '@/types/floorplan';
import { classifyExteriorWalls } from '@/lib/revitSrnEngine';
import { distance } from '@/lib/geometry';

export type ShnqCheckStatus = 'pass' | 'warning' | 'fail';
export type ShnqCategory = 'room_area' | 'ceiling' | 'seismic_wall' | 'daylighting';

export interface ShnqCheckItem {
  id: string;
  category: ShnqCategory;
  clause: string; // e.g., "SHNQ 2.08.01-24 · 5.4-band"
  status: ShnqCheckStatus;
  titleUz: string;
  titleRu: string;
  homeownerMsgUz: string;
  homeownerMsgRu: string;
  measuredUz: string;
  measuredRu: string;
  requiredUz: string;
  requiredRu: string;
  recommendationUz?: string;
  recommendationRu?: string;
  autoFixable?: boolean;
}

export interface ShnqAuditReport {
  score: number; // 0 to 100
  passedCount: number;
  warningCount: number;
  failCount: number;
  totalCount: number;
  canAutoFix: boolean;
  checks: ShnqCheckItem[];
}

interface RoomGeometryMetrics {
  room: Room;
  widthM: number;
  depthM: number;
  areaSqm: number;
  minDimensionM: number;
  enclosingWallIds: Set<string>;
  windowAreaSqm: number;
}

type RoomRole =
  | 'living'
  | 'master_bedroom'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'hallway'
  | 'auxiliary';

function detectRoomRole(name: string): RoomRole {
  const n = name.toLowerCase();
  if (
    n.includes('mehmon') ||
    n.includes('zal') ||
    n.includes('living') ||
    n.includes('гостин') ||
    n.includes('зал') ||
    n.includes('студ') ||
    n.includes('studi')
  ) {
    return 'living';
  }
  if (
    n.includes('ota-ona') ||
    n.includes('master') ||
    n.includes('хозяй') ||
    n.includes('мастер')
  ) {
    return 'master_bedroom';
  }
  if (
    n.includes('yotoq') ||
    n.includes('bolalar') ||
    n.includes('bed') ||
    n.includes('спаль') ||
    n.includes('детск')
  ) {
    return 'bedroom';
  }
  if (n.includes('oshxon') || n.includes('kitchen') || n.includes('кухн')) {
    return 'kitchen';
  }
  if (
    n.includes('hammom') ||
    n.includes('sanuzel') ||
    n.includes('hojat') ||
    n.includes('bath') ||
    n.includes('wc') ||
    n.includes('ванн') ||
    n.includes('сануз')
  ) {
    return 'bathroom';
  }
  if (
    n.includes('dahliz') ||
    n.includes('yo‘lak') ||
    n.includes('yo\'lak') ||
    n.includes('hol') ||
    n.includes('hall') ||
    n.includes('corridor') ||
    n.includes('tambur') ||
    n.includes('коридор') ||
    n.includes('холл') ||
    n.includes('прихож')
  ) {
    return 'hallway';
  }
  return 'auxiliary';
}

/**
 * Casts 4 axis-aligned rays from (rx, ry) to find nearest enclosing wall distances & wall IDs.
 */
function measureRoomFromWalls(
  room: Room,
  walls: Wall[],
  openings: Opening[]
): RoomGeometryMetrics {
  let distLeft = Infinity;
  let distRight = Infinity;
  let distUp = Infinity;
  let distDown = Infinity;

  let wallLeftId: string | null = null;
  let wallRightId: string | null = null;
  let wallUpId: string | null = null;
  let wallDownId: string | null = null;

  for (const w of walls) {
    const x1 = w.start.x;
    const y1 = w.start.y;
    const x2 = w.end.x;
    const y2 = w.end.y;

    // Horizontal ray intersection (y = room.y)
    if ((y1 <= room.y && y2 >= room.y) || (y2 <= room.y && y1 >= room.y)) {
      if (Math.abs(y2 - y1) > 1e-4) {
        const t = (room.y - y1) / (y2 - y1);
        const ix = x1 + t * (x2 - x1);
        const dx = ix - room.x;
        if (dx > 0.05 && dx < distRight) {
          distRight = dx;
          wallRightId = w.id;
        } else if (dx < -0.05 && -dx < distLeft) {
          distLeft = -dx;
          wallLeftId = w.id;
        }
      }
    }

    // Vertical ray intersection (x = room.x)
    if ((x1 <= room.x && x2 >= room.x) || (x2 <= room.x && x1 >= room.x)) {
      if (Math.abs(x2 - x1) > 1e-4) {
        const t = (room.x - x1) / (x2 - x1);
        const iy = y1 + t * (y2 - y1);
        const dy = iy - room.y;
        if (dy > 0.05 && dy < distDown) {
          distDown = dy;
          wallDownId = w.id;
        } else if (dy < -0.05 && -dy < distUp) {
          distUp = -dy;
          wallUpId = w.id;
        }
      }
    }
  }

  const widthM =
    isFinite(distLeft) && isFinite(distRight)
      ? Math.max(0.8, Number((distLeft + distRight).toFixed(2)))
      : 3.6;
  const depthM =
    isFinite(distUp) && isFinite(distDown)
      ? Math.max(0.8, Number((distUp + distDown).toFixed(2)))
      : 3.4;

  const minX = isFinite(distLeft) ? room.x - distLeft - 0.3 : room.x - widthM / 2;
  const maxX = isFinite(distRight) ? room.x + distRight + 0.3 : room.x + widthM / 2;
  const minY = isFinite(distUp) ? room.y - distUp - 0.3 : room.y - depthM / 2;
  const maxY = isFinite(distDown) ? room.y + distDown + 0.3 : room.y + depthM / 2;

  const enclosingWallIds = new Set<string>();
  if (wallLeftId) enclosingWallIds.add(wallLeftId);
  if (wallRightId) enclosingWallIds.add(wallRightId);
  if (wallUpId) enclosingWallIds.add(wallUpId);
  if (wallDownId) enclosingWallIds.add(wallDownId);

  // Also include any split wall segment lying along the room's bounding box boundary
  for (const w of walls) {
    const midX = (w.start.x + w.end.x) / 2;
    const midY = (w.start.y + w.end.y) / 2;
    if (midX >= minX && midX <= maxX && midY >= minY && midY <= maxY) {
      const wLen = distance(w.start, w.end);
      if (wLen >= 0.3) {
        enclosingWallIds.add(w.id);
      }
    }
  }

  // Sum window area on enclosing walls whose opening center falls within this room's span
  let windowAreaSqm = 0;
  for (const op of openings) {
    if (op.type !== 'window') continue;
    const w = walls.find((wl) => wl.id === op.wallId);
    if (!w || !enclosingWallIds.has(w.id)) continue;
    const ox = w.start.x + (w.end.x - w.start.x) * op.positionRatio;
    const oy = w.start.y + (w.end.y - w.start.y) * op.positionRatio;
    if (ox >= minX - 0.2 && ox <= maxX + 0.2 && oy >= minY - 0.2 && oy <= maxY + 0.2) {
      windowAreaSqm += op.width * op.height;
    }
  }

  const areaSqm = Number((widthM * depthM).toFixed(1));
  return {
    room,
    widthM,
    depthM,
    areaSqm,
    minDimensionM: Math.min(widthM, depthM),
    enclosingWallIds,
    windowAreaSqm: Number(windowAreaSqm.toFixed(2)),
  };
}

/**
 * Audits a floorplan against official Uzbekistan standards:
 * - SHNQ 2.08.01-24 (Residential Buildings: room areas, hallway width, ceiling height, seismic walls)
 * - SHNQ 2.01.05-24 (Natural Daylighting Ratio >= 1:8 / 12.5% in habitable rooms & kitchen)
 */
export function auditFloorplanShnq(params: {
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  ceilingHeight: number;
  wallSystem: BimWallSystem;
}): ShnqAuditReport {
  const { walls, openings, rooms, ceilingHeight, wallSystem } = params;
  const checks: ShnqCheckItem[] = [];

  // -------------------------------------------------------------------------
  // 1. CEILING HEIGHT CHECK (SHNQ 2.08.01-24 · 5.8-band)
  // -------------------------------------------------------------------------
  if (ceilingHeight >= 2.7) {
    checks.push({
      id: 'shnq_ceiling_height',
      category: 'ceiling',
      clause: 'SHNQ 2.08.01-24 · 5.8-band',
      status: 'pass',
      titleUz: 'Xonalar shift balandligi (toza balandlik)',
      titleRu: 'Высота потолков в свету',
      homeownerMsgUz: `Shift balandligi standartga mos (${ceilingHeight.toFixed(2)} m)`,
      homeownerMsgRu: `Высота потолков комфортная (${ceilingHeight.toFixed(2)} м)`,
      measuredUz: `${ceilingHeight.toFixed(2)} m`,
      measuredRu: `${ceilingHeight.toFixed(2)} м`,
      requiredUz: '≥ 2.70 m',
      requiredRu: '≥ 2.70 м',
    });
  } else {
    const isCritical = ceilingHeight < 2.5;
    checks.push({
      id: 'shnq_ceiling_height',
      category: 'ceiling',
      clause: 'SHNQ 2.08.01-24 · 5.8-band',
      status: isCritical ? 'fail' : 'warning',
      titleUz: 'Xonalar shift balandligi me’yordan past',
      titleRu: 'Высота потолков ниже нормы',
      homeownerMsgUz: `Shift biroz past (${ceilingHeight.toFixed(2)} m) — 2.80 m qilib ko‘tarish qulay`,
      homeownerMsgRu: `Потолки низковаты (${ceilingHeight.toFixed(2)} м) — лучше поднять до 2.80 м`,
      measuredUz: `${ceilingHeight.toFixed(2)} m`,
      measuredRu: `${ceilingHeight.toFixed(2)} м`,
      requiredUz: '≥ 2.70 m (min 2.50 m)',
      requiredRu: '≥ 2.70 м (мин 2.50 м)',
      recommendationUz: 'Avto-tuzatish orqali shift balandligini 2.80 m ga ko‘taring.',
      recommendationRu: 'Поднимите высоту потолка до 2.80 м (доступно авто-исправление).',
      autoFixable: true,
    });
  }

  // -------------------------------------------------------------------------
  // 2. SEISMIC EXTERIOR WALL THICKNESS CHECK (SHNQ 2.08.01-24 / 2.01.03-19)
  // -------------------------------------------------------------------------
  const exteriorWallIds = classifyExteriorWalls(walls, openings);
  const extWalls = walls.filter((w) => exteriorWallIds.has(w.id));
  const recommendedExtThick = wallSystem === 'brick_380' ? 0.38 : 0.3;

  if (extWalls.length > 0) {
    const minExtThickness = Math.min(...extWalls.map((w) => w.thickness));
    if (minExtThickness >= recommendedExtThick - 0.01) {
      checks.push({
        id: 'shnq_seismic_walls',
        category: 'seismic_wall',
        clause: 'SHNQ 2.08.01-24 · Seysmik devor',
        status: 'pass',
        titleUz: 'Tashqi yuk ko‘taruvchi devor qalinligi',
        titleRu: 'Толщина наружных несущих стен',
        homeownerMsgUz: `Tashqi devorlar mustahkam va issiq saqlaydi (${Math.round(
          minExtThickness * 1000
        )} mm)`,
        homeownerMsgRu: `Наружные стены прочные и тёплые (${Math.round(
          minExtThickness * 1000
        )} мм)`,
        measuredUz: `${Math.round(minExtThickness * 1000)} mm`,
        measuredRu: `${Math.round(minExtThickness * 1000)} мм`,
        requiredUz: `≥ ${Math.round(recommendedExtThick * 1000)} mm`,
        requiredRu: `≥ ${Math.round(recommendedExtThick * 1000)} мм`,
      });
    } else if (minExtThickness >= 0.25) {
      checks.push({
        id: 'shnq_seismic_walls',
        category: 'seismic_wall',
        clause: 'SHNQ 2.08.01-24 · Seysmik zona',
        status: 'warning',
        titleUz: 'Tashqi devor qalinligi seysmik tavsiyadan yupqa',
        titleRu: 'Толщина наружных стен меньше сейсмической рекомендации',
        homeownerMsgUz: `Tashqi devorlar biroz yupqa (${Math.round(
          minExtThickness * 1000
        )} mm) — ${Math.round(recommendedExtThick * 1000)} mm qilish tavsiya etiladi`,
        homeownerMsgRu: `Наружные стены тонковаты (${Math.round(
          minExtThickness * 1000
        )} мм) — лучше усилить до ${Math.round(recommendedExtThick * 1000)} мм`,
        measuredUz: `${Math.round(minExtThickness * 1000)} mm`,
        measuredRu: `${Math.round(minExtThickness * 1000)} мм`,
        requiredUz: `${Math.round(recommendedExtThick * 1000)} mm (${
          wallSystem === 'brick_380' ? 'G‘isht' : 'Gazoblok'
        })`,
        requiredRu: `${Math.round(recommendedExtThick * 1000)} мм (${
          wallSystem === 'brick_380' ? 'Кирпич' : 'Газоблок'
        })`,
        recommendationUz: `Seysmik hudud uchun tashqi devorlarni ${Math.round(
          recommendedExtThick * 1000
        )} mm ga yetkazish tavsiya etiladi.`,
        recommendationRu: `Для сейсмических зон рекомендуется толщина наружных стен ${Math.round(
          recommendedExtThick * 1000
        )} мм.`,
        autoFixable: true,
      });
    } else {
      checks.push({
        id: 'shnq_seismic_walls',
        category: 'seismic_wall',
        clause: 'SHNQ 2.08.01-24 · Seysmik devor',
        status: 'fail',
        titleUz: 'Tashqi devor qalinligi minimal 250 mm dan kam',
        titleRu: 'Толщина наружных стен меньше минимума 250 мм',
        homeownerMsgUz: `Tashqi devorlar juda yupqa (${Math.round(
          minExtThickness * 1000
        )} mm) — mustahkamlash kerak (${Math.round(recommendedExtThick * 1000)} mm)`,
        homeownerMsgRu: `Наружные стены слишком тонкие (${Math.round(
          minExtThickness * 1000
        )} мм) — нужно усилить до ${Math.round(recommendedExtThick * 1000)} мм`,
        measuredUz: `${Math.round(minExtThickness * 1000)} mm`,
        measuredRu: `${Math.round(minExtThickness * 1000)} мм`,
        requiredUz: `≥ 250 mm (tavsiya: ${Math.round(recommendedExtThick * 1000)} mm)`,
        requiredRu: `≥ 250 мм (рек.: ${Math.round(recommendedExtThick * 1000)} мм)`,
        recommendationUz: `Avto-tuzatish orqali tashqi devor qalinligini ${Math.round(
          recommendedExtThick * 1000
        )} mm qiling.`,
        recommendationRu: `Увеличьте толщину наружных стен до ${Math.round(
          recommendedExtThick * 1000
        )} мм (авто-исправление).`,
        autoFixable: true,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 3. ROOM AREAS, DIMENSIONS & NATURAL DAYLIGHTING (SHNQ 2.08.01-24 & 2.01.05-24)
  // -------------------------------------------------------------------------
  for (const room of rooms) {
    const role = detectRoomRole(room.name);
    if (role === 'auxiliary') continue;

    const metrics = measureRoomFromWalls(room, walls, openings);

    // 3A. Room Area / Hallway Width Check
    if (role === 'hallway') {
      const passWidth = metrics.minDimensionM >= 1.4;
      checks.push({
        id: `shnq_hall_${room.id}`,
        category: 'room_area',
        clause: 'SHNQ 2.08.01-24 · 5.4-band',
        status: passWidth ? 'pass' : metrics.minDimensionM >= 1.15 ? 'warning' : 'fail',
        titleUz: `${room.name} — yo‘lak eni`,
        titleRu: `${room.name} — ширина прохода`,
        homeownerMsgUz: passWidth
          ? `${room.name} kengligi qulay (${metrics.minDimensionM.toFixed(2)} m)`
          : `${room.name} biroz tor (${metrics.minDimensionM.toFixed(2)} m) — kamida 1.40 m bo‘lishi qulay`,
        homeownerMsgRu: passWidth
          ? `${room.name}: удобная ширина прохода (${metrics.minDimensionM.toFixed(2)} м)`
          : `${room.name}: проход узковат (${metrics.minDimensionM.toFixed(2)} м) — лучше от 1.40 м`,
        measuredUz: `${metrics.minDimensionM.toFixed(2)} m`,
        measuredRu: `${metrics.minDimensionM.toFixed(2)} м`,
        requiredUz: '≥ 1.40 m',
        requiredRu: '≥ 1.40 м',
        recommendationUz: passWidth
          ? undefined
          : 'Mebel kiritish va evakuatsiya uchun dahliz eni kamida 1.40 m bo‘lishi kerak.',
        recommendationRu: passWidth
          ? undefined
          : 'Для удобства прохода и эвакуации ширина коридора должна быть не менее 1.40 м.',
      });
    } else {
      const minAreaMap: Record<Exclude<RoomRole, 'hallway' | 'auxiliary'>, number> = {
        living: 16.0,
        master_bedroom: 12.0,
        bedroom: 9.0,
        kitchen: 6.0,
        bathroom: 3.2,
      };
      const reqArea = minAreaMap[role];
      const passArea = metrics.areaSqm >= reqArea;
      const nearPass = metrics.areaSqm >= reqArea * 0.85;

      checks.push({
        id: `shnq_area_${room.id}`,
        category: 'room_area',
        clause: 'SHNQ 2.08.01-24 · 5.4-band',
        status: passArea ? 'pass' : nearPass ? 'warning' : 'fail',
        titleUz: `${room.name} — xona maydoni`,
        titleRu: `${room.name} — площадь комнаты`,
        homeownerMsgUz: passArea
          ? `${room.name} maydoni qulay (${metrics.areaSqm.toFixed(1)} m²)`
          : `${room.name} biroz tor (${metrics.areaSqm.toFixed(1)} m²) — kamida ${reqArea.toFixed(
              1
            )} m² bo‘lishi qulay`,
        homeownerMsgRu: passArea
          ? `${room.name}: комфортная площадь (${metrics.areaSqm.toFixed(1)} м²)`
          : `${room.name}: маловата площадь (${metrics.areaSqm.toFixed(1)} м²) — лучше от ${reqArea.toFixed(
              1
            )} м²`,
        measuredUz: `${metrics.areaSqm.toFixed(1)} m² (${metrics.widthM}×${metrics.depthM}m)`,
        measuredRu: `${metrics.areaSqm.toFixed(1)} м² (${metrics.widthM}×${metrics.depthM}м)`,
        requiredUz: `≥ ${reqArea.toFixed(1)} m²`,
        requiredRu: `≥ ${reqArea.toFixed(1)} м²`,
        recommendationUz: passArea
          ? undefined
          : `2D muharrirda devorlarni kengaytirib xona maydonini kamida ${reqArea.toFixed(
              1
            )} m² ga yetkazing.`,
        recommendationRu: passArea
          ? undefined
          : `Расширьте стены в 2D редакторе до нормативной площади ≥ ${reqArea.toFixed(1)} м².`,
      });
    }

    // 3B. Natural Daylighting Ratio >= 1:8 (12.5%) for habitable rooms & kitchen (SHNQ 2.01.05-24)
    if (
      role === 'living' ||
      role === 'master_bedroom' ||
      role === 'bedroom' ||
      role === 'kitchen'
    ) {
      const ratioPct =
        metrics.areaSqm > 0 ? (metrics.windowAreaSqm / metrics.areaSqm) * 100 : 0;
      const passLight = ratioPct >= 12.5;
      const hasAnyWindow = metrics.windowAreaSqm > 0.1;

      checks.push({
        id: `shnq_light_${room.id}`,
        category: 'daylighting',
        clause: 'SHNQ 2.01.05-24 · 4.2-band',
        status: passLight ? 'pass' : hasAnyWindow && ratioPct >= 9.0 ? 'warning' : 'fail',
        titleUz: `${room.name} — tabiiy yoritish (KEO ≥ 1:8)`,
        titleRu: `${room.name} — естественное освещение (≥ 1:8)`,
        homeownerMsgUz: passLight
          ? `${room.name}: quyosh nuri yetarli tushadi`
          : hasAnyWindow
          ? `${room.name}: deraza biroz kichik — yorug‘roq bo‘lishi uchun kengaytirish mumkin`
          : `${room.name}: tabiiy yorug‘lik uchun tashqi devorga deraza qo‘shish kerak`,
        homeownerMsgRu: passLight
          ? `${room.name}: достаточно солнечного света`
          : hasAnyWindow
          ? `${room.name}: окно маловато — можно расширить для лучшего света`
          : `${room.name}: добавьте окно на наружную стену для дневного света`,
        measuredUz: `${ratioPct.toFixed(1)}% (${metrics.windowAreaSqm.toFixed(2)} m² oyna)`,
        measuredRu: `${ratioPct.toFixed(1)}% (${metrics.windowAreaSqm.toFixed(2)} м² окон)`,
        requiredUz: '≥ 12.5% (1:8)',
        requiredRu: '≥ 12.5% (1:8)',
        recommendationUz: passLight
          ? undefined
          : hasAnyWindow
          ? 'Deraza kengligini oshiring (Avto-tuzatish orqali kengaytirish mumkin).'
          : '2D muharrirda ushbu xonaning tashqi devoriga deraza qo‘shing.',
        recommendationRu: passLight
          ? undefined
          : hasAnyWindow
          ? 'Увеличьте ширину окна (доступно авто-исправление).'
          : 'Добавьте окно на наружную стену этой комнаты в 2D редакторе.',
        autoFixable: !passLight && hasAnyWindow,
      });
    }
  }

  // Score calculation: Pass = 100%, Warning = 60%, Fail = 0%
  const passedCount = checks.filter((c) => c.status === 'pass').length;
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const totalCount = checks.length;

  const score =
    totalCount > 0
      ? Math.round(((passedCount * 1.0 + warningCount * 0.6) / totalCount) * 100)
      : 100;

  const canAutoFix = checks.some((c) => c.status !== 'pass' && c.autoFixable);

  return {
    score,
    passedCount,
    warningCount,
    failCount,
    totalCount,
    canAutoFix,
    checks,
  };
}
