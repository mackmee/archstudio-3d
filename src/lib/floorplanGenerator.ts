import { Wall, Opening, Room, PlacedFurniture } from '@/types/floorplan';
import { splitWallsAtIntersections } from '@/lib/wallGeometry';
import { autoFurnishFloorplan } from '@/lib/autoFurnish';

export type BuildingShapeType = 'l-shape' | 'c-shape' | 'rectangle';
export type BuildingShapeFilter = 'all' | BuildingShapeType;
export type EntranceOrientation = 'front' | 'left' | 'right';

export interface HouseGeneratorParams {
  width: number; // e.g. 8m - 24m (default 14m)
  depth: number; // e.g. 8m - 20m (default 11m)
  bedrooms: number; // 1 to 5 (default 3)
  bathrooms: number; // 1 to 3 (default 2)
  kitchenType: 'separate' | 'studio'; // 'separate' | 'studio'
  includeLivingRoom: boolean; // default true
  includeHallway: boolean; // default true
  includeTerrace: boolean;
  includeGarage: boolean;
  includeSummerKitchen: boolean;
  includeStorage: boolean;
  includeOffice: boolean;
  buildingShape?: BuildingShapeFilter;
  entranceSide?: EntranceOrientation;
  includeMasterSuite?: boolean;
  includeKidsRoom?: boolean;
  includeBoilerRoom?: boolean;
  language: 'uz' | 'ru';
}

export interface GeneratedFloorplanVariant {
  id: string;
  title: string;
  styleKey: string;
  shapeType: BuildingShapeType;
  badgeText: string;
  highlightTags: string[];
  description: string;
  width: number;
  depth: number;
  totalAreaSqm: number;
  estimatedCostMinUsd: number;
  estimatedCostMaxUsd: number;
  roomCounts: {
    bedrooms: number;
    bathrooms: number;
    living: number;
    kitchen: number;
    others: number;
  };
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: PlacedFurniture[];
}

interface InternalDraft {
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  areaRatio?: number; // < 1.0 for L-shape / C-shape cutouts
  roomCounts: {
    bedrooms: number;
    bathrooms: number;
    living: number;
    kitchen: number;
    others: number;
  };
}

// Helper to create an exterior or interior wall
function makeWall(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  isExterior = false
): Wall {
  return {
    id,
    start: { x: Number(x1.toFixed(3)), y: Number(y1.toFixed(3)) },
    end: { x: Number(x2.toFixed(3)), y: Number(y2.toFixed(3)) },
    thickness: isExterior ? 0.25 : 0.15,
    materialLeftId: isExterior ? 'mat_brick_modern' : 'mat_white_paint',
    materialRightId: 'mat_white_paint',
  };
}

// Helper to create an opening (door or window)
function makeOpening(
  id: string,
  wallId: string,
  type: 'door' | 'window',
  positionRatio: number,
  width: number,
  height = 2.1,
  sillHeight = 0,
  flip = false
): Opening {
  return {
    id,
    wallId,
    type,
    positionRatio: Number(positionRatio.toFixed(3)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
    sillHeight: Number(sillHeight.toFixed(2)),
    flip,
  };
}

// Helper to create a room label anchor
function makeRoom(id: string, name: string, x: number, y: number, color?: string): Room {
  return {
    id,
    name,
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    color,
  };
}

/**
 * Calculates rough construction and finishing budget range in USD ($220–$350 / sqm)
 */
function calculateBudgetRange(areaSqm: number): { minUsd: number; maxUsd: number } {
  const minUsd = Math.round(areaSqm * 220);
  const maxUsd = Math.round(areaSqm * 350);
  return { minUsd, maxUsd };
}

// Localized Room Names Generator
function getRoomNames(lang: 'uz' | 'ru') {
  if (lang === 'ru') {
    return {
      living: 'Гостиная (Зал)',
      openLiving: 'Гостиная-Студия',
      kitchen: 'Кухня',
      diningKitchen: 'Кухня-Столовая',
      masterBed: 'Мастер-спальня',
      kidsRoom: 'Детская комната',
      bedroom: (n: number) => `Спальня ${n}`,
      bath: 'Санузел / Ванная',
      masterBath: 'Мастер-санузел',
      hallway: 'Холл / Коридор',
      tambur: 'Прихожая / Тамбур',
      terrace: 'Терраса / Айван',
      courtyard: 'Внутренний дворик',
      garage: 'Гараж / Навес',
      summerKitchen: 'Летняя кухня',
      boilerRoom: 'Котельная',
      storage: 'Кладовая / Гардероб',
      office: 'Кабинет',
    };
  }
  return {
    living: 'Katta Mehmonxona (Zal)',
    openLiving: 'Mehmonxona-Studiya',
    kitchen: 'Oshxona',
    diningKitchen: 'Keng Oshxona & Dasturxonxona',
    masterBed: 'Ota-onalar (Master Suite)',
    kidsRoom: 'Bolalar xonasi',
    bedroom: (n: number) => `${n}-Yotoqxona`,
    bath: 'Hammom & Sanuzel',
    masterBath: 'Master Sanuzel',
    hallway: 'Keng Yo‘lak (Hol)',
    tambur: 'Dahliz / Tambur',
    terrace: 'Ayvon / Terassa',
    courtyard: 'Ichki Hovli',
    garage: 'Garaj / Naves',
    summerKitchen: 'Yozgi oshxona',
    boilerRoom: 'Qozonxona (Katelnaya)',
    storage: 'Garderob / Omborxona',
    office: 'Ish xonasi (Kabinet)',
  };
}

/**
 * Layout 5: Zamonaviy Open-Space (Modern Open-Concept)
 */
function buildOpenSpaceLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Perimeter
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  // Split: Front 55% is Great Open Living/Dining/Kitchen; Rear 45% is private bedrooms
  const splitY = Number((D * 0.52).toFixed(3));
  walls.push(makeWall('main_div', 0, splitY, W, splitY, false));

  // Front Entrance
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.15, 1.0, 2.1, 0, false));

  // Great room windows & patio glass door
  openings.push(makeOpening('w_liv1', 'p_b', 'window', 0.65, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_liv2', 'p_b', 'window', 0.85, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_kit', 'p_l', 'window', 0.75, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_liv_r', 'p_r', 'window', 0.75, 1.6, 1.4, 0.9));

  // Rear bedroom partitions (split rear into 2 or 3 rooms + bathroom)
  const bed1X = Number((W * 0.4).toFixed(3));
  const bed2X = Number((W * 0.72).toFixed(3));

  walls.push(makeWall('div_b1', bed1X, 0, bed1X, splitY, false));
  walls.push(makeWall('div_b2', bed2X, 0, bed2X, splitY, false));

  // Doors into bedrooms from Great Room
  openings.push(makeOpening('d_b1', 'main_div', 'door', 0.2, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_b2', 'main_div', 'door', 0.55, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_b3', 'main_div', 'door', 0.85, 0.9, 2.1, 0, true));

  // Windows in bedrooms
  openings.push(makeOpening('w_b1', 'p_t', 'window', 0.2, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_b2', 'p_t', 'window', 0.56, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_b3', 'p_t', 'window', 0.86, 1.4, 1.4, 0.9));

  // Bathroom inside Master Bedroom or off hallway
  const bathW = Number((bed1X * 0.45).toFixed(3));
  const bathH = Number((splitY * 0.5).toFixed(3));
  walls.push(makeWall('bath_div', bathW, 0, bathW, bathH, false));
  walls.push(makeWall('bath_div_h', 0, bathH, bathW, bathH, false));
  openings.push(makeOpening('d_bath', 'bath_div_h', 'door', 0.5, 0.8, 2.1, 0, false));
  openings.push(makeOpening('w_bath', 'p_l', 'window', 0.15, 0.8, 0.9, 1.4));

  rooms.push(makeRoom('r_open', rn.openLiving, W * 0.6, (splitY + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.kitchen, W * 0.18, (splitY + D) / 2, '#10b981'));
  rooms.push(makeRoom('r_b1', rn.masterBed, (bathW + bed1X) / 2, splitY * 0.5, '#8b5cf6'));
  rooms.push(makeRoom('r_bath', rn.bath, bathW * 0.5, bathH * 0.5, '#0ea5e9'));
  rooms.push(makeRoom('r_b2', rn.bedroom(2), (bed1X + bed2X) / 2, splitY * 0.5, '#6366f1'));
  rooms.push(makeRoom('r_b3', rn.bedroom(3), (bed2X + W) / 2, splitY * 0.5, '#ec4899'));

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: 3,
      bathrooms: 1,
      living: 1,
      kitchen: 1,
      others: 0,
    },
  };
}

