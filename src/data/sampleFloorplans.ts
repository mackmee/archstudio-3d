import { Wall, Opening, Room, PlacedFurniture } from '@/types/floorplan';
import { splitWallsAtIntersections } from '@/lib/wallGeometry';
import { autoFurnishFloorplan } from '@/lib/autoFurnish';

export interface SampleFloorplanPreset {
  id: string;
  titleUz: string;
  titleRu: string;
  badgeUz: string;
  badgeRu: string;
  width: number;
  depth: number;
  totalAreaSqm: number;
  roomCounts: {
    bedrooms: number;
    bathrooms: number;
    living: number;
  };
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: PlacedFurniture[];
}

function w(id: string, x1: number, y1: number, x2: number, y2: number, ext = false): Wall {
  return {
    id,
    start: { x: Number(x1.toFixed(2)), y: Number(y1.toFixed(2)) },
    end: { x: Number(x2.toFixed(2)), y: Number(y2.toFixed(2)) },
    thickness: ext ? 0.24 : 0.15,
    materialLeftId: ext ? 'paint_warm_greige' : 'paint_pure_white',
    materialRightId: 'paint_pure_white',
  };
}

function op(
  id: string,
  wallId: string,
  type: 'door' | 'window',
  positionRatio: number,
  width: number,
  flip = false
): Opening {
  return {
    id,
    wallId,
    type,
    positionRatio,
    width,
    height: type === 'door' ? 2.1 : 1.45,
    sillHeight: type === 'door' ? 0 : 0.85,
    flip,
  };
}

function buildPreset(
  meta: Omit<SampleFloorplanPreset, 'walls' | 'openings' | 'rooms' | 'furniture'>,
  rawWalls: Wall[],
  rawOpenings: Opening[],
  rawRooms: Room[]
): SampleFloorplanPreset {
  const split = splitWallsAtIntersections(rawWalls, rawOpenings, 0.15);
  const furnished = autoFurnishFloorplan(rawRooms, split.walls, [], split.openings);
  return {
    ...meta,
    walls: split.walls,
    openings: split.openings,
    rooms: rawRooms,
    furniture: furnished.newFurniture,
  };
}