/**
 * Layout 3: Ikki Qanotli (Split-Wing Master Suite)
 */
function buildSplitWingLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Perimeter
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  // Three structural bays: Left Wing (30%), Center Living (40%), Right Wing (30%)
  const x1 = Number((W * 0.32).toFixed(3));
  const x2 = Number((W * 0.68).toFixed(3));

  walls.push(makeWall('wing_l', x1, 0, x1, D, false));
  walls.push(makeWall('wing_r', x2, 0, x2, D, false));

  // Front Entrance into Center Great Room
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.5, 1.0, 2.1, 0, false));

  // Doors into Left and Right Wings
  openings.push(makeOpening('d_wing_l', 'wing_l', 'door', 0.5, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_wing_r', 'wing_r', 'door', 0.5, 0.9, 2.1, 0, true));

  // Left Wing divider: Master Bedroom + Master Bath
  const leftMidY = Number((D * 0.55).toFixed(3));
  walls.push(makeWall('div_l', 0, leftMidY, x1, leftMidY, false));
  openings.push(makeOpening('d_mbath', 'div_l', 'door', 0.5, 0.8, 2.1, 0, false));

  // Right Wing divider: Bedroom 2 + Bedroom 3
  const rightMidY = Number((D * 0.5).toFixed(3));
  walls.push(makeWall('div_r', x2, rightMidY, W, rightMidY, false));
  openings.push(makeOpening('d_rb1', 'wing_r', 'door', 0.25, 0.85, 2.1, 0, false));
  openings.push(makeOpening('d_rb2', 'wing_r', 'door', 0.75, 0.85, 2.1, 0, true));

  // Windows
  openings.push(makeOpening('w_cent_b', 'p_b', 'window', 0.5, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_cent_t', 'p_t', 'window', 0.5, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_l_top', 'p_l', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_l_bot', 'p_l', 'window', 0.75, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_r_top', 'p_r', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_r_bot', 'p_r', 'window', 0.75, 1.4, 1.4, 0.9));

  // Rooms
  rooms.push(makeRoom('r_cent', rn.living, (x1 + x2) / 2, D * 0.6, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.kitchen, (x1 + x2) / 2, D * 0.2, '#10b981'));
  rooms.push(makeRoom('r_mbed', rn.masterBed, x1 * 0.5, (leftMidY + D) / 2, '#8b5cf6'));
  rooms.push(makeRoom('r_mbath', rn.masterBath, x1 * 0.5, leftMidY * 0.5, '#0ea5e9'));
  rooms.push(makeRoom('r_bed2', rn.bedroom(2), (x2 + W) / 2, (rightMidY + D) / 2, '#6366f1'));
  rooms.push(makeRoom('r_bed3', rn.bedroom(3), (x2 + W) / 2, rightMidY * 0.5, '#a855f7'));

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: 3,
      bathrooms: 1,
      living: 1,
      kitchen: 1,
      others: 0,
    },
  };
}

/**
 * Layout 12: Simmetrik Oilaviy Uy (Symmetrical Family Home)
 */
function buildSymmetricalLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Perimeter
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  // Central axis corridor/tambur (e.g. 2.4m wide in center)
  const cW = Number((Math.max(2.2, W * 0.2)).toFixed(3));
  const cX1 = Number(((W - cW) / 2).toFixed(3));
  const cX2 = Number(((W + cW) / 2).toFixed(3));
  const midY = Number((D * 0.5).toFixed(3));

  walls.push(makeWall('cent_l', cX1, 0, cX1, D, false));
  walls.push(makeWall('cent_r', cX2, 0, cX2, D, false));

  // Front Tambur divider
  const tamburY = Number((D * 0.78).toFixed(3));
  walls.push(makeWall('tambur_w', cX1, tamburY, cX2, tamburY, false));

  // Balanced Left & Right wing dividers
  walls.push(makeWall('div_l', 0, midY, cX1, midY, false));
  walls.push(makeWall('div_r', cX2, midY, W, midY, false));

  // Main Entrance
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.5, 1.2, 2.1, 0, false));
  openings.push(makeOpening('op_tambur_in', 'tambur_w', 'door', 0.5, 1.0, 2.1, 0, false));

  // Symmetrical room doors
  openings.push(makeOpening('d_l_front', 'cent_l', 'door', 0.65, 0.9, 2.1, 0, true));
  openings.push(makeOpening('d_l_rear', 'cent_l', 'door', 0.3, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_r_front', 'cent_r', 'door', 0.65, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_r_rear', 'cent_r', 'door', 0.3, 0.9, 2.1, 0, true));

  // Windows: balanced pairs on front and rear
  openings.push(makeOpening('w_f_l', 'p_b', 'window', 0.2, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_f_r', 'p_b', 'window', 0.8, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_r_l', 'p_t', 'window', 0.2, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_r_r', 'p_t', 'window', 0.8, 1.6, 1.4, 0.9));

  // Rooms
  rooms.push(makeRoom('r_tambur', rn.tambur, W * 0.5, (tamburY + D) / 2, '#f59e0b'));
  rooms.push(makeRoom('r_hall', rn.hallway, W * 0.5, (tamburY + midY) / 2, '#06b6d4'));
  rooms.push(makeRoom('r_liv', rn.living, cX1 * 0.5, (midY + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.kitchen, (cX2 + W) / 2, (midY + D) / 2, '#10b981'));
  rooms.push(makeRoom('r_b1', rn.masterBed, cX1 * 0.5, midY * 0.5, '#8b5cf6'));
  rooms.push(makeRoom('r_b2', rn.bedroom(2), (cX2 + W) / 2, midY * 0.5, '#6366f1'));

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: 2,
      bathrooms: 1,
      living: 1,
      kitchen: 1,
      others: 1,
    },
  };
}

/**
 * Layout 9: Kompakt Yevropa Uslubi (Compact European)
 */
function buildCompactEuropeanLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Perimeter
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  // Ultra-efficient 4-quadrant layout with tiny central hub
  const midX = Number((W * 0.5).toFixed(3));
  const midY = Number((D * 0.5).toFixed(3));

  // Cross partitions
  walls.push(makeWall('cross_v1', midX, 0, midX, D, false));
  walls.push(makeWall('cross_h1', 0, midY, W, midY, false));

  // Front Entrance into center
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.5, 1.0, 2.1, 0, false));

  // Compact doors directly from central nexus
  openings.push(makeOpening('d_liv', 'cross_v1', 'door', 0.75, 0.9, 2.1, 0, true));
  openings.push(makeOpening('d_kit', 'cross_v1', 'door', 0.25, 0.9, 2.1, 0, true));
  openings.push(makeOpening('d_b1', 'cross_v1', 'door', 0.75, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_b2', 'cross_v1', 'door', 0.25, 0.9, 2.1, 0, false));

  // Windows in each quadrant
  openings.push(makeOpening('w_liv', 'p_b', 'window', 0.25, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_kit', 'p_t', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_b1', 'p_b', 'window', 0.75, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_b2', 'p_t', 'window', 0.75, 1.4, 1.4, 0.9));

  // Bathroom tucked inside rear-right quadrant
  const bathX = Number((midX + (W - midX) * 0.45).toFixed(3));
  const bathY = Number((midY * 0.5).toFixed(3));
  walls.push(makeWall('bath_h', midX, bathY, bathX, bathY, false));
  walls.push(makeWall('bath_v', bathX, 0, bathX, bathY, false));
  openings.push(makeOpening('d_bath', 'bath_h', 'door', 0.5, 0.8, 2.1, 0, false));
  openings.push(makeOpening('w_bath', 'p_t', 'window', 0.58, 0.8, 0.9, 1.4));

  rooms.push(makeRoom('r_liv', rn.living, midX * 0.5, (midY + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.kitchen, midX * 0.5, midY * 0.5, '#10b981'));
  rooms.push(makeRoom('r_b1', rn.masterBed, (midX + W) / 2, (midY + D) / 2, '#8b5cf6'));
  rooms.push(makeRoom('r_b2', rn.bedroom(2), (bathX + W) / 2, midY * 0.5, '#6366f1'));
  rooms.push(makeRoom('r_bath', rn.bath, (midX + bathX) / 2, bathY * 0.5, '#0ea5e9'));

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: 2,
      bathrooms: 1,
      living: 1,
      kitchen: 1,
      others: 0,
    },
  };
}

/**
 * Layout 8: Keng Oshxona-Mehmonxona (Culinary Hub)
 */
function buildCulinaryHubLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Perimeter
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  // Front 50%: Split between Grand Kitchen & Dining (left) and Formal Guest Salon (right)
  const frontY = Number((D * 0.5).toFixed(3));
  const midX = Number((W * 0.5).toFixed(3));

  walls.push(makeWall('front_split_h', 0, frontY, W, frontY, false));
  walls.push(makeWall('front_split_v', midX, frontY, midX, D, false));

  // Front Entrance into central vestibule/foyer
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.5, 1.2, 2.1, 0, false));

  // Wide double doors connecting Culinary Hub to Guest Salon
  openings.push(makeOpening('d_culinary_guest', 'front_split_v', 'door', 0.5, 1.5, 2.1, 0, true));

  // Windows for kitchen & living
  openings.push(makeOpening('w_kit1', 'p_b', 'window', 0.25, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_kit2', 'p_l', 'window', 0.75, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_guest1', 'p_b', 'window', 0.75, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_guest2', 'p_r', 'window', 0.75, 1.6, 1.4, 0.9));

  // Rear 50%: Secluded Family Bedrooms & Bathrooms
  const bedDivX = Number((W * 0.55).toFixed(3));
  walls.push(makeWall('rear_div_v', bedDivX, 0, bedDivX, frontY, false));

  // Doors to private zone
  openings.push(makeOpening('d_rear_b1', 'front_split_h', 'door', 0.25, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_rear_b2', 'front_split_h', 'door', 0.75, 0.9, 2.1, 0, false));

  // Windows for bedrooms
  openings.push(makeOpening('w_b1', 'p_t', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_b2', 'p_t', 'window', 0.75, 1.4, 1.4, 0.9));

  // Bathroom in rear-center
  const bathW = Number((bedDivX * 0.35).toFixed(3));
  const bathH = Number((frontY * 0.45).toFixed(3));
  walls.push(makeWall('bath_v', bedDivX - bathW, 0, bedDivX - bathW, bathH, false));
  walls.push(makeWall('bath_h', bedDivX - bathW, bathH, bedDivX, bathH, false));
  openings.push(makeOpening('d_bath', 'bath_h', 'door', 0.5, 0.8, 2.1, 0, false));

  rooms.push(makeRoom('r_kit', rn.diningKitchen, midX * 0.5, (frontY + D) / 2, '#10b981'));
  rooms.push(makeRoom('r_liv', rn.living, (midX + W) / 2, (frontY + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_b1', rn.masterBed, (bedDivX - bathW) * 0.5, frontY * 0.5, '#8b5cf6'));
  rooms.push(makeRoom('r_b2', rn.bedroom(2), (bedDivX + W) / 2, frontY * 0.5, '#6366f1'));
  rooms.push(makeRoom('r_bath', rn.bath, bedDivX - bathW * 0.5, bathH * 0.5, '#0ea5e9'));

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: 2,
      bathrooms: 1,
      living: 1,
      kitchen: 1,
      others: 0,
    },
  };
}

/**
 * Layout 9: Garaj / Yordamchi Blokli (Utility & Garage Wing)
 */
function buildUtilityGarageLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Perimeter
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  // Side wing (Left 28% of width): Garage / Utility wing
  const gX = Number((Math.max(3.4, W * 0.28)).toFixed(3));
  walls.push(makeWall('garage_wall', gX, 0, gX, D, false));

  // Garage roll-up door on front bottom
  openings.push(makeOpening('op_garage_door', 'p_b', 'door', 0.14, 2.6, 2.2, 0, false));

  // Internal access door from garage into house
  openings.push(makeOpening('d_garage_in', 'garage_wall', 'door', 0.5, 0.9, 2.1, 0, false));

  // Main house entrance (center-bottom)
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.6, 1.0, 2.1, 0, false));

  // House block partitioning: Living (front-right) + Kitchen (mid) + Bedrooms (rear)
  const houseMidY = Number((D * 0.52).toFixed(3));
  walls.push(makeWall('house_div_h', gX, houseMidY, W, houseMidY, false));

  const bedSplitX = Number((gX + (W - gX) * 0.5).toFixed(3));
  walls.push(makeWall('bed_split_v', bedSplitX, 0, bedSplitX, houseMidY, false));

  // Doors
  openings.push(makeOpening('d_liv', 'house_div_h', 'door', 0.35, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_bed1', 'house_div_h', 'door', 0.8, 0.9, 2.1, 0, true));

  // Windows
  openings.push(makeOpening('w_liv', 'p_b', 'window', 0.8, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_b1', 'p_t', 'window', 0.5, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_b2', 'p_t', 'window', 0.85, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_r', 'p_r', 'window', 0.5, 1.4, 1.4, 0.9));

  // Rooms
  rooms.push(makeRoom('r_gar', p.includeGarage ? rn.garage : rn.summerKitchen, gX * 0.5, D * 0.5, '#64748b'));
  rooms.push(makeRoom('r_liv', rn.living, (gX + W) / 2, (houseMidY + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.kitchen, (gX + bedSplitX) / 2, houseMidY * 0.5, '#10b981'));
  rooms.push(makeRoom('r_b1', rn.masterBed, (bedSplitX + W) / 2, houseMidY * 0.5, '#8b5cf6'));

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: 1,
      bathrooms: 1,
      living: 1,
      kitchen: 1,
      others: 1, // Garage / Utility
    },
  };
}

/**
 * Helper: Adjusts entrance door placement when user chooses Left or Right entrance orientation
 */
function applyEntranceOrientation(
  draft: InternalDraft,
  W: number,
  entranceSide?: EntranceOrientation
): InternalDraft {
  if (!entranceSide || entranceSide === 'front') return draft;

  // Find exterior wall on requested side (x ≈ 0 for left, x ≈ W for right)
  const targetX = entranceSide === 'left' ? 0 : W;
  const sideWall = draft.walls.find(
    (w) =>
      w.thickness > 0.2 &&
      Math.abs(w.start.x - targetX) < 0.05 &&
      Math.abs(w.end.x - targetX) < 0.05 &&
      Math.abs(w.end.y - w.start.y) >= 2.2
  );

  if (!sideWall) return draft;

  // Replace front main entrance door with window (if present) and place entry door on chosen side wall
  const updatedOpenings = draft.openings.map((op) => {
    if (op.id === 'op_ent') {
      return {
        ...op,
        type: 'window' as const,
        width: 1.5,
        height: 1.4,
        sillHeight: 0.9,
      };
    }
    return op;
  });

  // Remove any conflicting window right at midpoint of chosen side wall
  const filtered = updatedOpenings.filter(
    (op) => !(op.wallId === sideWall.id && Math.abs(op.positionRatio - 0.52) < 0.16)
  );

  filtered.push(
    makeOpening('op_ent_side', sideWall.id, 'door', 0.52, 1.0, 2.1, 0, entranceSide === 'right')
  );

  return {
    ...draft,
    openings: filtered,
  };
}

/**
 * Layout 1 (L-Shape): L-Shaklli Hovli Villa (L-Shape Courtyard)
 * True 6-wall L-polygon: living/kitchen wing + private sleeping wing wrapping sunny garden terrace
 */
function buildLShapeCourtyardLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  const cutW = Number((W * 0.4).toFixed(3));
  const cutH = Number((D * 0.42).toFixed(3));
  const lX = Number((W - cutW).toFixed(3));
  const lY = Number((D - cutH).toFixed(3));

  // 6-Wall True L-Shape Outer Polygon
  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_b_l', 0, D, lX, D, true));
  walls.push(makeWall('p_inner_v', lX, lY, lX, D, true));
  walls.push(makeWall('p_inner_h', lX, lY, W, lY, true));
  walls.push(makeWall('p_r_top', W, 0, W, lY, true));

  // Main Entrance + Courtyard Panoramic Doors
  openings.push(makeOpening('op_ent', 'p_b_l', 'door', 0.45, 1.0, 2.1, 0, false));
  openings.push(makeOpening('op_patio_v', 'p_inner_v', 'door', 0.5, 1.6, 2.1, 0, false));
  openings.push(makeOpening('op_patio_h', 'p_inner_h', 'window', 0.5, 1.8, 1.6, 0.7));

  // Internal zoning: Living (bottom-left), Kitchen (mid-left), Master Suite (top-right), Kids/Bed2 (top-mid), Bath
  const wingY = Number((lY * 0.92).toFixed(3));
  const kitX = Number((lX * 0.52).toFixed(3));
  const bedSplitX = Number((lX + cutW * 0.12).toFixed(3));
  const bathY = Number((wingY * 0.48).toFixed(3));

  walls.push(makeWall('div_liv_h', 0, wingY, lX, wingY, false));
  walls.push(makeWall('div_top_mid', kitX, 0, kitX, wingY, false));
  walls.push(makeWall('div_bed_v', bedSplitX, 0, bedSplitX, lY, false));
  walls.push(makeWall('div_bath_h', kitX, bathY, bedSplitX, bathY, false));

  // Doors
  openings.push(makeOpening('d_kit', 'div_liv_h', 'door', 0.28, 0.95, 2.1, 0, true));
  openings.push(makeOpening('d_hall', 'div_liv_h', 'door', 0.78, 0.95, 2.1, 0, false));
  openings.push(makeOpening('d_bath', 'div_bath_h', 'door', 0.5, 0.8, 2.1, 0, false));
  openings.push(makeOpening('d_master', 'div_bed_v', 'door', 0.68, 0.9, 2.1, 0, false));

  // Windows
  openings.push(makeOpening('w_l_bot', 'p_l', 'window', 0.76, 1.8, 1.4, 0.9));
  openings.push(makeOpening('w_l_top', 'p_l', 'window', 0.26, 1.5, 1.4, 0.9));
  openings.push(makeOpening('w_top_1', 'p_t', 'window', 0.45, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_top_2', 'p_t', 'window', 0.82, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_r_top', 'p_r_top', 'window', 0.5, 1.4, 1.4, 0.9));

  rooms.push(makeRoom('r_liv', rn.living, lX * 0.5, (wingY + D) / 2, '#3b82f6'));
  rooms.push(
    makeRoom(
      'r_kit',
      p.kitchenType === 'studio' ? rn.diningKitchen : rn.kitchen,
      kitX * 0.5,
      wingY * 0.5,
      '#10b981'
    )
  );
  rooms.push(
    makeRoom(
      'r_bed2',
      p.includeKidsRoom ? rn.kidsRoom : rn.bedroom(2),
      (kitX + bedSplitX) / 2,
      bathY * 0.5,
      '#a855f7'
    )
  );
  rooms.push(makeRoom('r_bath', rn.bath, (kitX + bedSplitX) / 2, (bathY + wingY) / 2, '#0ea5e9'));
  rooms.push(makeRoom('r_master', rn.masterBed, (bedSplitX + W) / 2, lY * 0.5, '#8b5cf6'));
  rooms.push(makeRoom('r_terr', rn.terrace, (lX + W) / 2, (lY + D) / 2, '#f59e0b'));

  const areaRatio = Number((1 - (cutW * cutH) / (W * D)).toFixed(3));

  return {
    walls,
    openings,
    rooms,
    areaRatio,
    roomCounts: {
      bedrooms: Math.max(2, Math.min(p.bedrooms, 3)),
      bathrooms: Math.max(1, Math.min(p.bathrooms, 2)),
      living: 1,
      kitchen: 1,
      others: 1,
    },
  };
}

/**
 * Layout 2 (L-Shape): L-Shaklli Burchakli Zamonaviy Uy (L-Shape Corner Modern)
 * Mirrored 6-wall L-polygon: panoramic corner salon on front-right + secluded sleeping wing on left
 */
function buildLShapeCornerModernLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Cutout on top-left corner (creating front-right panoramic L-wing)
  const cutW = Number((W * 0.38).toFixed(3));
  const cutH = Number((D * 0.4).toFixed(3));

  // 6-Wall L-Polygon (clockwise starting from top-left step)
  walls.push(makeWall('p_t_r', cutW, 0, W, 0, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_l_bot', 0, cutH, 0, D, true));
  walls.push(makeWall('p_inner_h', 0, cutH, cutW, cutH, true));
  walls.push(makeWall('p_inner_v', cutW, 0, cutW, cutH, true));

  // Front Entrance & Garden Sliding Door
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.44, 1.0, 2.1, 0, false));
  openings.push(makeOpening('op_garden', 'p_inner_v', 'door', 0.55, 1.5, 2.1, 0, true));

  // Internal Divisions
  const salonX = Number((W * 0.56).toFixed(3));
  const salonMidY = Number((D * 0.52).toFixed(3));
  const bed2Y = Number((cutH + (D - cutH) * 0.52).toFixed(3));
  const bathX = Number((cutW * 0.62).toFixed(3));

  walls.push(makeWall('div_salon_v', salonX, 0, salonX, D, false));
  walls.push(makeWall('div_salon_h', salonX, salonMidY, W, salonMidY, false));
  walls.push(makeWall('div_left_h', 0, bed2Y, salonX, bed2Y, false));
  walls.push(makeWall('div_bath_v', bathX, cutH, bathX, bed2Y, false));

  // Doors
  openings.push(makeOpening('d_salon', 'div_salon_v', 'door', 0.74, 1.1, 2.1, 0, false));
  openings.push(makeOpening('d_kit', 'div_salon_h', 'door', 0.5, 0.95, 2.1, 0, true));
  openings.push(makeOpening('d_bed1', 'div_left_h', 'door', 0.28, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_bath', 'div_bath_v', 'door', 0.5, 0.8, 2.1, 0, false));
  openings.push(makeOpening('d_bed2', 'div_salon_v', 'door', 0.24, 0.9, 2.1, 0, true));

  // Panoramic Corner Windows
  openings.push(makeOpening('w_r_bot', 'p_r', 'window', 0.75, 1.8, 1.5, 0.8));
  openings.push(makeOpening('w_b_r', 'p_b', 'window', 0.78, 1.8, 1.5, 0.8));
  openings.push(makeOpening('w_r_top', 'p_r', 'window', 0.25, 1.5, 1.4, 0.9));
  openings.push(makeOpening('w_t_r', 'p_t_r', 'window', 0.5, 1.5, 1.4, 0.9));
  openings.push(makeOpening('w_l_bot', 'p_l_bot', 'window', 0.7, 1.4, 1.4, 0.9));

  rooms.push(makeRoom('r_liv', rn.living, (salonX + W) / 2, (salonMidY + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.diningKitchen, (salonX + W) / 2, salonMidY * 0.5, '#10b981'));
  rooms.push(makeRoom('r_master', rn.masterBed, salonX * 0.45, (bed2Y + D) / 2, '#8b5cf6'));
  rooms.push(
    makeRoom(
      'r_bed2',
      p.includeKidsRoom ? rn.kidsRoom : rn.bedroom(2),
      (cutW + salonX) / 2,
      cutH * 0.65,
      '#a855f7'
    )
  );
  rooms.push(
    makeRoom(
      'r_bath',
      p.includeBoilerRoom ? `${rn.bath} / ${rn.boilerRoom}` : rn.bath,
      bathX * 0.5,
      (cutH + bed2Y) / 2,
      '#0ea5e9'
    )
  );
  rooms.push(makeRoom('r_court', rn.courtyard, cutW * 0.5, cutH * 0.5, '#f59e0b'));

  const areaRatio = Number((1 - (cutW * cutH) / (W * D)).toFixed(3));

  return {
    walls,
    openings,
    rooms,
    areaRatio,
    roomCounts: {
      bedrooms: Math.max(2, Math.min(p.bedrooms, 3)),
      bathrooms: Math.max(1, Math.min(p.bathrooms, 2)),
      living: 1,
      kitchen: 1,
      others: 1,
    },
  };
}

/**
 * Layout 3 (C-Shape): C-Shaklli Markaziy Hovlili Uy (C-Shape U-Courtyard)
 * True 8-wall U/C-polygon sheltering a central private courtyard from street noise
 */
function buildCShapeCourtyardLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Central inner courtyard carved out of the bottom/front center (or garden side)
  const wingL = Number((W * 0.32).toFixed(3));
  const wingR = Number((W * 0.68).toFixed(3));
  const courtTopY = Number((D * 0.44).toFixed(3));

  // 8-Wall True C / U-Shape Outer Polygon
  walls.push(makeWall('p_t', 0, 0, W, 0, true)); // Full rear wall
  walls.push(makeWall('p_l', 0, 0, 0, D, true)); // Full left wing outer wall
  walls.push(makeWall('p_b_l', 0, D, wingL, D, true)); // Front left wing tip
  walls.push(makeWall('p_c_l', wingL, courtTopY, wingL, D, true)); // Inner courtyard left wall
  walls.push(makeWall('p_c_t', wingL, courtTopY, wingR, courtTopY, true)); // Inner courtyard back gallery wall
  walls.push(makeWall('p_c_r', wingR, courtTopY, wingR, D, true)); // Inner courtyard right wall
  walls.push(makeWall('p_b_r', wingR, D, W, D, true)); // Front right wing tip
  walls.push(makeWall('p_r', W, 0, W, D, true)); // Full right wing outer wall

  // Main Entrance from central courtyard gallery + Patio doors from both wings
  openings.push(makeOpening('op_ent', 'p_c_t', 'door', 0.5, 1.1, 2.1, 0, false));
  openings.push(makeOpening('op_patio_l', 'p_c_l', 'door', 0.55, 1.4, 2.1, 0, false));
  openings.push(makeOpening('op_patio_r', 'p_c_r', 'window', 0.55, 1.5, 1.4, 0.9));

  // Internal Wings:
  // Left Wing (0..wingL): Living Salon (front) + Kitchen/Summer Kitchen (rear-left)
  // Center Bridge (wingL..wingR, 0..courtTopY): Gallery Hall + Bath + Boiler/Wardrobe
  // Right Wing (wingR..W): Master Suite (front-right) + Kids/Bedroom 2 (rear-right)
  const leftSplitY = Number((D * 0.46).toFixed(3));
  const rightSplitY = Number((D * 0.5).toFixed(3));
  const bridgeSplitX = Number((wingL + (wingR - wingL) * 0.55).toFixed(3));

  walls.push(makeWall('div_l_h', 0, leftSplitY, wingL, leftSplitY, false));
  walls.push(makeWall('div_l_bridge', wingL, 0, wingL, courtTopY, false));
  walls.push(makeWall('div_r_bridge', wingR, 0, wingR, courtTopY, false));
  walls.push(makeWall('div_r_h', wingR, rightSplitY, W, rightSplitY, false));
  walls.push(makeWall('div_bridge_bath', bridgeSplitX, 0, bridgeSplitX, courtTopY, false));

  // Internal Doors
  openings.push(makeOpening('d_kit_liv', 'div_l_h', 'door', 0.5, 0.95, 2.1, 0, true));
  openings.push(makeOpening('d_bridge_l', 'div_l_bridge', 'door', 0.55, 0.95, 2.1, 0, false));
  openings.push(makeOpening('d_bridge_r', 'div_r_bridge', 'door', 0.55, 0.95, 2.1, 0, true));
  openings.push(makeOpening('d_bath', 'div_bridge_bath', 'door', 0.55, 0.8, 2.1, 0, false));
  openings.push(makeOpening('d_master', 'div_r_h', 'door', 0.35, 0.9, 2.1, 0, false));

  // Windows
  openings.push(makeOpening('w_l_front', 'p_l', 'window', 0.72, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_l_rear', 'p_l', 'window', 0.24, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_r_front', 'p_r', 'window', 0.75, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_r_rear', 'p_r', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_t_mid', 'p_t', 'window', 0.48, 1.4, 1.4, 0.9));

  rooms.push(makeRoom('r_liv', rn.living, wingL * 0.5, (leftSplitY + D) / 2, '#3b82f6'));
  rooms.push(
    makeRoom(
      'r_kit',
      p.includeSummerKitchen ? `${rn.kitchen} & ${rn.summerKitchen}` : rn.kitchen,
      wingL * 0.5,
      leftSplitY * 0.5,
      '#10b981'
    )
  );
  rooms.push(makeRoom('r_hall', rn.hallway, (wingL + bridgeSplitX) / 2, courtTopY * 0.5, '#06b6d4'));
  rooms.push(
    makeRoom(
      'r_bath',
      p.includeBoilerRoom ? `${rn.bath} / ${rn.boilerRoom}` : rn.bath,
      (bridgeSplitX + wingR) / 2,
      courtTopY * 0.5,
      '#0ea5e9'
    )
  );
  rooms.push(makeRoom('r_master', rn.masterBed, (wingR + W) / 2, (rightSplitY + D) / 2, '#8b5cf6'));
  rooms.push(
    makeRoom(
      'r_bed2',
      p.includeKidsRoom ? rn.kidsRoom : rn.bedroom(2),
      (wingR + W) / 2,
      rightSplitY * 0.5,
      '#a855f7'
    )
  );
  rooms.push(makeRoom('r_court', rn.courtyard, W * 0.5, (courtTopY + D) / 2, '#f59e0b'));

  const cutArea = (wingR - wingL) * (D - courtTopY);
  const areaRatio = Number((1 - cutArea / (W * D)).toFixed(3));

  return {
    walls,
    openings,
    rooms,
    areaRatio,
    roomCounts: {
      bedrooms: Math.max(2, Math.min(p.bedrooms, 4)),
      bathrooms: Math.max(1, Math.min(p.bathrooms, 2)),
      living: 1,
      kitchen: 1,
      others: 2,
    },
  };
}

/**
 * Layout 4 (C-Shape): C-Shaklli Terassali Oilaviy Qo‘rg‘on (C-Shape Terrace Pavilion)
 * Rear-opening C-polygon wrapping a central open veranda flanked by Guest Wing and Family Wing
 */
function buildCShapeTerracePavilionLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  // Rear central open terrace carved out of top center (y: 0..verandaY, x: wingL..wingR)
  const wingL = Number((W * 0.34).toFixed(3));
  const wingR = Number((W * 0.66).toFixed(3));
  const verandaY = Number((D * 0.48).toFixed(3));

  // 8-Wall Rear-Open C-Polygon
  walls.push(makeWall('p_b', 0, D, W, D, true)); // Full front facade
  walls.push(makeWall('p_l', 0, 0, 0, D, true)); // Left facade
  walls.push(makeWall('p_t_l', 0, 0, wingL, 0, true)); // Left rear wing tip
  walls.push(makeWall('p_v_l', wingL, 0, wingL, verandaY, true)); // Veranda left wall
  walls.push(makeWall('p_v_b', wingL, verandaY, wingR, verandaY, true)); // Veranda main glazed wall
  walls.push(makeWall('p_v_r', wingR, 0, wingR, verandaY, true)); // Veranda right wall
  walls.push(makeWall('p_t_r', wingR, 0, W, 0, true)); // Right rear wing tip
  walls.push(makeWall('p_r', W, 0, W, D, true)); // Right facade

  // Main Front Entrance & Panoramic Veranda Opening
  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.5, 1.1, 2.1, 0, false));
  openings.push(makeOpening('op_veranda', 'p_v_b', 'door', 0.5, 1.8, 2.1, 0, false));

  // Internal Walls
  const frontSplitY = Number((D * 0.54).toFixed(3));
  walls.push(makeWall('div_l_v', wingL, verandaY, wingL, D, false));
  walls.push(makeWall('div_r_v', wingR, verandaY, wingR, D, false));
  walls.push(makeWall('div_l_h', 0, frontSplitY, wingL, frontSplitY, false));
  walls.push(makeWall('div_r_h', wingR, frontSplitY, W, frontSplitY, false));

  // Doors
  openings.push(makeOpening('d_guest', 'div_l_v', 'door', 0.5, 1.0, 2.1, 0, true));
  openings.push(makeOpening('d_family', 'div_r_v', 'door', 0.5, 0.95, 2.1, 0, false));
  openings.push(makeOpening('d_kit', 'div_l_h', 'door', 0.5, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_bed2', 'div_r_h', 'door', 0.5, 0.9, 2.1, 0, true));

  // Windows
  openings.push(makeOpening('w_b_l', 'p_b', 'window', 0.17, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_b_r', 'p_b', 'window', 0.83, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_l_rear', 'p_l', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_r_rear', 'p_r', 'window', 0.25, 1.4, 1.4, 0.9));
  openings.push(makeOpening('w_v_l', 'p_v_l', 'window', 0.5, 1.4, 1.4, 0.9));

  rooms.push(makeRoom('r_hall', rn.tambur, W * 0.5, (verandaY + D) / 2, '#06b6d4'));
  rooms.push(makeRoom('r_liv', rn.living, wingL * 0.5, (frontSplitY + D) / 2, '#3b82f6'));
  rooms.push(
    makeRoom(
      'r_kit',
      p.includeSummerKitchen ? rn.summerKitchen : rn.diningKitchen,
      wingL * 0.5,
      frontSplitY * 0.5,
      '#10b981'
    )
  );
  rooms.push(makeRoom('r_master', rn.masterBed, (wingR + W) / 2, (frontSplitY + D) / 2, '#8b5cf6'));
  rooms.push(
    makeRoom(
      'r_bed2',
      p.includeKidsRoom ? rn.kidsRoom : rn.bedroom(2),
      (wingR + W) / 2,
      frontSplitY * 0.5,
      '#a855f7'
    )
  );
  rooms.push(makeRoom('r_terr', rn.terrace, W * 0.5, verandaY * 0.5, '#f59e0b'));

  const cutArea = (wingR - wingL) * verandaY;
  const areaRatio = Number((1 - cutArea / (W * D)).toFixed(3));

  return {
    walls,
    openings,
    rooms,
    areaRatio,
    roomCounts: {
      bedrooms: Math.max(2, Math.min(p.bedrooms, 3)),
      bathrooms: Math.max(1, Math.min(p.bathrooms, 2)),
      living: 1,
      kitchen: 1,
      others: 2,
    },
  };
}

/**
 * Layout 7: Skandinaviya Barnhouse Uslubi (Scandi Linear Daylight Barnhouse)
 */
function buildScandiBarnhouseLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.25, 1.0, 2.1, 0, false));

  // Linear barnhouse spine: left 48% open double-height salon+kitchen, right 52% quiet linear sleeping block
  const spineX = Number((W * 0.48).toFixed(3));
  const midY = Number((D * 0.5).toFixed(3));
  const bathX = Number((spineX + (W - spineX) * 0.34).toFixed(3));

  walls.push(makeWall('w_spine', spineX, 0, spineX, D, false));
  walls.push(makeWall('w_r_mid', spineX, midY, W, midY, false));
  walls.push(makeWall('w_bath_v', bathX, 0, bathX, midY, false));

  openings.push(makeOpening('d_bed1', 'w_spine', 'door', 0.72, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_bath', 'w_spine', 'door', 0.28, 0.8, 2.1, 0, false));
  openings.push(makeOpening('d_bed2', 'w_r_mid', 'door', 0.72, 0.9, 2.1, 0, true));

  // Wide Barnhouse Gable Windows
  openings.push(makeOpening('w_l_1', 'p_l', 'window', 0.3, 1.8, 1.6, 0.7));
  openings.push(makeOpening('w_l_2', 'p_l', 'window', 0.72, 1.8, 1.6, 0.7));
  openings.push(makeOpening('w_t_1', 'p_t', 'window', 0.24, 1.8, 1.6, 0.7));
  openings.push(makeOpening('w_r_1', 'p_r', 'window', 0.26, 1.5, 1.4, 0.9));
  openings.push(makeOpening('w_r_2', 'p_r', 'window', 0.74, 1.5, 1.4, 0.9));

  rooms.push(makeRoom('r_liv', rn.openLiving, spineX * 0.5, D * 0.68, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.diningKitchen, spineX * 0.5, D * 0.24, '#10b981'));
  rooms.push(makeRoom('r_master', rn.masterBed, (spineX + W) / 2, (midY + D) / 2, '#8b5cf6'));
  rooms.push(makeRoom('r_bath', rn.bath, (spineX + bathX) / 2, midY * 0.5, '#0ea5e9'));
  rooms.push(
    makeRoom(
      'r_bed2',
      p.includeKidsRoom ? rn.kidsRoom : rn.bedroom(2),
      (bathX + W) / 2,
      midY * 0.5,
      '#a855f7'
    )
  );

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: Math.max(2, Math.min(p.bedrooms, 3)),
      bathrooms: Math.max(1, Math.min(p.bathrooms, 2)),
      living: 1,
      kitchen: 1,
      others: 0,
    },
  };
}

/**
 * Layout 8: Wright Prairie Gorizontal Villa (Gallery Corridor + Garden-Facing Rooms)
 */
function buildPrairieVillaLayout(p: HouseGeneratorParams): InternalDraft {
  const { width: W, depth: D, language } = p;
  const rn = getRoomNames(language);
  const walls: Wall[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];

  walls.push(makeWall('p_t', 0, 0, W, 0, true));
  walls.push(makeWall('p_b', 0, D, W, D, true));
  walls.push(makeWall('p_l', 0, 0, 0, D, true));
  walls.push(makeWall('p_r', W, 0, W, D, true));

  openings.push(makeOpening('op_ent', 'p_b', 'door', 0.5, 1.1, 2.1, 0, false));

  // Horizontal gallery spine across the middle (y between 0.44D and 0.58D)
  const gY1 = Number((D * 0.44).toFixed(3));
  const gY2 = Number((D * 0.58).toFixed(3));
  const x1 = Number((W * 0.34).toFixed(3));
  const x2 = Number((W * 0.68).toFixed(3));

  walls.push(makeWall('gal_t', 0, gY1, W, gY1, false));
  walls.push(makeWall('gal_b_l', 0, gY2, W * 0.42, gY2, false));
  walls.push(makeWall('gal_b_r', W * 0.58, gY2, W, gY2, false));
  walls.push(makeWall('top_d1', x1, 0, x1, gY1, false));
  walls.push(makeWall('top_d2', x2, 0, x2, gY1, false));
  walls.push(makeWall('bot_d1', x1, gY2, x1, D, false));

  openings.push(makeOpening('d_top1', 'gal_t', 'door', 0.18, 0.9, 2.1, 0, false));
  openings.push(makeOpening('d_top2', 'gal_t', 'door', 0.5, 0.85, 2.1, 0, false));
  openings.push(makeOpening('d_top3', 'gal_t', 'door', 0.82, 0.9, 2.1, 0, true));
  openings.push(makeOpening('d_bot1', 'gal_b_l', 'door', 0.5, 0.95, 2.1, 0, false));

  // Horizontal Ribbon Windows
  openings.push(makeOpening('w_t_1', 'p_t', 'window', 0.17, 1.5, 1.4, 0.9));
  openings.push(makeOpening('w_t_3', 'p_t', 'window', 0.84, 1.6, 1.4, 0.9));
  openings.push(makeOpening('w_b_r', 'p_b', 'window', 0.8, 2.0, 1.5, 0.8));
  openings.push(makeOpening('w_l', 'p_l', 'window', 0.78, 1.5, 1.4, 0.9));
  openings.push(makeOpening('w_r', 'p_r', 'window', 0.78, 1.6, 1.4, 0.9));

  rooms.push(makeRoom('r_gal', rn.hallway, W * 0.5, (gY1 + gY2) / 2, '#06b6d4'));
  rooms.push(makeRoom('r_liv', rn.living, (x1 + W) / 2, (gY2 + D) / 2, '#3b82f6'));
  rooms.push(makeRoom('r_kit', rn.kitchen, x1 * 0.5, (gY2 + D) / 2, '#10b981'));
  rooms.push(makeRoom('r_master', rn.masterBed, (x2 + W) / 2, gY1 * 0.5, '#8b5cf6'));
  rooms.push(makeRoom('r_bath', rn.bath, (x1 + x2) / 2, gY1 * 0.5, '#0ea5e9'));
  rooms.push(
    makeRoom(
      'r_bed2',
      p.includeKidsRoom ? rn.kidsRoom : rn.bedroom(2),
      x1 * 0.5,
      gY1 * 0.5,
      '#a855f7'
    )
  );

  return {
    walls,
    openings,
    rooms,
    roomCounts: {
      bedrooms: Math.max(2, Math.min(p.bedrooms, 3)),
      bathrooms: Math.max(1, Math.min(p.bathrooms, 2)),
      living: 1,
      kitchen: 1,
      others: 1,
    },
  };
}

/**
 * Main Parametric Layout Engine:
 * Generates 12 distinct architect-grade multi-shape (L-Shape, C-Shape, Modern Rectangle) variants
 */
export function generateHouseVariants(params: HouseGeneratorParams): GeneratedFloorplanVariant[] {
  const { width, depth, language, entranceSide } = params;
  const baseAreaSqm = width * depth;

  const isRu = language === 'ru';

  const archetypesConfig: Array<{
    id: string;
    styleKey: string;
    shapeType: BuildingShapeType;
    badgeText: string;
    highlightTags: string[];
    title: string;
    description: string;
    builder: (p: HouseGeneratorParams) => InternalDraft;
  }> = [
    {
      id: 'var_l_courtyard',
      styleKey: 'villa',
      shapeType: 'l-shape',
      badgeText: isRu ? 'L-Образный · Дворик' : 'L-Shaklli · Hovli',
      highlightTags: isRu
        ? ['Солнечный дворик', 'Тихие спальни']
        : ['Quyosh tushishi', 'Shovqin himoyasi'],
      title: isRu ? 'L-Образная Вилла с Двориком' : 'L-Shaklli Hovli Villa',
      description: isRu
        ? 'Два перпендикулярных крыла охватывают солнечную террасу: просторный зал слева и приватные спальни в глубине.'
        : 'Mehmonxona va yotoqxona qanotlari quyoshli ichki bog‘ terassasini shamol va ko‘cha shovqinidan himoya qiladi.',
      builder: buildLShapeCourtyardLayout,
    },
    {
      id: 'var_l_corner_modern',
      styleKey: 'modern',
      shapeType: 'l-shape',
      badgeText: isRu ? 'L-Образный · Модерн' : 'L-Shaklli · Zamonaviy',
      highlightTags: isRu
        ? ['Панорамный зал', 'Угловой свет']
        : ['Panoramali zal', 'Quyosh tushishi'],
      title: isRu ? 'L-Образный Современный Угловой Дом' : 'L-Shaklli Burchakli Zamonaviy Uy',
      description: isRu
        ? 'Панорамная угловая гостиная с окнами на две стороны и изолированное спальное крыло с приватным двориком.'
        : 'Ikki tomonga qaragan panoramali burchak saloni va alohida sokin yotoqxona qanotiga ega zamonaviy L-reja.',
      builder: buildLShapeCornerModernLayout,
    },
    {
      id: 'var_c_courtyard',
      styleKey: 'villa',
      shapeType: 'c-shape',
      badgeText: isRu ? 'C / П-Образный · Двор' : 'C-Shaklli · Ichki Hovli',
      highlightTags: isRu
        ? ['Защита от шума', 'Приватный двор']
        : ['Shovqin himoyasi', 'Xususiy hovli'],
      title: isRu ? 'C-Образный Дом с Внутренним Двором' : 'C-Shaklli Markaziy Hovlili Uy',
      description: isRu
        ? 'Классическая П-образная архитектура с защищенным внутренним двориком в центре, идеально закрытым от улицы.'
        : 'O‘zbek va O‘rta Yer dengizi an’anasidagi П-shaklli reja: markaziy ichki hovli ko‘cha shovqinidan to‘liq himoyalangan.',
      builder: buildCShapeCourtyardLayout,
    },
    {
      id: 'var_c_terrace_pavilion',
      styleKey: 'premium',
      shapeType: 'c-shape',
      badgeText: isRu ? 'C-Образный · Веранда' : 'C-Shaklli · Terassa',
      highlightTags: isRu
        ? ['Центральная веранда', 'Гостевое крыло']
        : ['Keng ayvon', 'Mehmon qanoti'],
      title: isRu ? 'C-Образная Семейная Резиденция с Верандой' : 'C-Shaklli Terassali Oilaviy Qo‘rg‘on',
      description: isRu
        ? 'Открытая центральная веранда, обрамленная гостевым залом слева и уютным семейным спальным крылом справа.'
        : 'Markaziy ochiq ayvon atrofida chapda mehmonxona-oshxona, o‘ngda esa tinch oilaviy yotoqxonalar joylashgan.',
      builder: buildCShapeTerracePavilionLayout,
    },
    {
      id: 'var_open_space',
      styleKey: 'modern',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Open-Space' : 'Zamonaviy Open-Space',
      highlightTags: isRu
        ? ['Максимум света', 'Единый зал']
        : ['Quyosh tushishi', 'Ochiq kenglik'],
      title: isRu ? 'Современная Open-Space Вилла' : 'Zamonaviy Open-Space Villa',
      description: isRu
        ? 'Просторная объединенная гостиная-студия с кухней и панорамными окнами, спальни вынесены в тихую заднюю часть.'
        : 'Keng yorug‘ zal-oshxona studiyasi old qismda, sokin yotoqxonalar esa uyning orqa qismida qulay joylashtirilgan.',
      builder: buildOpenSpaceLayout,
    },
    {
      id: 'var_split_wing',
      styleKey: 'premium',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Master Suite' : 'Ikki Qanotli',
      highlightTags: isRu
        ? ['Акустика спален', 'Master Suite']
        : ['Shovqin himoyasi', 'Master Suite'],
      title: isRu ? 'Двукрылая Вилла (Split-Wing Master)' : 'Ikki Qanotli (Split-Wing Master Suite)',
      description: isRu
        ? 'Хозяйская спальня со своим санузлом изолирована в левом крыле, а детские комнаты — на противоположной стороне.'
        : 'Ota-onalar yotoqxonasi va bolalar xonalari uyning qarama-qarshi qanotlarida akustik jihatdan ajratilgan.',
      builder: buildSplitWingLayout,
    },
    {
      id: 'var_scandi_barnhouse',
      styleKey: 'modern',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Барнхаус' : 'Barnhouse',
      highlightTags: isRu
        ? ['Сканди-свет', 'Эконом-стройка']
        : ['Quyosh tushishi', 'Tejamkor qurilish'],
      title: isRu ? 'Скандинавский Барнхаус' : 'Skandinaviya Barnhouse Uslubi',
      description: isRu
        ? 'Чистое линейное зонирование с высокими панорамными окнами в гостиной и рациональным спальным блоком.'
        : 'Toza zamonaviy chiziqli reja: bir tomonda keng yorug‘ salon, ikkinchi tomonda ixcham yotoqxona va sanuzellar.',
      builder: buildScandiBarnhouseLayout,
    },
    {
      id: 'var_prairie_villa',
      styleKey: 'villa',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Прари Вилла' : 'Prairie Villa',
      highlightTags: isRu
        ? ['Галерея-холл', 'Вид на сад']
        : ['Keng galereya', 'Bog‘ manzarasi'],
      title: isRu ? 'Горизонтальная Вилла Райта (Prairie)' : 'Wright Prairie Gorizontal Villa',
      description: isRu
        ? 'Широкий парадный холл-галерея соединяет светлую гостиную с видом на сад и изолированные спальни.'
        : 'Keng kirish galereyasi orqali bog‘ga qaragan yorug‘ xonalar va alohida yotoqxonalarga erkin o‘tish imkoniyati.',
      builder: buildPrairieVillaLayout,
    },
    {
      id: 'var_compact_european',
      styleKey: 'compact',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Эко-Компакт' : 'Kompakt Yevropa',
      highlightTags: isRu
        ? ['Коридор <6%', 'Эконом-стройка']
        : ['Tejamkor qurilish', 'Yo‘lak <6%'],
      title: isRu ? 'Компактный Умный Европейский Дом' : 'Kompakt Aqlli Yevropa Loyihasi',
      description: isRu
        ? 'Минимум потерь на коридоры (<6%) и максимум полезной жилой площади — экономия бюджета на строительстве и отоплении.'
        : 'Bekorchi yo‘laklar 6% dan kam: har bir kvadrat metr foydali yashash maydoni va tejamkor qurilish uchun hisoblangan.',
      builder: buildCompactEuropeanLayout,
    },
    {
      id: 'var_culinary_hub',
      styleKey: 'hospitality',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Гостеприимство' : 'Mehmondo‘st Uy',
      highlightTags: isRu
        ? ['Большой зал', 'Летняя кухня']
        : ['Katta zal', 'Yozgi oshxona'],
      title: isRu ? 'Просторный Гостеприимный Семейный Дом' : 'Keng Mehmondo‘st Oilaviy Uy',
      description: isRu
        ? 'Увеличенный парадный зал, просторная кухня-столовая и удобный выход в летнюю кухню для больших семейных торжеств.'
        : 'Katta mehmonxona, keng oshxona-dasturxonxona va yozgi oshxonaga qulay chiqish bilan jihozlangan oilaviy reja.',
      builder: buildCulinaryHubLayout,
    },
    {
      id: 'var_utility_garage',
      styleKey: 'utility',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Гараж + Котельная' : 'Garaj & Qozonxona',
      highlightTags: isRu
        ? ['Теплый гараж', 'Котельная']
        : ['Ichki garaj', 'Qozonxona bloki'],
      title: isRu ? 'Современный Дом с Гаражом и Техблоком' : 'Garaj va Texnik Blokli Zamonaviy Uy',
      description: isRu
        ? 'Интегрированный гараж, отдельная котельная и буферная прихожая для максимального бытового удобства круглый год.'
        : 'Uyga ulangan garaj, alohida qozonxona (katelnaya) va issiqlikni saqlovchi tambur-dahlizga ega amaliy loyiha.',
      builder: buildUtilityGarageLayout,
    },
    {
      id: 'var_symmetrical',
      styleKey: 'classic',
      shapeType: 'rectangle',
      badgeText: isRu ? 'Классика' : 'Klassik Kottej',
      highlightTags: isRu
        ? ['Симметрия', 'Парадный вход']
        : ['Simmetrik reja', 'Klassik fasad'],
      title: isRu ? 'Симметричный Классический Коттедж' : 'Simmetrik Klassik Kottej',
      description: isRu
        ? 'Сбалансированный центральный тамбур с классическим симметричным разделением на дневную и ночную зоны.'
        : 'Markaziy hashamatli kirish tamburi va har ikki tomonga muvozanatli ajratilgan kun/tun qanotlari.',
      builder: buildSymmetricalLayout,
    },
  ];

  const variants: GeneratedFloorplanVariant[] = [];

  for (const item of archetypesConfig) {
    try {
      // 1. Generate base architectural geometry & apply chosen entrance orientation
      const rawDraft = item.builder(params);
      const draft = applyEntranceOrientation(rawDraft, width, entranceSide);

      // 2. Perform automated T-Junction wall splitting for independent 3D room-by-room painting
      const splitResult = splitWallsAtIntersections(draft.walls, draft.openings, 0.18);

      // 3. Auto-furnish rooms with realistic starter 3D furniture, curtains & plants
      const furnishResult = autoFurnishFloorplan(
        draft.rooms,
        splitResult.walls,
        [],
        splitResult.openings
      );

      // 4. Calculate accurate footprint area (accounting for L / C courtyard cutouts)
      const areaRatio = draft.areaRatio ?? 1.0;
      const effectiveAreaSqm = Number((baseAreaSqm * areaRatio).toFixed(1));
      const budget = calculateBudgetRange(effectiveAreaSqm);

      variants.push({
        id: item.id,
        title: item.title,
        styleKey: item.styleKey,
        shapeType: item.shapeType,
        badgeText: item.badgeText,
        highlightTags: item.highlightTags,
        description: item.description,
        width,
        depth,
        totalAreaSqm: effectiveAreaSqm,
        estimatedCostMinUsd: budget.minUsd,
        estimatedCostMaxUsd: budget.maxUsd,
        roomCounts: draft.roomCounts,
        walls: splitResult.walls,
        openings: splitResult.openings,
        rooms: draft.rooms,
        furniture: furnishResult.newFurniture,
      });
    } catch (err) {
      console.error(`Failed to generate variant ${item.id}:`, err);
    }
  }

  return variants;
}