export function getSampleFloorplans(language: 'uz' | 'ru'): SampleFloorplanPreset[] {
  const isRu = language === 'ru';

  // 1. 2-Xonali Zamonaviy Kvartira (72 m² — 9m × 8m)
  const sample72 = buildPreset(
    {
      id: 'sample_2room_72',
      titleUz: '2-Xonali Zamonaviy Kvartira',
      titleRu: '2-Комн. Современная Квартира',
      badgeUz: '2 xona · 72 m²',
      badgeRu: '2 комн · 72 м²',
      width: 9,
      depth: 8,
      totalAreaSqm: 72,
      roomCounts: { bedrooms: 1, bathrooms: 1, living: 1 },
    },
    [
      w('s1_t', 0, 0, 9, 0, true),
      w('s1_b', 0, 8, 9, 8, true),
      w('s1_l', 0, 0, 0, 8, true),
      w('s1_r', 9, 0, 9, 8, true),
      // Main vertical divider
      w('s1_v1', 4.8, 0, 4.8, 8, false),
      // Left horizontal divider (Living front, Kitchen rear)
      w('s1_h1', 0, 3.4, 4.8, 3.4, false),
      // Right horizontal divider (Master Bed rear, Bath & Hallway front)
      w('s1_h2', 4.8, 4.6, 9, 4.6, false),
      w('s1_v2', 6.8, 4.6, 6.8, 8, false),
    ],
    [
      op('s1_ent', 's1_b', 'door', 0.64, 0.95, false),
      op('s1_dliv', 's1_v1', 'door', 0.72, 0.9, true),
      op('s1_dkit', 's1_h1', 'door', 0.78, 0.85, false),
      op('s1_dbed', 's1_h2', 'door', 0.24, 0.9, false),
      op('s1_dbath', 's1_v2', 'door', 0.5, 0.75, false),
      op('s1_wliv', 's1_l', 'window', 0.72, 1.8),
      op('s1_wkit', 's1_t', 'window', 0.25, 1.5),
      op('s1_wbed', 's1_r', 'window', 0.28, 1.6),
    ],
    [
      { id: 's1_r1', name: isRu ? 'Гостиная' : 'Mehmonxona', x: 2.4, y: 5.7 },
      { id: 's1_r2', name: isRu ? 'Кухня' : 'Oshxona', x: 2.4, y: 1.7 },
      { id: 's1_r3', name: isRu ? 'Спальня' : 'Yotoqxona', x: 6.9, y: 2.3 },
      { id: 's1_r4', name: isRu ? 'Ванная' : 'Hammom', x: 7.9, y: 6.3 },
      { id: 's1_r5', name: isRu ? 'Прихожая' : 'Dahliz', x: 5.8, y: 6.3 },
    ]
  );

  // 2. 3-Xonali Oilaviy Kvartira (96 m² — 12m × 8m)
  const sample96 = buildPreset(
    {
      id: 'sample_3room_96',
      titleUz: '3-Xonali Oilaviy Kvartira',
      titleRu: '3-Комн. Семейная Квартира',
      badgeUz: '3 xona · 96 m²',
      badgeRu: '3 комн · 96 м²',
      width: 12,
      depth: 8,
      totalAreaSqm: 96,
      roomCounts: { bedrooms: 2, bathrooms: 1, living: 1 },
    },
    [
      w('s2_t', 0, 0, 12, 0, true),
      w('s2_b', 0, 8, 12, 8, true),
      w('s2_l', 0, 0, 0, 8, true),
      w('s2_r', 12, 0, 12, 8, true),
      // Central hallway corridor
      w('s2_hl', 4.6, 0, 4.6, 8, false),
      w('s2_hr', 6.4, 0, 6.4, 8, false),
      // Left wing: Living (front) & Kitchen (rear)
      w('s2_lh', 0, 3.4, 4.6, 3.4, false),
      // Right wing: Bedroom 1 (front), Bedroom 2 (rear), Bathroom in rear-center
      w('s2_rh', 6.4, 4.0, 12, 4.0, false),
      w('s2_bh', 4.6, 2.4, 6.4, 2.4, false),
    ],
    [
      op('s2_ent', 's2_b', 'door', 0.46, 1.0, false),
      op('s2_dliv', 's2_hl', 'door', 0.72, 0.95, true),
      op('s2_dkit', 's2_hl', 'door', 0.25, 0.85, false),
      op('s2_db1', 's2_hr', 'door', 0.75, 0.9, false),
      op('s2_db2', 's2_hr', 'door', 0.28, 0.9, true),
      op('s2_dbath', 's2_bh', 'door', 0.5, 0.75, false),
      op('s2_wliv1', 's2_l', 'window', 0.72, 1.8),
      op('s2_wkit', 's2_t', 'window', 0.18, 1.5),
      op('s2_wb1', 's2_r', 'window', 0.75, 1.6),
      op('s2_wb2', 's2_r', 'window', 0.25, 1.6),
    ],
    [
      { id: 's2_r1', name: isRu ? 'Гостиная' : 'Mehmonxona', x: 2.3, y: 5.7 },
      { id: 's2_r2', name: isRu ? 'Кухня' : 'Oshxona', x: 2.3, y: 1.7 },
      { id: 's2_r3', name: isRu ? 'Спальня 1' : '1-Yotoqxona', x: 9.2, y: 6.0 },
      { id: 's2_r4', name: isRu ? 'Спальня 2' : '2-Yotoqxona', x: 9.2, y: 2.0 },
      { id: 's2_r5', name: isRu ? 'Ванная' : 'Hammom', x: 5.5, y: 1.2 },
      { id: 's2_r6', name: isRu ? 'Коридор' : 'Dahliz', x: 5.5, y: 5.2 },
    ]
  );

  // 3. 4-Xonali Keng Xonadon (135 m² — 15m × 9m)
  const sample135 = buildPreset(
    {
      id: 'sample_4room_135',
      titleUz: '4-Xonali Keng Xonadon',
      titleRu: '4-Комн. Просторная Квартира',
      badgeUz: '4 xona · 135 m²',
      badgeRu: '4 комн · 135 м²',
      width: 15,
      depth: 9,
      totalAreaSqm: 135,
      roomCounts: { bedrooms: 3, bathrooms: 2, living: 1 },
    },
    [
      w('s3_t', 0, 0, 15, 0, true),
      w('s3_b', 0, 9, 15, 9, true),
      w('s3_l', 0, 0, 0, 9, true),
      w('s3_r', 15, 0, 15, 9, true),
      // Horizontal corridor across middle
      w('s3_ct', 0, 4.0, 15, 4.0, false),
      w('s3_cb', 4.6, 5.5, 11.2, 5.5, false),
      // Top wing: Kitchen + 2 Bedrooms
      w('s3_tv1', 4.6, 0, 4.6, 4.0, false),
      w('s3_tv2', 9.8, 0, 9.8, 4.0, false),
      // Bottom wing: Large Living (left), Master Bed (right), Baths (middle)
      w('s3_bv1', 5.8, 5.5, 5.8, 9.0, false),
      w('s3_bv2', 8.4, 5.5, 8.4, 9.0, false),
      w('s3_bv3', 10.6, 5.5, 10.6, 9.0, false),
    ],
    [
      op('s3_ent', 's3_b', 'door', 0.47, 1.05, false),
      op('s3_dkit', 's3_ct', 'door', 0.16, 0.9, false),
      op('s3_db1', 's3_ct', 'door', 0.48, 0.9, false),
      op('s3_db2', 's3_ct', 'door', 0.82, 0.9, true),
      op('s3_dbath1', 's3_cb', 'door', 0.62, 0.8, false),
      op('s3_dmb', 's3_bv3', 'door', 0.35, 0.9, false),
      op('s3_wliv', 's3_b', 'window', 0.2, 2.2),
      op('s3_wkit', 's3_t', 'window', 0.16, 1.6),
      op('s3_wb1', 's3_t', 'window', 0.48, 1.6),
      op('s3_wb2', 's3_t', 'window', 0.82, 1.6),
      op('s3_wmb', 's3_r', 'window', 0.72, 1.8),
    ],
    [
      { id: 's3_r1', name: isRu ? 'Большая гостиная' : 'Katta Mehmonxona', x: 2.9, y: 6.7 },
      { id: 's3_r2', name: isRu ? 'Кухня-столовая' : 'Oshxona', x: 2.3, y: 2.0 },
      { id: 's3_r3', name: isRu ? 'Хозяйская спальня' : 'Ota-onalar yotoqxonasi', x: 12.8, y: 7.0 },
      { id: 's3_r4', name: isRu ? 'Спальня 2' : '2-Yotoqxona', x: 7.2, y: 2.0 },
      { id: 's3_r5', name: isRu ? 'Спальня 3' : '3-Yotoqxona', x: 12.4, y: 2.0 },
      { id: 's3_r6', name: isRu ? 'Ванная' : 'Hammom', x: 9.5, y: 7.2 },
      { id: 's3_r7', name: isRu ? 'Холл' : 'Dahliz', x: 7.1, y: 7.2 },
    ]
  );

  // 4. Hovli Villa Loyihasi (180 m² — 15m × 12m with Covered Terrace)
  const sample180 = buildPreset(
    {
      id: 'sample_villa_180',
      titleUz: 'Hovli Villa Loyihasi',
      titleRu: 'Проект Загородной Виллы',
      badgeUz: 'Villa · 180 m²',
      badgeRu: 'Вилла · 180 м²',
      width: 15,
      depth: 12,
      totalAreaSqm: 180,
      roomCounts: { bedrooms: 3, bathrooms: 2, living: 1 },
    },
    [
      // Outer perimeter with inset rear-right covered terrace (5m x 4m)
      w('s4_b', 0, 12, 15, 12, true),
      w('s4_l', 0, 0, 0, 12, true),
      w('s4_t1', 0, 0, 10, 0, true),
      w('s4_r1', 15, 4, 15, 12, true),
      w('s4_ter_v', 10, 0, 10, 4, true),
      w('s4_ter_h', 10, 4, 15, 4, true),
      // Main central vertical partition
      w('s4_mv', 7.2, 0, 7.2, 12, false),
      // Left private wing: 3 Bedrooms + Family Bath
      w('s4_lh1', 0, 4.2, 7.2, 4.2, false),
      w('s4_lh2', 0, 8.2, 7.2, 8.2, false),
      w('s4_bath_v', 4.4, 4.2, 4.4, 8.2, false),
      // Right public wing: Grand Living (front) + Kitchen-Dining (mid, opening to Terrace)
      w('s4_rh1', 7.2, 7.6, 15, 7.6, false),
    ],
    [
      op('s4_ent', 's4_b', 'door', 0.6, 1.2, false),
      op('s4_ter_d', 's4_ter_h', 'door', 0.5, 1.6, false),
      op('s4_dkit', 's4_rh1', 'door', 0.3, 1.2, false),
      op('s4_db1', 's4_mv', 'door', 0.84, 0.9, true),
      op('s4_db2', 's4_mv', 'door', 0.18, 0.9, true),
      op('s4_dbath', 's4_mv', 'door', 0.52, 0.8, true),
      op('s4_dbed3', 's4_bath_v', 'door', 0.5, 0.85, false),
      op('s4_wliv1', 's4_b', 'window', 0.84, 2.2),
      op('s4_wliv2', 's4_r1', 'window', 0.72, 2.0),
      op('s4_wkit', 's4_r1', 'window', 0.22, 1.6),
      op('s4_wb1', 's4_l', 'window', 0.84, 1.6),
      op('s4_wb2', 's4_l', 'window', 0.18, 1.6),
      op('s4_wb3', 's4_l', 'window', 0.52, 1.4),
    ],
    [
      { id: 's4_r1', name: isRu ? 'Парадная гостиная' : 'Katta Mehmonxona', x: 11.1, y: 9.8 },
      { id: 's4_r2', name: isRu ? 'Кухня-столовая' : 'Keng Oshxona', x: 11.1, y: 5.8 },
      { id: 's4_r3', name: isRu ? 'Терраса / Айван' : 'Terassa / Ayvon', x: 12.5, y: 2.0 },
      { id: 's4_r4', name: isRu ? 'Хозяйская спальня' : 'Ota-onalar yotoqxonasi', x: 3.6, y: 10.1 },
      { id: 's4_r5', name: isRu ? 'Спальня 2' : '2-Yotoqxona', x: 3.6, y: 2.1 },
      { id: 's4_r6', name: isRu ? 'Спальня 3' : '3-Yotoqxona', x: 2.2, y: 6.2 },
      { id: 's4_r7', name: isRu ? 'Ванная комната' : 'Hammom', x: 5.8, y: 6.2 },
    ]
  );

  return [sample72, sample96, sample135, sample180];
}
