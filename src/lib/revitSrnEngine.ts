import {
  Wall,
  Opening,
  Room,
  PlacedFurniture,
  BimWallSystem,
  BimRoofType,
  BimConstructionScope,
} from '@/types/floorplan';
import { getMaterialById, DEFAULT_WALL_MATERIAL_ID, FlooringCategory } from '@/data/materials';
import { getDoorById, formatDoorSizeMm } from '@/data/doorsCatalog';
import { getWindowById, WINDOW_FRAME_PALETTE } from '@/data/windowsCatalog';
import {
  getCeilingModelById,
  getDefaultCeilingModelForRoom,
  CeilingCatalogItem,
} from '@/data/ceilingsCatalog';
import { getFurnitureCatalogItem } from '@/data/furniture';
import { distance } from '@/lib/geometry';
import {
  hydrateRoomsFloorTopology,
  findDoorThresholdTransitions,
} from '@/lib/roomTopology';

export type BimAssemblyGroupId =
  | 'foundation'
  | 'masonry'
  | 'flooring'
  | 'finishes'
  | 'openings_roof'
  | 'furniture';

export interface BimTakeoffLineItem {
  id: string;
  priceKey: string;
  isFurniture?: boolean;
  srnCode: string;
  assemblyGroup: BimAssemblyGroupId;
  // Pro / Engineer labels
  nameUz: string;
  nameRu: string;
  layerDetailUz: string;
  layerDetailRu: string;
  // Homeowner plain-language labels
  homeownerNameUz: string;
  homeownerNameRu: string;
  homeownerNoteUz: string;
  homeownerNoteRu: string;
  netQty: number;
  wastePct: number; // e.g., 5 for 5%
  grossQty: number;
  unitUz: string;
  unitRu: string;
  unitPriceUsd: number;
  totalCostUsd: number;
}

export interface BimAssemblyGroup {
  id: BimAssemblyGroupId;
  order: number;
  srnRef: string;
  titleUz: string;
  titleRu: string;
  subtitleUz: string;
  subtitleRu: string;
  homeownerTitleUz: string;
  homeownerTitleRu: string;
  homeownerSubtitleUz: string;
  homeownerSubtitleRu: string;
  items: BimTakeoffLineItem[];
  subtotalUsd: number;
  includedInScope: boolean;
}

export interface RevitSrnTakeoffResult {
  wallSystem: BimWallSystem;
  roofType: BimRoofType;
  constructionScope: BimConstructionScope;
  metrics: {
    footprintAreaSqm: number;
    netFloorAreaSqm: number;
    exteriorWallLengthM: number;
    interiorWallLengthM: number;
    exteriorNetWallAreaSqm: number;
    interiorNetWallAreaSqm: number;
    totalOpeningsAreaSqm: number;
    totalMasonryVolumeM3: number;
    interiorFinishFacesSqm: number;
    wetRoomAreaSqm: number;
    netSkirtingLengthM: number;
    roofSurfaceAreaSqm: number;
    doorCount: number;
    windowCount: number;
    windowAreaSqm: number;
  };
  assemblies: BimAssemblyGroup[];
  structuralSubtotalUsd: number;
  finishesSubtotalUsd: number;
  materialsOnlySubtotalUsd: number;
  furnitureSubtotalUsd: number;
  grandTotalUsd: number;
  costPerSqmUsd: number;
}

export interface RevitSrnOptions {
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: PlacedFurniture[];
  ceilingHeight: number;
  floorMaterialId: string;
  ceilingMaterialId: string;
  wallSystem: BimWallSystem;
  roofType: BimRoofType;
  constructionScope: BimConstructionScope;
  customMaterialPrices?: Record<string, number>;
  customFurniturePrices?: Record<string, number>;
}

const WET_ROOM_KEYWORDS = [
  'hammom',
  'sanuzel',
  'hojat',
  'oshxon',
  'kitchen',
  'bath',
  'wc',
  'toilet',
  'ванн',
  'сануз',
  'кухн',
  'туалет',
];

export function isWetRoomName(name: string): boolean {
  const lower = name.toLowerCase();
  return WET_ROOM_KEYWORDS.some((kw) => lower.includes(kw));
}

/**
 * Classifies each wall as Exterior Load-Bearing vs Interior Partition.
 * Uses explicit thickness (>= 0.20m), window presence, or outer perimeter envelope heuristics.
 */
export function classifyExteriorWalls(
  walls: Wall[],
  openings: Opening[] = []
): Set<string> {
  const exteriorIds = new Set<string>();
  if (walls.length === 0) return exteriorIds;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const w of walls) {
    minX = Math.min(minX, w.start.x, w.end.x);
    maxX = Math.max(maxX, w.start.x, w.end.x);
    minY = Math.min(minY, w.start.y, w.end.y);
    maxY = Math.max(maxY, w.start.y, w.end.y);
  }

  const windowWallIds = new Set(
    openings.filter((o) => o.type === 'window').map((o) => o.wallId)
  );
  const tol = 0.25;

  for (const w of walls) {
    const isThick = w.thickness >= 0.2;
    const hasWindow = windowWallIds.has(w.id);

    const onMinX = Math.abs(w.start.x - minX) < tol && Math.abs(w.end.x - minX) < tol;
    const onMaxX = Math.abs(w.start.x - maxX) < tol && Math.abs(w.end.x - maxX) < tol;
    const onMinY = Math.abs(w.start.y - minY) < tol && Math.abs(w.end.y - minY) < tol;
    const onMaxY = Math.abs(w.start.y - maxY) < tol && Math.abs(w.end.y - maxY) < tol;

    if (isThick || hasWindow || onMinX || onMaxX || onMinY || onMaxY) {
      exteriorIds.add(w.id);
    }
  }

  return exteriorIds;
}

function roundQty(val: number, decimals = 2): number {
  const p = Math.pow(10, decimals);
  return Math.round(val * p) / p;
}

/**
 * Deterministic Autodesk Revit-style Compound Layer BIM Material Takeoff
 * calibrated to Uzbekistan SRN 4.02.xx consumption norms, with both Pro and Homeowner labels.
 */
export function computeRevitSrnTakeoff(options: RevitSrnOptions): RevitSrnTakeoffResult {
  const {
    walls,
    openings,
    rooms,
    furniture,
    ceilingHeight,
    floorMaterialId,
    ceilingMaterialId,
    wallSystem,
    roofType,
    constructionScope,
    customMaterialPrices = {},
    customFurniturePrices = {},
  } = options;

  const isFullBuild = constructionScope === 'full_build';
  const exteriorWallIds = classifyExteriorWalls(walls, openings);

  const resolvePrice = (priceKey: string, defaultUsd: number, isFurn = false): number => {
    const map = isFurn ? customFurniturePrices : customMaterialPrices;
    return map[priceKey] !== undefined ? map[priceKey] : defaultUsd;
  };

  // Structural wall nominal thicknesses per SRN 4.02.08 selection
  const extNominalThickness = wallSystem === 'brick_380' ? 0.38 : 0.3;
  const intNominalThickness = wallSystem === 'brick_380' ? 0.12 : 0.15;

  let exteriorWallLengthM = 0;
  let interiorWallLengthM = 0;
  let exteriorNetWallAreaSqm = 0;
  let interiorNetWallAreaSqm = 0;
  let totalOpeningsAreaSqm = 0;
  let interiorFinishFacesSqm = 0;

  const wallFinishAreaByMat: Record<string, number> = {};

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const w of walls) {
    minX = Math.min(minX, w.start.x, w.end.x);
    maxX = Math.max(maxX, w.start.x, w.end.x);
    minY = Math.min(minY, w.start.y, w.end.y);
    maxY = Math.max(maxY, w.start.y, w.end.y);

    const len = distance(w.start, w.end);
    const grossArea = len * ceilingHeight;
    const wallOps = openings.filter((o) => o.wallId === w.id);
    const opsArea = wallOps.reduce((sum, op) => sum + op.width * op.height, 0);
    const netArea = Math.max(0, grossArea - opsArea);

    totalOpeningsAreaSqm += opsArea;

    const isExt = exteriorWallIds.has(w.id);
    if (isExt) {
      exteriorWallLengthM += len;
      exteriorNetWallAreaSqm += netArea;
      interiorFinishFacesSqm += netArea;
      const matId = w.materialLeftId || w.materialRightId || DEFAULT_WALL_MATERIAL_ID;
      wallFinishAreaByMat[matId] = (wallFinishAreaByMat[matId] || 0) + netArea;
    } else {
      interiorWallLengthM += len;
      interiorNetWallAreaSqm += netArea;
      interiorFinishFacesSqm += netArea * 2;
      const matL = w.materialLeftId || DEFAULT_WALL_MATERIAL_ID;
      const matR = w.materialRightId || DEFAULT_WALL_MATERIAL_ID;
      wallFinishAreaByMat[matL] = (wallFinishAreaByMat[matL] || 0) + netArea;
      wallFinishAreaByMat[matR] = (wallFinishAreaByMat[matR] || 0) + netArea;
    }
  }

  const bboxW = walls.length > 0 ? Math.max(0, maxX - minX) : 0;
  const bboxD = walls.length > 0 ? Math.max(0, maxY - minY) : 0;
  const rawFootprint = bboxW * bboxD;
  const wallFootprintDeduction =
    exteriorWallLengthM * extNominalThickness + interiorWallLengthM * intNominalThickness;
  const footprintAreaSqm = roundQty(rawFootprint, 1);
  const netFloorAreaSqm = roundQty(
    Math.max(rawFootprint * 0.72, rawFootprint - wallFootprintDeduction),
    1
  );

  const wetRoomCount = rooms.filter((r) => isWetRoomName(r.name)).length;
  const wetShare =
    rooms.length > 0 ? Math.min(0.45, (wetRoomCount / rooms.length) * 0.85) : 0.18;
  const wetRoomAreaSqm = roundQty(netFloorAreaSqm * wetShare, 1);

  const doorOpenings = openings.filter((o) => o.type === 'door');
  const windowOpenings = openings.filter((o) => o.type === 'window');
  const totalDoorWidths = doorOpenings.reduce((s, d) => s + d.width, 0);
  const netSkirtingLengthM = roundQty(
    Math.max(0, exteriorWallLengthM + interiorWallLengthM * 2 - totalDoorWidths * 2),
    1
  );

  const extMasonryVol = exteriorNetWallAreaSqm * extNominalThickness;
  const intMasonryVol = interiorNetWallAreaSqm * intNominalThickness;
  const totalMasonryVolumeM3 = roundQty(extMasonryVol + intMasonryVol, 2);

  const eavesFootprint = bboxW > 0 && bboxD > 0 ? (bboxW + 1.1) * (bboxD + 1.1) : 0;
  const pitchFactor = roofType === 'flat_roof' ? 1.0 : 1.18;
  const roofSurfaceAreaSqm = roundQty(eavesFootprint * pitchFactor, 1);

  const windowAreaSqm = roundQty(
    windowOpenings.reduce((s, w) => s + w.width * w.height, 0),
    2
  );

  // =========================================================================
  // ASSEMBLY 1: FOUNDATION & SEISMIC BELT (SRN 4.02.06)
  // =========================================================================
  const foundationItems: BimTakeoffLineItem[] = [];
  if (isFullBuild && walls.length > 0) {
    const loadBearingLen = exteriorWallLengthM + interiorWallLengthM * 0.4;
    const foundConcNet = loadBearingLen * 0.4 * 0.8;
    const foundConcGross = roundQty(foundConcNet * 1.03, 2);
    const pFoundConc = resolvePrice('srn_found_concrete', 72);
    foundationItems.push({
      id: 'srn_found_concrete',
      priceKey: 'srn_found_concrete',
      srnCode: 'SRN 4.02.06-01',
      assemblyGroup: 'foundation',
      nameUz: 'Tasma poydevor betoni B20 (M250)',
      nameRu: 'Бетон ленточного фундамента B20 (M250)',
      layerDetailUz: '400×800 mm temir-beton lenta',
      layerDetailRu: 'Ж/б лента 400×800 мм',
      homeownerNameUz: 'Poydevor betoni (tayyor mikser)',
      homeownerNameRu: 'Бетон для фундамента (готовый)',
      homeownerNoteUz: 'Uy tagidagi asosiy poydevor uchun, 3% zaxirasi bilan',
      homeownerNoteRu: 'Для ленточного фундамента под стенами, запас 3%',
      netQty: roundQty(foundConcNet, 2),
      wastePct: 3,
      grossQty: foundConcGross,
      unitUz: 'm³',
      unitRu: 'м³',
      unitPriceUsd: pFoundConc,
      totalCostUsd: roundQty(foundConcGross * pFoundConc, 2),
    });

    const foundRebarNet = foundConcNet * 65;
    const foundRebarGross = Math.ceil(foundRebarNet * 1.05);
    const pFoundRebar = resolvePrice('srn_found_rebar', 0.92);
    foundationItems.push({
      id: 'srn_found_rebar',
      priceKey: 'srn_found_rebar',
      srnCode: 'SRN 4.02.06-02',
      assemblyGroup: 'foundation',
      nameUz: 'Poydevor armaturasi A400 (Ø12–Ø14)',
      nameRu: 'Арматура фундамента A400 (Ø12–Ø14)',
      layerDetailUz: '65 kg/m³ seysmik karkas',
      layerDetailRu: '65 кг/м³ сейсмокаркас',
      homeownerNameUz: 'Poydevor armaturasi (temir karkas)',
      homeownerNameRu: 'Арматура для фундамента',
      homeownerNoteUz: 'Poydevorni mustahkamlash uchun, 5% zaxirasi bilan',
      homeownerNoteRu: 'Для прочного армирования фундамента, запас 5%',
      netQty: Math.round(foundRebarNet),
      wastePct: 5,
      grossQty: foundRebarGross,
      unitUz: 'kg',
      unitRu: 'кг',
      unitPriceUsd: pFoundRebar,
      totalCostUsd: roundQty(foundRebarGross * pFoundRebar, 2),
    });

    const foundHydroNet = loadBearingLen * 1.2;
    const foundHydroGross = roundQty(foundHydroNet * 1.1, 1);
    const pFoundHydro = resolvePrice('srn_found_hydro', 4.2);
    foundationItems.push({
      id: 'srn_found_hydro',
      priceKey: 'srn_found_hydro',
      srnCode: 'SRN 4.02.06-03',
      assemblyGroup: 'foundation',
      nameUz: 'Poydevor gidroizolyatsiyasi (Bitum / Ruberoid)',
      nameRu: 'Гидроизоляция фундамента (Битум / Рубероид)',
      layerDetailUz: '2 qatlam gorizontal namlik himoyasi',
      layerDetailRu: '2 слоя горизонтальной отсечки',
      homeownerNameUz: 'Namlikdan himoya (Ruberoid / Bitum)',
      homeownerNameRu: 'Защита от влаги (Рубероид / Битум)',
      homeownerNoteUz: 'Devorlarga yerdan zax o‘tmasligi uchun, 10% zaxira bilan',
      homeownerNoteRu: 'Чтобы стены не тянули сырость от земли, запас 10%',
      netQty: roundQty(foundHydroNet, 1),
      wastePct: 10,
      grossQty: foundHydroGross,
      unitUz: 'm²',
      unitRu: 'м²',
      unitPriceUsd: pFoundHydro,
      totalCostUsd: roundQty(foundHydroGross * pFoundHydro, 2),
    });

    const beltConcNet = loadBearingLen * extNominalThickness * 0.25;
    const beltConcGross = roundQty(beltConcNet * 1.03, 2);
    const pBeltConc = resolvePrice('srn_seismic_belt_conc', 74);
    foundationItems.push({
      id: 'srn_seismic_belt_conc',
      priceKey: 'srn_seismic_belt_conc',
      srnCode: 'SRN 4.02.06-04',
      assemblyGroup: 'foundation',
      nameUz: `Seysmopoyas betoni B20 (${Math.round(extNominalThickness * 1000)}×250 mm)`,
      nameRu: `Бетон сейсмопояса B20 (${Math.round(extNominalThickness * 1000)}×250 мм)`,
      layerDetailUz: '8–9 ball seysmik halqa kamar',
      layerDetailRu: 'Сейсмический пояс (8–9 баллов)',
      homeownerNameUz: 'Seysmopoyas betoni (zilzilaga chidamli kamar)',
      homeownerNameRu: 'Бетон для сейсмопояса (верхний пояс)',
      homeownerNoteUz: 'Devor tepasini mustahkam bog‘lash uchun, 3% zaxira bilan',
      homeownerNoteRu: 'Верхний бетонный пояс для сейсмостойкости, запас 3%',
      netQty: roundQty(beltConcNet, 2),
      wastePct: 3,
      grossQty: beltConcGross,
      unitUz: 'm³',
      unitRu: 'м³',
      unitPriceUsd: pBeltConc,
      totalCostUsd: roundQty(beltConcGross * pBeltConc, 2),
    });

    const beltRebarNet = beltConcNet * 75;
    const beltRebarGross = Math.ceil(beltRebarNet * 1.05);
    const pBeltRebar = resolvePrice('srn_seismic_belt_rebar', 0.92);
    foundationItems.push({
      id: 'srn_seismic_belt_rebar',
      priceKey: 'srn_seismic_belt_rebar',
      srnCode: 'SRN 4.02.06-05',
      assemblyGroup: 'foundation',
      nameUz: 'Seysmopoyas armaturasi A400 (karkas + xomut)',
      nameRu: 'Арматура сейсмопояса A400 (каркас + хомуты)',
      layerDetailUz: '75 kg/m³ uzluksiz burchak bog‘lami',
      layerDetailRu: '75 кг/м³ непрерывная вязка углов',
      homeownerNameUz: 'Seysmopoyas armaturasi',
      homeownerNameRu: 'Арматура для сейсмопояса',
      homeownerNoteUz: 'Zilzila kamarining temir karkasi uchun, 5% zaxira bilan',
      homeownerNoteRu: 'Для металлического каркаса верхнего пояса, запас 5%',
      netQty: Math.round(beltRebarNet),
      wastePct: 5,
      grossQty: beltRebarGross,
      unitUz: 'kg',
      unitRu: 'кг',
      unitPriceUsd: pBeltRebar,
      totalCostUsd: roundQty(beltRebarGross * pBeltRebar, 2),
    });
  }

  // =========================================================================
  // ASSEMBLY 2: EXTERIOR & INTERIOR WALLS (SRN 4.02.08)
  // =========================================================================
  const masonryItems: BimTakeoffLineItem[] = [];
  if (isFullBuild && totalMasonryVolumeM3 > 0) {
    if (wallSystem === 'brick_380') {
      const bricksNet = totalMasonryVolumeM3 * 394;
      const bricksGross = Math.ceil(bricksNet * 1.05);
      const pBrick = resolvePrice('srn_brick_pcs', 0.125);
      masonryItems.push({
        id: 'srn_brick_pcs',
        priceKey: 'srn_brick_pcs',
        srnCode: 'SRN 4.02.08-01',
        assemblyGroup: 'masonry',
        nameUz: 'Pishgan g‘isht (250×120×65 mm)',
        nameRu: 'Кирпич жжёный полнотелый (250×120×65 мм)',
        layerDetailUz: `380mm tashqi / 120mm ichki · ${totalMasonryVolumeM3} m³ · 394 dona/m³`,
        layerDetailRu: `380мм наруж. / 120мм внутр. · ${totalMasonryVolumeM3} м³ · 394 шт/м³`,
        homeownerNameUz: 'Pishgan g‘isht',
        homeownerNameRu: 'Жжёный кирпич',
        homeownerNoteUz: 'Tashqi va ichki devorlar uchun, 5% sinish zaxirasi bilan',
        homeownerNoteRu: 'Для наружных и внутренних стен, с запасом 5% на бой',
        netQty: Math.round(bricksNet),
        wastePct: 5,
        grossQty: bricksGross,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: pBrick,
        totalCostUsd: roundQty(bricksGross * pBrick, 2),
      });

      const mortarNet = totalMasonryVolumeM3 * 0.24;
      const mortarGross = roundQty(mortarNet * 1.04, 2);
      const pMortar = resolvePrice('srn_brick_mortar', 46);
      masonryItems.push({
        id: 'srn_brick_mortar',
        priceKey: 'srn_brick_mortar',
        srnCode: 'SRN 4.02.08-02',
        assemblyGroup: 'masonry',
        nameUz: 'Sement-qum qorishmasi M-100 (Kladka)',
        nameRu: 'Кладочный цементно-песчаный раствор М-100',
        layerDetailUz: '0.24 m³/m³ g‘isht terish qorishmasi',
        layerDetailRu: '0.24 м³/м³ кладочный раствор',
        homeownerNameUz: 'G‘isht terish qorishmasi (Sement + Qum)',
        homeownerNameRu: 'Раствор для кладки (Цемент + Песок)',
        homeownerNoteUz: 'G‘ishtlarni biriktirib terish uchun, 4% zaxira bilan',
        homeownerNoteRu: 'Для кладки кирпичных стен, с запасом 4%',
        netQty: roundQty(mortarNet, 2),
        wastePct: 4,
        grossQty: mortarGross,
        unitUz: 'm³',
        unitRu: 'м³',
        unitPriceUsd: pMortar,
        totalCostUsd: roundQty(mortarGross * pMortar, 2),
      });

      const meshNet = totalMasonryVolumeM3 * 1.25;
      const meshGross = roundQty(meshNet * 1.08, 1);
      const pMesh = resolvePrice('srn_brick_mesh', 2.4);
      masonryItems.push({
        id: 'srn_brick_mesh',
        priceKey: 'srn_brick_mesh',
        srnCode: 'SRN 4.02.08-03',
        assemblyGroup: 'masonry',
        nameUz: 'Armaturalash kladka to‘ri (Setka Ø4)',
        nameRu: 'Кладочная арматурная сетка (Ø4)',
        layerDetailUz: 'Har 4 qator g‘isht orasiga',
        layerDetailRu: 'Через каждые 4 ряда кладки',
        homeownerNameUz: 'G‘isht orasiga temir to‘r (Setka)',
        homeownerNameRu: 'Кладочная сетка',
        homeownerNoteUz: 'Devor yorilmasligi uchun har 4 qatorda qo‘yiladi',
        homeownerNoteRu: 'Укладывается каждые 4 ряда для прочности стен',
        netQty: roundQty(meshNet, 1),
        wastePct: 8,
        grossQty: meshGross,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: pMesh,
        totalCostUsd: roundQty(meshGross * pMesh, 2),
      });
    } else {
      const blocksNet = totalMasonryVolumeM3 * 27.8;
      const blocksGross = Math.ceil(blocksNet * 1.04);
      const pBlock = resolvePrice('srn_gazoblok_pcs', 2.15);
      masonryItems.push({
        id: 'srn_gazoblok_pcs',
        priceKey: 'srn_gazoblok_pcs',
        srnCode: 'SRN 4.02.08-11',
        assemblyGroup: 'masonry',
        nameUz: 'Gazoblok D500 (600×300×200 mm)',
        nameRu: 'Газоблок автоклавный D500 (600×300×200 мм)',
        layerDetailUz: `300mm tashqi / 150mm ichki · ${totalMasonryVolumeM3} m³ · 27.8 dona/m³`,
        layerDetailRu: `300мм наруж. / 150мм внутр. · ${totalMasonryVolumeM3} м³ · 27.8 шт/м³`,
        homeownerNameUz: 'Gazoblok (issiq saqlovchi blok)',
        homeownerNameRu: 'Газоблок D500',
        homeownerNoteUz: 'Tashqi va ichki devorlar uchun, 4% kesish zaxirasi bilan',
        homeownerNoteRu: 'Для наружных и внутренних стен, запас 4% на подрезку',
        netQty: Math.round(blocksNet),
        wastePct: 4,
        grossQty: blocksGross,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: pBlock,
        totalCostUsd: roundQty(blocksGross * pBlock, 2),
      });

      const glueKgNet = totalMasonryVolumeM3 * 25;
      const glueBagsGross = Math.ceil((glueKgNet * 1.05) / 25);
      const pGlue = resolvePrice('srn_gazoblok_glue', 4.5);
      masonryItems.push({
        id: 'srn_gazoblok_glue',
        priceKey: 'srn_gazoblok_glue',
        srnCode: 'SRN 4.02.08-12',
        assemblyGroup: 'masonry',
        nameUz: 'Gazoblok uchun yupqa qatlamli kley (25 kg)',
        nameRu: 'Клей тонкошовный для газоблока (25 кг)',
        layerDetailUz: `25 kg/m³ · jami ${Math.round(glueKgNet * 1.05)} kg`,
        layerDetailRu: `25 кг/м³ · всего ${Math.round(glueKgNet * 1.05)} кг`,
        homeownerNameUz: 'Gazoblok kleyi (25 kg qop)',
        homeownerNameRu: 'Клей для газоблока (мешок 25 кг)',
        homeownerNoteUz: 'Bloklarni yopishtirib terish uchun, 5% zaxirasi bilan',
        homeownerNoteRu: 'Для тонкошовной кладки блоков, запас 5%',
        netQty: roundQty(glueKgNet / 25, 1),
        wastePct: 5,
        grossQty: glueBagsGross,
        unitUz: 'qop',
        unitRu: 'меш',
        unitPriceUsd: pGlue,
        totalCostUsd: roundQty(glueBagsGross * pGlue, 2),
      });

      const meshNet = totalMasonryVolumeM3 * 1.1;
      const meshGross = roundQty(meshNet * 1.06, 1);
      const pGMesh = resolvePrice('srn_gazoblok_mesh', 2.1);
      masonryItems.push({
        id: 'srn_gazoblok_mesh',
        priceKey: 'srn_gazoblok_mesh',
        srnCode: 'SRN 4.02.08-13',
        assemblyGroup: 'masonry',
        nameUz: 'Gazoblok armaturalash lentasi / to‘ri',
        nameRu: 'Армирующая сетка / полоса для газоблока',
        layerDetailUz: 'Har 3-qator va deraza osti mustahkamlash',
        layerDetailRu: 'Каждый 3-й ряд и подоконные зоны',
        homeownerNameUz: 'Mustahkamlash to‘ri (Setka)',
        homeownerNameRu: 'Армирующая сетка',
        homeownerNoteUz: 'Deraza osti va devor qatorlarini mustahkamlash uchun',
        homeownerNoteRu: 'Для укрепления подоконников и рядов кладки',
        netQty: roundQty(meshNet, 1),
        wastePct: 6,
        grossQty: meshGross,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: pGMesh,
        totalCostUsd: roundQty(meshGross * pGMesh, 2),
      });
    }
  }

  // =========================================================================
  // ASSEMBLY 3: FLOOR COMPOUND ASSEMBLY (SRN 4.02.11)
  // =========================================================================
  const flooringItems: BimTakeoffLineItem[] = [];
  if (netFloorAreaSqm > 0) {
    const screedNet = netFloorAreaSqm * 0.06;
    const screedGross = roundQty(screedNet * 1.05, 2);
    const pScreed = resolvePrice('srn_floor_screed', 54);
    flooringItems.push({
      id: 'srn_floor_screed',
      priceKey: 'srn_floor_screed',
      srnCode: 'SRN 4.02.11-01',
      assemblyGroup: 'flooring',
      nameUz: 'Armaturalangan pol styajkasi (60 mm)',
      nameRu: 'Армированная цементно-песчаная стяжка (60 мм)',
      layerDetailUz: '0.06 m³/m² · M-150 qum-sement + to‘r',
      layerDetailRu: '0.06 м³/м² · ЦПС М-150 + сетка',
      homeownerNameUz: 'Pol tekislash (Styajka 6 sm)',
      homeownerNameRu: 'Выравнивающая стяжка пола (6 см)',
      homeownerNoteUz: 'Barcha xonalar polini tekislash uchun, 5% zaxirasi bilan',
      homeownerNoteRu: 'Для ровного основания пола во всех комнатах, запас 5%',
      netQty: roundQty(screedNet, 2),
      wastePct: 5,
      grossQty: screedGross,
      unitUz: 'm³',
      unitRu: 'м³',
      unitPriceUsd: pScreed,
      totalCostUsd: roundQty(screedGross * pScreed, 2),
    });

    if (wetRoomAreaSqm > 0) {
      const hydroNet = wetRoomAreaSqm * 2.2;
      const hydroGross = Math.ceil(hydroNet * 1.08);
      const pWetHydro = resolvePrice('srn_floor_wet_hydro', 3.1);
      flooringItems.push({
        id: 'srn_floor_wet_hydro',
        priceKey: 'srn_floor_wet_hydro',
        srnCode: 'SRN 4.02.11-02',
        assemblyGroup: 'flooring',
        nameUz: 'Nam xonalar gidroizolyatsiyasi (Hammom / Oshxona)',
        nameRu: 'Гидроизоляция влажных зон (Ванная / Кухня)',
        layerDetailUz: `${wetRoomAreaSqm} m² × 2.2 kg/m² polimer mastika`,
        layerDetailRu: `${wetRoomAreaSqm} м² × 2.2 кг/м² полимерная мастика`,
        homeownerNameUz: 'Hammom va oshxona suv o‘tkazmas qatlami',
        homeownerNameRu: 'Гидроизоляция для ванной и кухни',
        homeownerNoteUz: 'Suv sizib ketmasligi uchun himoya mastikasi',
        homeownerNoteRu: 'Защитная мастика от протечек во влажных зонах',
        netQty: roundQty(hydroNet, 1),
        wastePct: 8,
        grossQty: hydroGross,
        unitUz: 'kg',
        unitRu: 'кг',
        unitPriceUsd: pWetHydro,
        totalCostUsd: roundQty(hydroGross * pWetHydro, 2),
      });
    }

    // Stage 17: Per-Room Metadata-Driven Flooring Takeoff (SRN 4.02.11)
    const hydratedRooms = hydrateRoomsFloorTopology(walls, rooms, floorMaterialId);
    const roomsWithArea = hydratedRooms.filter((r) => (r.areaSqm || 0) > 0.2);
    const rawRoomsTotalSqm = roomsWithArea.reduce((s, r) => s + (r.areaSqm || 0), 0);

    // Group net floor area by each room's chosen floorMaterialId
    const floorMatGroups = new Map<string, { areaSqm: number; roomNames: string[] }>();
    if (roomsWithArea.length > 0 && rawRoomsTotalSqm > 0.5) {
      const areaScale = netFloorAreaSqm / rawRoomsTotalSqm;
      for (const r of roomsWithArea) {
        const mId = r.floorMaterialId || floorMaterialId;
        const scaledArea = (r.areaSqm || 0) * areaScale;
        const entry = floorMatGroups.get(mId) || { areaSqm: 0, roomNames: [] };
        entry.areaSqm += scaledArea;
        if (r.name && !entry.roomNames.includes(r.name)) {
          entry.roomNames.push(r.name);
        }
        floorMatGroups.set(mId, entry);
      }
    } else {
      floorMatGroups.set(floorMaterialId, { areaSqm: netFloorAreaSqm, roomNames: [] });
    }

    const resolveFloorCategory = (matId: string): FlooringCategory => {
      const mat = getMaterialById(matId);
      if (mat.flooringCategory) return mat.flooringCategory;
      if (
        matId.includes('marble') ||
        matId.includes('travertine') ||
        matId.includes('tile') ||
        matId.includes('concrete') ||
        matId.includes('terrazzo') ||
        matId.includes('mosaic')
      ) {
        return 'kafel';
      }
      if (matId.includes('herringbone') || matId.includes('chevron') || matId.includes('archa')) {
        return 'archa';
      }
      if (matId.includes('carpet') || matId.includes('carp_')) return 'kovrolin';
      if (matId.includes('spc_')) return 'spc';
      if (matId.includes('parket_')) return 'parket';
      if (matId.includes('lino_')) return 'linoleum';
      return 'laminat';
    };

    let kafelAreaSqm = 0;
    let laminatAreaSqm = 0;
    let spcAreaSqm = 0;
    let parketAreaSqm = 0;
    let linoleumAreaSqm = 0;
    let kovrolinAreaSqm = 0;
    let nonTileAreaSqm = 0;

    let matIdx = 0;
    for (const [mId, group] of floorMatGroups.entries()) {
      const areaNet = roundQty(group.areaSqm, 1);
      if (areaNet <= 0) continue;
      matIdx++;

      const mat = getMaterialById(mId);
      const cat = resolveFloorCategory(mId);
      const isArcha = cat === 'archa' || mat.layoutPattern === 'herringbone';
      const wastePct =
        isArcha ? 15 : cat === 'linoleum' || cat === 'kovrolin' ? 5 : 7;
      const areaGross = roundQty(areaNet * (1 + wastePct / 100), 1);
      const unitPrice = resolvePrice(mId, mat.pricePerUnit);
      const roomLabel = group.roomNames.length > 0 ? group.roomNames.join(', ') : '';
      const specMeta = [
        mat.thicknessMm ? `${mat.thicknessMm}mm` : '',
        mat.wearClass || '',
        mat.dimensionsLabel || '',
      ]
        .filter(Boolean)
        .join(' · ');

      if (cat === 'kafel') kafelAreaSqm += areaNet;
      else if (cat === 'spc') {
        spcAreaSqm += areaNet;
        nonTileAreaSqm += areaNet;
      } else if (cat === 'parket') {
        parketAreaSqm += areaNet;
        nonTileAreaSqm += areaNet;
      } else if (cat === 'linoleum') {
        linoleumAreaSqm += areaNet;
        nonTileAreaSqm += areaNet;
      } else if (cat === 'kovrolin') {
        kovrolinAreaSqm += areaNet;
        nonTileAreaSqm += areaNet;
      } else {
        laminatAreaSqm += areaNet;
        nonTileAreaSqm += areaNet;
      }

      const catLabelUz: Record<FlooringCategory, string> = {
        kafel: 'Kafel / Keramogranit',
        laminat: 'Laminat',
        archa: 'Archa Laminat (Herringbone)',
        spc: 'SPC Kvars-vinil',
        parket: 'Tabiiy Parket',
        linoleum: 'Linoleum / Vinil',
        kovrolin: 'Kovrolin',
      };
      const catLabelRu: Record<FlooringCategory, string> = {
        kafel: 'Плитка / Керамогранит',
        laminat: 'Ламинат',
        archa: 'Ламинат Ёлочка',
        spc: 'SPC Кварц-винил',
        parket: 'Паркетная доска',
        linoleum: 'Линолеум / Винил',
        kovrolin: 'Ковролин',
      };

      flooringItems.push({
        id: `srn_floor_${mId}_${matIdx}`,
        priceKey: mId,
        srnCode: `SRN 4.02.11-${String(4 + matIdx).padStart(2, '0')}`,
        assemblyGroup: 'flooring',
        nameUz: `${catLabelUz[cat]}: ${mat.name}`,
        nameRu: `${catLabelRu[cat]}: ${mat.name}`,
        layerDetailUz: [roomLabel, specMeta].filter(Boolean).join(' · ') || '3D xona tanlovi',
        layerDetailRu: [roomLabel, specMeta].filter(Boolean).join(' · ') || 'Выбор комнаты 3D',
        homeownerNameUz: `${mat.name}${roomLabel ? ` (${roomLabel})` : ''}`,
        homeownerNameRu: `${mat.name}${roomLabel ? ` (${roomLabel})` : ''}`,
        homeownerNoteUz: `${catLabelUz[cat]}${specMeta ? ` (${specMeta})` : ''}, ${wastePct}% kesish zaxirasi bilan`,
        homeownerNoteRu: `${catLabelRu[cat]}${specMeta ? ` (${specMeta})` : ''}, запас ${wastePct}% на подрезку`,
        netQty: areaNet,
        wastePct,
        grossQty: areaGross,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: unitPrice,
        totalCostUsd: roundQty(areaGross * unitPrice, 2),
      });
    }

    // Companion Materials for Kafel / Keramogranit zones
    if (kafelAreaSqm > 0) {
      const adhesiveKgNet = kafelAreaSqm * 4.5;
      const adhesiveBagsGross = Math.ceil((adhesiveKgNet * 1.05) / 25);
      const pTileGlue = resolvePrice('srn_floor_tile_adhesive', 5.5);
      flooringItems.push({
        id: 'srn_floor_tile_adhesive',
        priceKey: 'srn_floor_tile_adhesive',
        srnCode: 'SRN 4.02.11-21',
        assemblyGroup: 'flooring',
        nameUz: 'Kafel / Keramogranit kleyi C2TE (25 kg)',
        nameRu: 'Плиточный клей C2TE (25 кг)',
        layerDetailUz: `${roundQty(kafelAreaSqm, 1)} m² × 4.5 kg/m² · jami ${Math.round(adhesiveKgNet * 1.05)} kg`,
        layerDetailRu: `${roundQty(kafelAreaSqm, 1)} м² × 4.5 кг/м² · всего ${Math.round(adhesiveKgNet * 1.05)} кг`,
        homeownerNameUz: 'Kafel kleyi (25 kg qop)',
        homeownerNameRu: 'Плиточный клей (мешок 25 кг)',
        homeownerNoteUz: 'Kafel va keramogranit xonalar uchun, 5% zaxira bilan',
        homeownerNoteRu: 'Для укладки напольной плитки, запас 5%',
        netQty: roundQty(adhesiveKgNet / 25, 1),
        wastePct: 5,
        grossQty: adhesiveBagsGross,
        unitUz: 'qop',
        unitRu: 'меш',
        unitPriceUsd: pTileGlue,
        totalCostUsd: roundQty(adhesiveBagsGross * pTileGlue, 2),
      });

      const groutNet = kafelAreaSqm * 0.4;
      const groutGross = Math.ceil(groutNet * 1.05);
      const pGrout = resolvePrice('srn_floor_grout', 2.8);
      flooringItems.push({
        id: 'srn_floor_grout',
        priceKey: 'srn_floor_grout',
        srnCode: 'SRN 4.02.11-22',
        assemblyGroup: 'flooring',
        nameUz: 'Chok to‘ldirgich (Zatirka / Fuga)',
        nameRu: 'Затирка швов плитки (Фуга)',
        layerDetailUz: `${roundQty(kafelAreaSqm, 1)} m² × 0.4 kg/m² suvga chidamli`,
        layerDetailRu: `${roundQty(kafelAreaSqm, 1)} м² × 0.4 кг/м² влагостойкая`,
        homeownerNameUz: 'Kafel choklari uchun zatirka (Fuga)',
        homeownerNameRu: 'Затирка для швов плитки',
        homeownerNoteUz: 'Kafel oralarini chiroyli yopish uchun suvga chidamli fuga',
        homeownerNoteRu: 'Влагостойкая затирка для аккуратных швов',
        netQty: roundQty(groutNet, 1),
        wastePct: 5,
        grossQty: groutGross,
        unitUz: 'kg',
        unitRu: 'кг',
        unitPriceUsd: pGrout,
        totalCostUsd: roundQty(groutGross * pGrout, 2),
      });
    }

    // Companion Materials for Laminat & Archa zones (2–3mm Podlojka)
    if (laminatAreaSqm > 0) {
      const lamUnderlayGross = roundQty(laminatAreaSqm * 1.05, 1);
      const pUnderlay = resolvePrice('srn_floor_underlay', 1.6);
      flooringItems.push({
        id: 'srn_floor_underlay',
        priceKey: 'srn_floor_underlay',
        srnCode: 'SRN 4.02.11-23',
        assemblyGroup: 'flooring',
        nameUz: 'Laminat tagligi (Podlojka 3 mm)',
        nameRu: 'Звукоизоляционная подложка под ламинат (3 мм)',
        layerDetailUz: `${roundQty(laminatAreaSqm, 1)} m² laminat / archa xonalari ostiga`,
        layerDetailRu: `${roundQty(laminatAreaSqm, 1)} м² под ламинат и ёлочку`,
        homeownerNameUz: 'Laminat tagligi (Podlojka 3 mm)',
        homeownerNameRu: 'Подложка под ламинат (3 мм)',
        homeownerNoteUz: 'Pol issiq va shovqinsiz bo‘lishi uchun ostki qatlam',
        homeownerNoteRu: 'Для тепла и тишины при ходьбе по ламинату',
        netQty: roundQty(laminatAreaSqm, 1),
        wastePct: 5,
        grossQty: lamUnderlayGross,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: pUnderlay,
        totalCostUsd: roundQty(lamUnderlayGross * pUnderlay, 2),
      });
    }

    // Companion Materials for SPC zones (Dense 1.5mm SPC Underlay)
    if (spcAreaSqm > 0) {
      const spcUnderlayGross = roundQty(spcAreaSqm * 1.05, 1);
      const pSpcUnderlay = resolvePrice('srn_floor_spc_underlay', 2.2);
      flooringItems.push({
        id: 'srn_floor_spc_underlay',
        priceKey: 'srn_floor_spc_underlay',
        srnCode: 'SRN 4.02.11-24',
        assemblyGroup: 'flooring',
        nameUz: 'SPC zich taglik (Podlojka 1.5 mm)',
        nameRu: 'Плотная подложка под SPC (1.5 мм)',
        layerDetailUz: `${roundQty(spcAreaSqm, 1)} m² qattiq SPC qulf himoyasi`,
        layerDetailRu: `${roundQty(spcAreaSqm, 1)} м² защита замков SPC`,
        homeownerNameUz: 'SPC tagligi (Zich podlojka 1.5 mm)',
        homeownerNameRu: 'Подложка под SPC кварц-винил (1.5 мм)',
        homeownerNoteUz: 'SPC qulflari sinmasligi uchun maxsus zich taglik',
        homeownerNoteRu: 'Специальная плотная подложка для замков SPC',
        netQty: roundQty(spcAreaSqm, 1),
        wastePct: 5,
        grossQty: spcUnderlayGross,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: pSpcUnderlay,
        totalCostUsd: roundQty(spcUnderlayGross * pSpcUnderlay, 2),
      });
    }

    // Companion Materials for Engineered Parquet (1.2 kg/m² Polyurethane Parquet Adhesive)
    if (parketAreaSqm > 0) {
      const pGlueNet = parketAreaSqm * 1.2;
      const pGlueGross = Math.ceil(pGlueNet * 1.05);
      const pParketGlue = resolvePrice('srn_floor_parket_glue', 6.5);
      flooringItems.push({
        id: 'srn_floor_parket_glue',
        priceKey: 'srn_floor_parket_glue',
        srnCode: 'SRN 4.02.11-25',
        assemblyGroup: 'flooring',
        nameUz: 'Parket yelimi (Poliuretan 1.2 kg/m²)',
        nameRu: 'Паркетный клей (Полиуретан 1.2 кг/м²)',
        layerDetailUz: `${roundQty(parketAreaSqm, 1)} m² tabiiy parket yopishtirish`,
        layerDetailRu: `${roundQty(parketAreaSqm, 1)} м² укладка паркетной доски`,
        homeownerNameUz: 'Parket yelimi (mustahkam yopishtirgich)',
        homeownerNameRu: 'Клей для паркетной доски',
        homeownerNoteUz: 'Tabiiy parket g‘ichirlamasligi uchun maxsus yelim',
        homeownerNoteRu: 'Эластичный клей для надёжной укладки паркета',
        netQty: roundQty(pGlueNet, 1),
        wastePct: 5,
        grossQty: pGlueGross,
        unitUz: 'kg',
        unitRu: 'кг',
        unitPriceUsd: pParketGlue,
        totalCostUsd: roundQty(pGlueGross * pParketGlue, 2),
      });
    }

    // Companion Materials for Linoleum / Vinyl (0.35 kg/m² Acrylic Vinyl Adhesive)
    if (linoleumAreaSqm > 0) {
      const linoGlueNet = linoleumAreaSqm * 0.35;
      const linoGlueGross = Math.ceil(linoGlueNet * 1.05);
      const pLinoGlue = resolvePrice('srn_floor_lino_glue', 3.4);
      flooringItems.push({
        id: 'srn_floor_lino_glue',
        priceKey: 'srn_floor_lino_glue',
        srnCode: 'SRN 4.02.11-26',
        assemblyGroup: 'flooring',
        nameUz: 'Linoleum / Vinil yelimi (0.35 kg/m²)',
        nameRu: 'Клей для линолеума / винила (0.35 кг/м²)',
        layerDetailUz: `${roundQty(linoleumAreaSqm, 1)} m² tijorat linoleum qoplamasi`,
        layerDetailRu: `${roundQty(linoleumAreaSqm, 1)} м² фиксация винила`,
        homeownerNameUz: 'Linoleum yelimi',
        homeownerNameRu: 'Клей для линолеума',
        homeownerNoteUz: 'Linoleum tekis va to‘lqinsiz turishi uchun yelim',
        homeownerNoteRu: 'Для ровной фиксации линолеума без волн',
        netQty: roundQty(linoGlueNet, 1),
        wastePct: 5,
        grossQty: linoGlueGross,
        unitUz: 'kg',
        unitRu: 'кг',
        unitPriceUsd: pLinoGlue,
        totalCostUsd: roundQty(linoGlueGross * pLinoGlue, 2),
      });
    }

    // Companion Materials for Carpet / Kovrolin (0.25 kg/m² Fixator Adhesive)
    if (kovrolinAreaSqm > 0) {
      const carpGlueNet = kovrolinAreaSqm * 0.25;
      const carpGlueGross = Math.ceil(carpGlueNet * 1.05);
      const pCarpGlue = resolvePrice('srn_floor_carpet_glue', 3.2);
      flooringItems.push({
        id: 'srn_floor_carpet_glue',
        priceKey: 'srn_floor_carpet_glue',
        srnCode: 'SRN 4.02.11-27',
        assemblyGroup: 'flooring',
        nameUz: 'Kovrolin fiksator yelimi (0.25 kg/m²)',
        nameRu: 'Клей-фиксатор для ковролина (0.25 кг/м²)',
        layerDetailUz: `${roundQty(kovrolinAreaSqm, 1)} m² kovrolin / modul plitka`,
        layerDetailRu: `${roundQty(kovrolinAreaSqm, 1)} м² укладка ковролина`,
        homeownerNameUz: 'Kovrolin fiksatori (sirpanmas yelim)',
        homeownerNameRu: 'Фиксатор для ковролина',
        homeownerNoteUz: 'Kovrolin siljib ketmasligi uchun maxsus fiksator',
        homeownerNoteRu: 'Чтобы ковролин не скользил и лежал идеально ровно',
        netQty: roundQty(carpGlueNet, 1),
        wastePct: 5,
        grossQty: carpGlueGross,
        unitUz: 'kg',
        unitRu: 'кг',
        unitPriceUsd: pCarpGlue,
        totalCostUsd: roundQty(carpGlueGross * pCarpGlue, 2),
      });
    }

    // Skirting Board (Plintus) for non-tile rooms (or full house when mixed)
    if (nonTileAreaSqm > 0 && netSkirtingLengthM > 0) {
      const skirtingRatio = Math.min(1, nonTileAreaSqm / Math.max(1, netFloorAreaSqm));
      const adjSkirtingNet = roundQty(netSkirtingLengthM * Math.max(0.35, skirtingRatio), 1);
      const skirtingGross = Math.ceil(adjSkirtingNet * 1.07);
      const pSkirting = resolvePrice('srn_floor_skirting', 3.4);
      flooringItems.push({
        id: 'srn_floor_skirting',
        priceKey: 'srn_floor_skirting',
        srnCode: 'SRN 4.02.11-28',
        assemblyGroup: 'flooring',
        nameUz: 'Pol plintusi (MDF / Dyuro-polimer)',
        nameRu: 'Напольный плинтус (МДФ / Дюрополимер)',
        layerDetailUz: 'Xona perimetri (eshik kengliklari chegirilgan)',
        layerDetailRu: 'Периметр комнат за вычетом проёмов дверей',
        homeownerNameUz: 'Pol plintusi (devor cheti bezagi)',
        homeownerNameRu: 'Напольный плинтус',
        homeownerNoteUz: 'Xonalar cheti bo‘ylab, eshiklar chegirilgan, 7% zaxira bilan',
        homeownerNoteRu: 'По периметру комнат за вычетом дверей, запас 7%',
        netQty: adjSkirtingNet,
        wastePct: 7,
        grossQty: skirtingGross,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pSkirting,
        totalCostUsd: roundQty(skirtingGross * pSkirting, 2),
      });
    }

    // Automatic Door Threshold Transition Strips (Porojek) between differing room floor materials
    const transitions = findDoorThresholdTransitions(walls, openings, hydratedRooms, floorMaterialId);
    if (transitions.length > 0) {
      const pThreshold = resolvePrice('srn_floor_threshold', 4.8);
      flooringItems.push({
        id: 'srn_floor_threshold',
        priceKey: 'srn_floor_threshold',
        srnCode: 'SRN 4.02.11-29',
        assemblyGroup: 'flooring',
        nameUz: 'Eshik ostonasi o‘tish profili (Porojek)',
        nameRu: 'Порожек стыковочный дверной (Алюминий)',
        layerDetailUz: `${transitions.length} ta turli pol tutashgan eshik ostonasi`,
        layerDetailRu: `${transitions.length} стыков разных покрытий в дверях`,
        homeownerNameUz: 'Eshik ostonasi (Porojek)',
        homeownerNameRu: 'Дверной порожек (стык покрытий)',
        homeownerNoteUz: 'Har xil pol qoplamalari (masalan, Kafel va Laminat) tutashgan eshiklar uchun',
        homeownerNoteRu: 'Для аккуратного стыка разных полов (например, плитка и ламинат)',
        netQty: transitions.length,
        wastePct: 0,
        grossQty: transitions.length,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: pThreshold,
        totalCostUsd: roundQty(transitions.length * pThreshold, 2),
      });
    }
  }

  // =========================================================================
  // ASSEMBLY 4: WALL & CEILING FINISHES (SRN 4.02.15)
  // =========================================================================
  const finishesItems: BimTakeoffLineItem[] = [];
  if (interiorFinishFacesSqm > 0) {
    const plasterKgPerSqm = wallSystem === 'brick_380' ? 16 : 9;
    const plasterThicknessMm = wallSystem === 'brick_380' ? 20 : 10;
    const plasterKgNet = interiorFinishFacesSqm * plasterKgPerSqm;
    const plasterBagsGross = Math.ceil((plasterKgNet * 1.06) / 30);
    const pPlaster = resolvePrice('srn_wall_plaster', 5.2);
    finishesItems.push({
      id: 'srn_wall_plaster',
      priceKey: 'srn_wall_plaster',
      srnCode: 'SRN 4.02.15-01',
      assemblyGroup: 'finishes',
      nameUz: `Gips / Sement suvoq (Shtukaturka ${plasterThicknessMm} mm, 30 kg)`,
      nameRu: `Штукатурка стен гипсовая/ЦПС (${plasterThicknessMm} мм, 30 кг)`,
      layerDetailUz: `${roundQty(interiorFinishFacesSqm, 1)} m² × ${plasterKgPerSqm} kg/m²`,
      layerDetailRu: `${roundQty(interiorFinishFacesSqm, 1)} м² × ${plasterKgPerSqm} кг/м²`,
      homeownerNameUz: 'Devor suvog‘i (Shtukaturka, 30 kg qop)',
      homeownerNameRu: 'Штукатурка для стен (мешок 30 кг)',
      homeownerNoteUz: 'Ichki devorlarni tekislab suvash uchun, 6% zaxirasi bilan',
      homeownerNoteRu: 'Для выравнивания всех внутренних стен, запас 6%',
      netQty: roundQty(plasterKgNet / 30, 1),
      wastePct: 6,
      grossQty: plasterBagsGross,
      unitUz: 'qop',
      unitRu: 'меш',
      unitPriceUsd: pPlaster,
      totalCostUsd: roundQty(plasterBagsGross * pPlaster, 2),
    });

    const puttyKgNet = interiorFinishFacesSqm * 2.2;
    const puttyBagsGross = Math.ceil((puttyKgNet * 1.05) / 25);
    const pPutty = resolvePrice('srn_wall_putty', 5.8);
    finishesItems.push({
      id: 'srn_wall_putty',
      priceKey: 'srn_wall_putty',
      srnCode: 'SRN 4.02.15-02',
      assemblyGroup: 'finishes',
      nameUz: '2 qatlamli shpaklyovka (Finish, 25 kg)',
      nameRu: 'Финишная шпаклёвка в 2 слоя (25 кг)',
      layerDetailUz: `2.2 kg/m² · jami ${Math.round(puttyKgNet * 1.05)} kg`,
      layerDetailRu: `2.2 кг/м² · всего ${Math.round(puttyKgNet * 1.05)} кг`,
      homeownerNameUz: 'Shpaklyovka (25 kg qop)',
      homeownerNameRu: 'Шпаклёвка финишная (мешок 25 кг)',
      homeownerNoteUz: 'Bo‘yoq yoki oboy oldidan devorni silliqlash (2 qatlam)',
      homeownerNoteRu: 'Для гладкой подготовки стен под краску или обои (2 слоя)',
      netQty: roundQty(puttyKgNet / 25, 1),
      wastePct: 5,
      grossQty: puttyBagsGross,
      unitUz: 'qop',
      unitRu: 'меш',
      unitPriceUsd: pPutty,
      totalCostUsd: roundQty(puttyBagsGross * pPutty, 2),
    });

    const primerNet = interiorFinishFacesSqm * 0.25;
    const primerGross = Math.ceil(primerNet * 1.05);
    const pPrimer = resolvePrice('srn_wall_primer', 1.85);
    finishesItems.push({
      id: 'srn_wall_primer',
      priceKey: 'srn_wall_primer',
      srnCode: 'SRN 4.02.15-03',
      assemblyGroup: 'finishes',
      nameUz: 'Chuqur singuvchi gruntovka (Primer)',
      nameRu: 'Грунтовка глубокого проникновения',
      layerDetailUz: '0.25 L/m² suvoq va shpaklyovka ustidan',
      layerDetailRu: '0.25 л/м² по штукатурке и шпаклёвке',
      homeownerNameUz: 'Gruntovka (devor singdirgich)',
      homeownerNameRu: 'Грунтовка для стен',
      homeownerNoteUz: 'Bo‘yoq va oboy uzoq yil ko‘chmasligi uchun asos',
      homeownerNoteRu: 'Чтобы краска и обои держались надёжно и долго',
      netQty: roundQty(primerNet, 1),
      wastePct: 5,
      grossQty: primerGross,
      unitUz: 'litr',
      unitRu: 'л',
      unitPriceUsd: pPrimer,
      totalCostUsd: roundQty(primerGross * pPrimer, 2),
    });

    let finishIdx = 4;
    let totalWallPanelAreaSqm = 0;

    for (const [matId, netArea] of Object.entries(wallFinishAreaByMat)) {
      if (netArea <= 0.1) continue;
      const mat = getMaterialById(matId);
      const isWallpaper = mat.category === 'wallpaper';
      const isWallPanel = mat.category === 'wallpanel';
      const unitPrice = resolvePrice(matId, mat.pricePerUnit);

      if (isWallPanel) {
        totalWallPanelAreaSqm += netArea;
        const panelArea = Math.max(0.15, mat.panelAreaSqm || 0.336);
        const netPanels = netArea / panelArea;
        const grossPanels = Math.max(1, Math.ceil((netArea * 1.07) / panelArea));
        const panelDisplayUz = mat.nameUz || mat.name;
        const panelDisplayRu = mat.nameRu || mat.name;

        finishesItems.push({
          id: `srn_finish_${matId}`,
          priceKey: matId,
          srnCode: `SRN 4.02.15-${String(finishIdx).padStart(2, '0')}`,
          assemblyGroup: 'finishes',
          nameUz: `3D Devor Paneli: ${panelDisplayUz}`,
          nameRu: `3D Стеновая панель: ${panelDisplayRu}`,
          layerDetailUz: `${roundQty(netArea, 1)} m² · ${mat.brand || 'AGT'} (${mat.dimensionsLabel || `${mat.thicknessMm || 14} mm`}) +7% kesim`,
          layerDetailRu: `${roundQty(netArea, 1)} м² · ${mat.brand || 'AGT'} (${mat.dimensionsLabel || `${mat.thicknessMm || 14} мм`}) +7% подрезка`,
          homeownerNameUz: `Devor paneli / Reyka (${panelDisplayUz})`,
          homeownerNameRu: `Стеновые панели / Рейки (${panelDisplayRu})`,
          homeownerNoteUz: `${roundQty(netArea, 1)} m² devor uchun, 7% kesim zaxirasi bilan`,
          homeownerNoteRu: `На ${roundQty(netArea, 1)} м² стены, с запасом 7% на подрезку`,
          netQty: roundQty(netPanels, 1),
          wastePct: 7,
          grossQty: grossPanels,
          unitUz: 'dona',
          unitRu: 'шт',
          unitPriceUsd: unitPrice,
          totalCostUsd: roundQty(grossPanels * unitPrice, 2),
        });
      } else if (isWallpaper) {
        const netRolls = netArea / 10.6;
        const grossRolls = Math.max(1, Math.ceil((netArea * 1.08) / 10.6));
        finishesItems.push({
          id: `srn_finish_${matId}`,
          priceKey: matId,
          srnCode: `SRN 4.02.15-${String(finishIdx).padStart(2, '0')}`,
          assemblyGroup: 'finishes',
          nameUz: `Gulqog‘oz: ${mat.name}`,
          nameRu: `Обои: ${mat.name}`,
          layerDetailUz: `${roundQty(netArea, 1)} m² · 10.6 m²/rulon (+8% naqsh moslash)`,
          layerDetailRu: `${roundQty(netArea, 1)} м² · 10.6 м²/рул (+8% подгонка)`,
          homeownerNameUz: `Oboy / Gulqog‘oz (${mat.name})`,
          homeownerNameRu: `Обои (${mat.name})`,
          homeownerNoteUz: '3D dizaynda tanlangan, 8% naqsh moslash zaxirasi bilan',
          homeownerNoteRu: 'Выбраны в 3D дизайне, с запасом 8% на подгонку рисунка',
          netQty: roundQty(netRolls, 1),
          wastePct: 8,
          grossQty: grossRolls,
          unitUz: 'rulon',
          unitRu: 'рул',
          unitPriceUsd: unitPrice,
          totalCostUsd: roundQty(grossRolls * unitPrice, 2),
        });
      } else {
        const netLiters = netArea * 0.28;
        const grossLiters = Math.max(1, Math.ceil(netLiters * 1.06));
        finishesItems.push({
          id: `srn_finish_${matId}`,
          priceKey: matId,
          srnCode: `SRN 4.02.15-${String(finishIdx).padStart(2, '0')}`,
          assemblyGroup: 'finishes',
          nameUz: `Interyer bo‘yog‘i: ${mat.name}`,
          nameRu: `Интерьерная краска: ${mat.name}`,
          layerDetailUz: `${roundQty(netArea, 1)} m² × 0.28 L/m² (2 qatlam)`,
          layerDetailRu: `${roundQty(netArea, 1)} м² × 0.28 л/м² (2 слоя)`,
          homeownerNameUz: `Devor bo‘yog‘i (${mat.name})`,
          homeownerNameRu: `Краска для стен (${mat.name})`,
          homeownerNoteUz: '2 qatlam bo‘yash uchun, 6% zaxirasi bilan',
          homeownerNoteRu: 'Расчёт на 2 слоя покраски, с запасом 6%',
          netQty: roundQty(netLiters, 1),
          wastePct: 6,
          grossQty: grossLiters,
          unitUz: 'litr',
          unitRu: 'л',
          unitPriceUsd: unitPrice,
          totalCostUsd: roundQty(grossLiters * unitPrice, 2),
        });
      }
      finishIdx++;
    }

    // Companion Mounting Adhesive (Suyuq mix) whenever AGT / Frente 3D Wall Panels are used
    if (totalWallPanelAreaSqm > 0.1) {
      const tubesNet = totalWallPanelAreaSqm / 2.2;
      const tubesGross = Math.max(1, Math.ceil(tubesNet * 1.08));
      const pGlue = resolvePrice('srn_wallpanel_adhesive', 4.6);
      finishesItems.push({
        id: 'srn_wallpanel_adhesive',
        priceKey: 'srn_wallpanel_adhesive',
        srnCode: 'SRN 4.02.15-40',
        assemblyGroup: 'finishes',
        nameUz: 'Devor paneli montaj yelimi (Suyuq mix / MS-Polimer)',
        nameRu: 'Монтажный клей для стеновых панелей (Жидкие гвозди)',
        layerDetailUz: `${roundQty(totalWallPanelAreaSqm, 1)} m² AGT / Frente panellarni yopishtirish`,
        layerDetailRu: `${roundQty(totalWallPanelAreaSqm, 1)} м² монтаж панелей AGT / Frente`,
        homeownerNameUz: 'Panel yelimi (Suyuq mix)',
        homeownerNameRu: 'Клей для стеновых панелей (Жидкие гвозди)',
        homeownerNoteUz: 'Reyka va 3D panellarni devorga mahkam yopishtirish uchun',
        homeownerNoteRu: 'Для надёжного крепления реек и 3D-панелей к стене',
        netQty: roundQty(tubesNet, 1),
        wastePct: 8,
        grossQty: tubesGross,
        unitUz: 'tuba',
        unitRu: 'туб',
        unitPriceUsd: pGlue,
        totalCostUsd: roundQty(tubesGross * pGlue, 2),
      });
    }

    // =========================================================================
    // STAGE 20: PER-ROOM UZBEKISTAN CEILING COMPONENT SMETA (SRN 4.02.15)
    // =========================================================================
    void ceilingMaterialId;
    const USD_TO_UZS_CEIL = 12800;

    const computePolyPerim = (pts?: { x: number; y: number }[], fallbackArea = 16): number => {
      if (!pts || pts.length < 3) return 4 * Math.sqrt(Math.max(1, fallbackArea));
      let perim = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        perim += Math.hypot(b.x - a.x, b.y - a.y);
      }
      return perim > 1 ? perim : 4 * Math.sqrt(Math.max(1, fallbackArea));
    };

    const hydratedCeilRooms = hydrateRoomsFloorTopology(walls, rooms, floorMaterialId);
    const validCeilRooms = hydratedCeilRooms.filter((r) => (r.areaSqm || 0) > 0.2);
    const rawCeilRoomsTotalSqm = validCeilRooms.reduce((s, r) => s + (r.areaSqm || 0), 0);

    interface CeilingRoomEntry {
      name: string;
      areaSqm: number;
      perimeterM: number;
      model: CeilingCatalogItem;
    }

    const ceilEntries: CeilingRoomEntry[] = [];
    if (validCeilRooms.length > 0 && rawCeilRoomsTotalSqm > 0.5) {
      const areaScale = netFloorAreaSqm / rawCeilRoomsTotalSqm;
      for (const r of validCeilRooms) {
        const scaledArea = (r.areaSqm || 0) * areaScale;
        const perimM = computePolyPerim(r.polygon, scaledArea) * Math.sqrt(areaScale);
        const modelId = r.ceilingModelId || getDefaultCeilingModelForRoom(r.name);
        ceilEntries.push({
          name: r.name,
          areaSqm: scaledArea,
          perimeterM: perimM,
          model: getCeilingModelById(modelId),
        });
      }
    } else if (netFloorAreaSqm > 0) {
      ceilEntries.push({
        name: 'Umumiy shift',
        areaSqm: netFloorAreaSqm,
        perimeterM: 4 * Math.sqrt(netFloorAreaSqm),
        model: getCeilingModelById(getDefaultCeilingModelForRoom('Mehmonxona')),
      });
    }

    // Aggregators across all rooms
    let gklStdNetArea = 0;
    let gklStdGrossArea = 0;
    let gklvWetNetArea = 0;
    let gklvWetGrossArea = 0;
    let gklFrameProfileM = 0;
    let gklTotalArea = 0;
    let bagetPerimeterM = 0;
    let rosetteCount = 0;
    let ledCoveMeters = 0;
    let ledRoomCount = 0;
    let totalSpotCount = 0;
    let totalTrackMeters = 0;
    let harpoonPerimM = 0;
    let eurokraabPerimM = 0;

    const stretchGroups = new Map<
      string,
      { model: CeilingCatalogItem; areaSqm: number; roomNames: string[] }
    >();
    const slatGroups = new Map<
      string,
      { model: CeilingCatalogItem; areaSqm: number; roomNames: string[] }
    >();

    for (const entry of ceilEntries) {
      const { model, areaSqm, perimeterM, name } = entry;
      const sys = model.smetaSystem;

      if (sys === 'gkl_flat' || sys === 'gkl_multilevel' || sys === 'gkl_figure') {
        const wf = model.gklWasteFactor || (sys === 'gkl_flat' ? 1.12 : 1.3);
        gklStdNetArea += areaSqm;
        gklStdGrossArea += areaSqm * wf;
        const multiFactor = sys === 'gkl_flat' ? 1.0 : 1.35;
        gklFrameProfileM += (areaSqm * 2.9 + perimeterM * 1.15) * multiFactor;
        gklTotalArea += areaSqm;
      } else if (sys === 'gklv_wet') {
        const wf = model.gklWasteFactor || 1.15;
        gklvWetNetArea += areaSqm;
        gklvWetGrossArea += areaSqm * wf;
        gklFrameProfileM += areaSqm * 2.9 + perimeterM * 1.15;
        gklTotalArea += areaSqm;
      } else if (
        sys === 'stretch_pvc' ||
        sys === 'stretch_eurokraab' ||
        sys === 'stretch_photoprint' ||
        sys === 'stretch_starry'
      ) {
        const existing = stretchGroups.get(model.id) || { model, areaSqm: 0, roomNames: [] };
        existing.areaSqm += areaSqm;
        if (!existing.roomNames.includes(name)) existing.roomNames.push(name);
        stretchGroups.set(model.id, existing);

        if (sys === 'stretch_eurokraab') {
          eurokraabPerimM += perimeterM;
        } else {
          harpoonPerimM += perimeterM;
        }
      } else if (sys === 'wood_slats' || sys === 'aluminum_slats') {
        const existing = slatGroups.get(model.id) || { model, areaSqm: 0, roomNames: [] };
        existing.areaSqm += areaSqm;
        if (!existing.roomNames.includes(name)) existing.roomNames.push(name);
        slatGroups.set(model.id, existing);
      }

      if (model.hasBaget) bagetPerimeterM += perimeterM;
      if (model.hasRosette) rosetteCount += 1;
      if (model.hasLedCove) {
        ledCoveMeters += perimeterM * 0.95;
        ledRoomCount += 1;
      }
      if (model.hasSpots) {
        totalSpotCount += Math.max(4, Math.ceil(areaSqm / 3.2));
      }
      if (model.hasTrack) {
        totalTrackMeters += Math.max(2.4, perimeterM * 0.45);
      }
    }

    // 1. Oddiy GKL Sheets (1200×2500mm = 3.0 m²/list)
    if (gklStdNetArea > 0.1) {
      const sheetsNet = gklStdNetArea / 3.0;
      const sheetsGross = Math.max(1, Math.ceil(gklStdGrossArea / 3.0));
      const wastePct = Math.round(((gklStdGrossArea / gklStdNetArea) - 1) * 100);
      const pGkl = resolvePrice('srn_ceil_gkl_sheet', 5.8);
      finishesItems.push({
        id: 'srn_ceil_gkl_sheet',
        priceKey: 'srn_ceil_gkl_sheet',
        srnCode: 'SRN 4.02.15-50',
        assemblyGroup: 'finishes',
        nameUz: 'Gipsokarton listi (Knauf GKL 9.5 mm, 1.2×2.5 m)',
        nameRu: 'Гипсокартон потолочный (Knauf ГКЛ 9.5 мм, 3.0 м²)',
        layerDetailUz: `${roundQty(gklStdNetArea, 1)} m² · ko‘p darajali / 3D figura zaxirasi (+${wastePct}%)`,
        layerDetailRu: `${roundQty(gklStdNetArea, 1)} м² · с запасом на уровни и 3D фигуры (+${wastePct}%)`,
        homeownerNameUz: 'Shift gipsokartoni (GKL list)',
        homeownerNameRu: 'Гипсокартон для потолка (ГКЛ)',
        homeownerNoteUz: `1 list = 3 m², korob va 3D shakllar qirqimi (+${wastePct}%) bilan`,
        homeownerNoteRu: `1 лист = 3 м², с учётом раскроя коробов и фигур (+${wastePct}%)`,
        netQty: roundQty(sheetsNet, 1),
        wastePct,
        grossQty: sheetsGross,
        unitUz: 'list',
        unitRu: 'лист',
        unitPriceUsd: pGkl,
        totalCostUsd: roundQty(sheetsGross * pGkl, 2),
      });
    }

    // 2. Namlikka chidamli GKLV Sheets (Bathroom / Wet Zones)
    if (gklvWetNetArea > 0.1) {
      const sheetsNet = gklvWetNetArea / 3.0;
      const sheetsGross = Math.max(1, Math.ceil(gklvWetGrossArea / 3.0));
      const pGklv = resolvePrice('srn_ceil_gklv_sheet', 7.4);
      finishesItems.push({
        id: 'srn_ceil_gklv_sheet',
        priceKey: 'srn_ceil_gklv_sheet',
        srnCode: 'SRN 4.02.15-51',
        assemblyGroup: 'finishes',
        nameUz: 'Namlikka chidamli Gipsokarton (Knauf GKLV 12.5 mm, yashil)',
        nameRu: 'Влагостойкий гипсокартон (Knauf ГКЛВ 12.5 мм, зелёный)',
        layerDetailUz: `${roundQty(gklvWetNetArea, 1)} m² nam xona shifti (Hammom / Sanuzel)`,
        layerDetailRu: `${roundQty(gklvWetNetArea, 1)} м² потолки влажных зон (Ванная / Санузел)`,
        homeownerNameUz: 'Namga chidamli yashil gipsokarton (GKLV)',
        homeownerNameRu: 'Влагостойкий гипсокартон (ГКЛВ)',
        homeownerNoteUz: 'Hammom va nam xonalar shifti uchun maxsus yashil list',
        homeownerNoteRu: 'Специальный влагостойкий лист для ванной и санузла',
        netQty: roundQty(sheetsNet, 1),
        wastePct: 15,
        grossQty: sheetsGross,
        unitUz: 'list',
        unitRu: 'лист',
        unitPriceUsd: pGklv,
        totalCostUsd: roundQty(sheetsGross * pGklv, 2),
      });
    }

    // 3. CD/PP & UD/PN Metal Frame Profiles + Hangers/Connectors/Screws
    if (gklFrameProfileM > 0.5) {
      const profGrossM = Math.ceil(gklFrameProfileM * 1.08);
      const pProf = resolvePrice('srn_ceil_metal_profile', 1.35);
      finishesItems.push({
        id: 'srn_ceil_metal_profile',
        priceKey: 'srn_ceil_metal_profile',
        srnCode: 'SRN 4.02.15-52',
        assemblyGroup: 'finishes',
        nameUz: 'Shift metall karkas profillari (CD 60/27 & UD 28/27)',
        nameRu: 'Металлический каркас потолка (Профиль CD/PP и UD/PN)',
        layerDetailUz: 'Asosiy karkas + ko‘p darajali korob profillari (0.55 mm)',
        layerDetailRu: 'Основной каркас и профили многоуровневых коробов (0.55 мм)',
        homeownerNameUz: 'Shift temir profillari (CD va UD)',
        homeownerNameRu: 'Металлические профили для потолка (CD и UD)',
        homeownerNoteUz: 'Gipsokartonni ushlab turuvchi asosiy metall karkas',
        homeownerNoteRu: 'Металлический каркас для крепления гипсокартона',
        netQty: roundQty(gklFrameProfileM, 1),
        wastePct: 8,
        grossQty: profGrossM,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pProf,
        totalCostUsd: roundQty(profGrossM * pProf, 2),
      });

      const kitsGross = Math.max(1, Math.ceil(gklTotalArea / 8));
      const pFastener = resolvePrice('srn_ceil_fasteners_kit', 9.5);
      finishesItems.push({
        id: 'srn_ceil_fasteners_kit',
        priceKey: 'srn_ceil_fasteners_kit',
        srnCode: 'SRN 4.02.15-53',
        assemblyGroup: 'finishes',
        nameUz: 'Osma, krab-konnektor, samorez va dyubel to‘plami',
        nameRu: 'Комплект крепежа (Подвесы, крабы, саморезы, дюбели)',
        layerDetailUz: `${roundQty(gklTotalArea, 1)} m² GKL karkas mahkamlash materiallari`,
        layerDetailRu: `${roundQty(gklTotalArea, 1)} м² крепёжные элементы каркаса ГКЛ`,
        homeownerNameUz: 'Osma, krab va samorezlar to‘plami',
        homeownerNameRu: 'Подвесы, крабы и саморезы (комплект)',
        homeownerNoteUz: 'Profillarni shiftga va gipsokartonga mahkamlash uchun',
        homeownerNoteRu: 'Для надёжной сборки потолочного каркаса',
        netQty: roundQty(gklTotalArea / 8, 1),
        wastePct: 5,
        grossQty: kitsGross,
        unitUz: 'to‘plam',
        unitRu: 'компл.',
        unitPriceUsd: pFastener,
        totalCostUsd: roundQty(kitsGross * pFastener, 2),
      });
    }

    // 4. Joints, Corner Beads, Knauf Fugen Putty & Tiefgrund Primer (GKL rooms)
    if (gklTotalArea > 0.1) {
      const fugenBags = Math.max(1, Math.ceil((gklTotalArea * 1.45) / 25));
      const pFugen = resolvePrice('srn_ceil_fugen_putty', 8.2);
      finishesItems.push({
        id: 'srn_ceil_fugen_putty',
        priceKey: 'srn_ceil_fugen_putty',
        srnCode: 'SRN 4.02.15-54',
        assemblyGroup: 'finishes',
        nameUz: 'Chok shpaklyovkasi (Knauf Fugen 25 kg) + Armatura setkali lenta',
        nameRu: 'Шпаклёвка швов (Knauf Fugen 25 кг) + Серпянка и уголки',
        layerDetailUz: 'GKL choklari, perforatsiyali burchak profili va sirt tekislash',
        layerDetailRu: 'Заделка швов ГКЛ, перфоуголки и финишное выравнивание',
        homeownerNameUz: 'Shift shpaklyovkasi (Knauf Fugen) + lenta',
        homeownerNameRu: 'Шпаклёвка для потолка (Fugen) + лента',
        homeownerNoteUz: 'Gipsokarton choklari yorilmasligi va silliq chiqishi uchun',
        homeownerNoteRu: 'Чтобы стыки потолка были идеально ровными без трещин',
        netQty: roundQty((gklTotalArea * 1.45) / 25, 1),
        wastePct: 6,
        grossQty: fugenBags,
        unitUz: 'qop',
        unitRu: 'меш',
        unitPriceUsd: pFugen,
        totalCostUsd: roundQty(fugenBags * pFugen, 2),
      });

      const tiefCans = Math.max(1, Math.ceil((gklTotalArea * 0.25) / 10));
      const pTief = resolvePrice('srn_ceil_tiefgrund', 11.5);
      finishesItems.push({
        id: 'srn_ceil_tiefgrund',
        priceKey: 'srn_ceil_tiefgrund',
        srnCode: 'SRN 4.02.15-55',
        assemblyGroup: 'finishes',
        nameUz: 'Chuqur singuvchi shift gruntovkasi (Knauf Tiefgrund 10 L)',
        nameRu: 'Грунтовка глубокого проникновения (Knauf Tiefgrund 10 л)',
        layerDetailUz: `${roundQty(gklTotalArea, 1)} m² × 0.25 L/m² (bo‘yoqdan oldin)`,
        layerDetailRu: `${roundQty(gklTotalArea, 1)} м² × 0.25 л/м² (перед окраской)`,
        homeownerNameUz: 'Shift gruntovkasi (Tiefgrund 10 L)',
        homeownerNameRu: 'Грунтовка для потолка (10 л)',
        homeownerNoteUz: 'Shift bo‘yog‘i mustahkam yopishishi uchun asos qatlam',
        homeownerNoteRu: 'Для прочного сцепления потолочной краски',
        netQty: roundQty((gklTotalArea * 0.25) / 10, 1),
        wastePct: 5,
        grossQty: tiefCans,
        unitUz: 'kanistra',
        unitRu: 'кан.',
        unitPriceUsd: pTief,
        totalCostUsd: roundQty(tiefCans * pTief, 2),
      });
    }

    // 5. Gypsum Stucco Decor: Baget/Karniz & Ceiling Rosette
    if (bagetPerimeterM > 0.5) {
      const bagetGross = Math.ceil(bagetPerimeterM * 1.1);
      const pBaget = resolvePrice('srn_ceil_baget', 4.5);
      finishesItems.push({
        id: 'srn_ceil_baget',
        priceKey: 'srn_ceil_baget',
        srnCode: 'SRN 4.02.15-56',
        assemblyGroup: 'finishes',
        nameUz: 'Shift bageti / Karniz / Molding (Gips / Poliuretan)',
        nameRu: 'Потолочный багет / Карниз / Молдинг (Гипс / Полиуретан)',
        layerDetailUz: `${roundQty(bagetPerimeterM, 1)} m perimetr + 10% burchak qirqimi`,
        layerDetailRu: `${roundQty(bagetPerimeterM, 1)} м периметр + 10% подрезка углов`,
        homeownerNameUz: 'Shift bageti va karnizi (Lepka)',
        homeownerNameRu: 'Потолочный багет и карниз',
        homeownerNoteUz: 'Klassik va neoklassik xonalar chetini bezash uchun',
        homeownerNoteRu: 'Декоративный плинтус по периметру классических комнат',
        netQty: roundQty(bagetPerimeterM, 1),
        wastePct: 10,
        grossQty: bagetGross,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pBaget,
        totalCostUsd: roundQty(bagetGross * pBaget, 2),
      });
    }

    if (rosetteCount > 0) {
      const pRos = resolvePrice('srn_ceil_rosette', 28);
      finishesItems.push({
        id: 'srn_ceil_rosette',
        priceKey: 'srn_ceil_rosette',
        srnCode: 'SRN 4.02.15-57',
        assemblyGroup: 'finishes',
        nameUz: 'Markaziy gips rozetka (Lyustra tagi lepka medalyoni)',
        nameRu: 'Потолочная гипсовая розетка (Под люстру)',
        layerDetailUz: `${rosetteCount} ta klassik / barokko xona markazi`,
        layerDetailRu: `${rosetteCount} шт для центра люстры классических комнат`,
        homeownerNameUz: 'Lyustra tagi gips rozetkasi',
        homeownerNameRu: 'Гипсовая розетка под люстру',
        homeownerNoteUz: 'Markaziy lyustra atrofini bezaydigan 3D lepka',
        homeownerNoteRu: 'Объёмный медальон в центре потолка под люстру',
        netQty: rosetteCount,
        wastePct: 0,
        grossQty: rosetteCount,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: pRos,
        totalCostUsd: roundQty(rosetteCount * pRos, 2),
      });
    }

    // 6. Stretch PVC / EuroKraab / Photo-Print / Starry Sky Membranes (Real Tashkent UZS/m²)
    let stretchIdx = 60;
    stretchGroups.forEach(({ model, areaSqm, roomNames }) => {
      const grossArea = roundQty(areaSqm * 1.05, 1);
      const priceKey = `srn_ceil_model_${model.id}`;
      const catalogUsd = roundQty(model.priceUzsPerSqm / USD_TO_UZS_CEIL, 2);
      const unitUsd = resolvePrice(priceKey, catalogUsd);
      const roomHint = roomNames.length > 0 ? ` (${roomNames.join(', ')})` : '';
      finishesItems.push({
        id: priceKey,
        priceKey,
        srnCode: `SRN 4.02.15-${String(stretchIdx++).padStart(2, '0')}`,
        assemblyGroup: 'finishes',
        nameUz: `Natyajnoy shift: ${model.nameUz}`,
        nameRu: `Натяжной потолок: ${model.nameRu}`,
        layerDetailUz: `${roundQty(areaSqm, 1)} m² · ${model.subtitleUz}${roomHint}`,
        layerDetailRu: `${roundQty(areaSqm, 1)} м² · ${model.subtitleRu}${roomHint}`,
        homeownerNameUz: `${model.nameUz}`,
        homeownerNameRu: `${model.nameRu}`,
        homeownerNoteUz: `Tanlangan xonalar${roomHint} uchun tayyor PVX / fotopechat polotno`,
        homeownerNoteRu: `Готовое полотно для комнат${roomHint} с запасом 5%`,
        netQty: roundQty(areaSqm, 1),
        wastePct: 5,
        grossQty: grossArea,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: unitUsd,
        totalCostUsd: roundQty(grossArea * unitUsd, 2),
      });
    });

    if (eurokraabPerimM > 0.5) {
      const ekGross = Math.ceil(eurokraabPerimM * 1.06);
      const pEk = resolvePrice('srn_ceil_eurokraab_profile', 7.2);
      finishesItems.push({
        id: 'srn_ceil_eurokraab_profile',
        priceKey: 'srn_ceil_eurokraab_profile',
        srnCode: 'SRN 4.02.15-68',
        assemblyGroup: 'finishes',
        nameUz: 'EuroKraab qora soyali alyumin profili (2.5 sm tirqish)',
        nameRu: 'Теневой алюминиевый профиль EuroKraab (зазор 2.5 см)',
        layerDetailUz: `${roundQty(eurokraabPerimM, 1)} m perimetr bo‘ylab soyali montaj`,
        layerDetailRu: `${roundQty(eurokraabPerimM, 1)} м теневое примыкание по периметру`,
        homeownerNameUz: 'EuroKraab soyali shift profili',
        homeownerNameRu: 'Теневой профиль EuroKraab',
        homeownerNoteUz: 'Devor chetida chiroyli qora soyali chiziq hosil qiladi (bagetsiz)',
        homeownerNoteRu: 'Создаёт идеальный теневой зазор вдоль стен без плинтуса',
        netQty: roundQty(eurokraabPerimM, 1),
        wastePct: 6,
        grossQty: ekGross,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pEk,
        totalCostUsd: roundQty(ekGross * pEk, 2),
      });
    }

    if (harpoonPerimM > 0.5) {
      const hpGross = Math.ceil(harpoonPerimM * 1.06);
      const pHp = resolvePrice('srn_ceil_harpoon_profile', 2.4);
      finishesItems.push({
        id: 'srn_ceil_harpoon_profile',
        priceKey: 'srn_ceil_harpoon_profile',
        srnCode: 'SRN 4.02.15-69',
        assemblyGroup: 'finishes',
        nameUz: 'Natyajnoy shift alyumin garpun profili (Harpoon)',
        nameRu: 'Алюминиевый гарпунный багет для натяжного потолка',
        layerDetailUz: `${roundQty(harpoonPerimM, 1)} m devor perimetri bo‘ylab mahkamlash`,
        layerDetailRu: `${roundQty(harpoonPerimM, 1)} м крепёжный профиль по периметру`,
        homeownerNameUz: 'Natyajnoy shift chetki profili',
        homeownerNameRu: 'Крепёжный профиль натяжного потолка',
        homeownerNoteUz: 'PVX polotnoni tarang tortib turish uchun devor profili',
        homeownerNoteRu: 'Профиль по стенам для натяжения полотна',
        netQty: roundQty(harpoonPerimM, 1),
        wastePct: 6,
        grossQty: hpGross,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pHp,
        totalCostUsd: roundQty(hpGross * pHp, 2),
      });
    }

    // 7. Wood & Aluminum Slats / Grilyato Modular Ceilings
    let slatIdx = 70;
    slatGroups.forEach(({ model, areaSqm, roomNames }) => {
      const grossArea = roundQty(areaSqm * 1.08, 1);
      const priceKey = `srn_ceil_model_${model.id}`;
      const catalogUsd = roundQty(model.priceUzsPerSqm / USD_TO_UZS_CEIL, 2);
      const unitUsd = resolvePrice(priceKey, catalogUsd);
      const roomHint = roomNames.length > 0 ? ` (${roomNames.join(', ')})` : '';
      finishesItems.push({
        id: priceKey,
        priceKey,
        srnCode: `SRN 4.02.15-${String(slatIdx++).padStart(2, '0')}`,
        assemblyGroup: 'finishes',
        nameUz: `Modulli reyka shift: ${model.nameUz}`,
        nameRu: `Реечный / модульный потолок: ${model.nameRu}`,
        layerDetailUz: `${roundQty(areaSqm, 1)} m² · ${model.subtitleUz}${roomHint}`,
        layerDetailRu: `${roundQty(areaSqm, 1)} м² · ${model.subtitleRu}${roomHint}`,
        homeownerNameUz: `${model.nameUz}`,
        homeownerNameRu: `${model.nameRu}`,
        homeownerNoteUz: `Tanlangan xonalar${roomHint} uchun reyka / panelli shift (+8%)`,
        homeownerNoteRu: `Реечный потолок для комнат${roomHint} с запасом 8%`,
        netQty: roundQty(areaSqm, 1),
        wastePct: 8,
        grossQty: grossArea,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: unitUsd,
        totalCostUsd: roundQty(grossArea * unitUsd, 2),
      });
    });

    // 8. Integrated Ceiling Lighting (LED Tape + PSU, Spots, Magnetic Track Kits)
    if (ledCoveMeters > 1) {
      const ledGrossM = Math.ceil(ledCoveMeters * 1.05);
      const pLed = resolvePrice('srn_ceil_led_tape', 3.4);
      finishesItems.push({
        id: 'srn_ceil_led_tape',
        priceKey: 'srn_ceil_led_tape',
        srnCode: 'SRN 4.02.15-75',
        assemblyGroup: 'finishes',
        nameUz: 'Yashirin shift LED lentasi (24V SMD) + Blok pitaniya',
        nameRu: 'Скрытая LED лента потолка (24V) + Блоки питания',
        layerDetailUz: `${ledRoomCount} ta xona nishasi uchun (${roundQty(ledCoveMeters, 1)} m)`,
        layerDetailRu: `Для ${ledRoomCount} комнат со скрытой подсветкой (${roundQty(ledCoveMeters, 1)} м)`,
        homeownerNameUz: 'Shift yashirin LED chirog‘i (Lenta + blok)',
        homeownerNameRu: 'Скрытая LED подсветка потолка (Лента + блоки)',
        homeownerNoteUz: 'Korob va yorug‘lik chiziqlari ichidagi chiroyli LED yoritish',
        homeownerNoteRu: 'Для мягкого свечения по контуру и внутри ниш потолка',
        netQty: roundQty(ledCoveMeters, 1),
        wastePct: 5,
        grossQty: ledGrossM,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pLed,
        totalCostUsd: roundQty(ledGrossM * pLed, 2),
      });
    }

    if (totalSpotCount > 0) {
      const pSpot = resolvePrice('srn_ceil_spots', 6.5);
      finishesItems.push({
        id: 'srn_ceil_spots',
        priceKey: 'srn_ceil_spots',
        srnCode: 'SRN 4.02.15-76',
        assemblyGroup: 'finishes',
        nameUz: 'Shift ichki LED spot svetilniklari (9W–12W)',
        nameRu: 'Встраиваемые LED споты потолочные (9–12 Вт)',
        layerDetailUz: 'Xona maydoniga mos (har 3.2 m² ga 1 ta spot)',
        layerDetailRu: 'Расчёт по площади комнат (1 спот на 3.2 м²)',
        homeownerNameUz: 'Shift LED spot chiroqlari',
        homeownerNameRu: 'Точечные LED светильники (споты)',
        homeownerNoteUz: 'Xonalarni bir tekis yorituvchi ichki spot chiroqlar',
        homeownerNoteRu: 'Встраиваемые точечные светильники для равномерного света',
        netQty: totalSpotCount,
        wastePct: 0,
        grossQty: totalSpotCount,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: pSpot,
        totalCostUsd: roundQty(totalSpotCount * pSpot, 2),
      });
    }

    if (totalTrackMeters > 0.5) {
      const trackGrossM = Math.ceil(totalTrackMeters);
      const pTrack = resolvePrice('srn_ceil_magnetic_track', 34);
      finishesItems.push({
        id: 'srn_ceil_magnetic_track',
        priceKey: 'srn_ceil_magnetic_track',
        srnCode: 'SRN 4.02.15-77',
        assemblyGroup: 'finishes',
        nameUz: 'Magnit trek tizimi (O‘rnatilgan rels + 48V trek chiroqlari)',
        nameRu: 'Магнитная трековая система (Шинопровод + светильники 48V)',
        layerDetailUz: `${trackGrossM} m o‘rnatilgan qora trek + chiziqli va spot modullar`,
        layerDetailRu: `${trackGrossM} м встроенного шинопровода со спотами`,
        homeownerNameUz: 'Magnit trek relsi va chiroqlari',
        homeownerNameRu: 'Магнитный трек и светильники',
        homeownerNoteUz: 'Zamonaviy magnit rels va harakatlanuvchi trek chiroqlari to‘plami',
        homeownerNoteRu: 'Современная магнитная рельса со сменными светильниками',
        netQty: roundQty(totalTrackMeters, 1),
        wastePct: 5,
        grossQty: trackGrossM,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pTrack,
        totalCostUsd: roundQty(trackGrossM * pTrack, 2),
      });
    }

    // 9. Ceiling Installation & Finishing Labor (SRN 4.02.15-79)
    if (netFloorAreaSqm > 0) {
      const pCeilLabor = resolvePrice('srn_ceil_install_labor', 7.8);
      finishesItems.push({
        id: 'srn_ceil_install_labor',
        priceKey: 'srn_ceil_install_labor',
        srnCode: 'SRN 4.02.15-79',
        assemblyGroup: 'finishes',
        nameUz: 'Shift montaj va pardozlash usta xizmati (GKL / Natyajnoy / LED)',
        nameRu: 'Монтаж и отделка потолков (Работа мастеров)',
        layerDetailUz: `${netFloorAreaSqm} m² karkas yig‘ish, tortish, LED va spot ulash`,
        layerDetailRu: `${netFloorAreaSqm} м² сборка каркаса, натяжка, монтаж LED и спотов`,
        homeownerNameUz: 'Shift o‘rnatish usta haqi',
        homeownerNameRu: 'Работа мастеров по потолку',
        homeownerNoteUz: 'Barcha xonalar shiftini yig‘ish, chiroq va LED ulash xizmati',
        homeownerNoteRu: 'Монтаж потолков, подсветки и светильников под ключ',
        netQty: netFloorAreaSqm,
        wastePct: 0,
        grossQty: netFloorAreaSqm,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: pCeilLabor,
        totalCostUsd: roundQty(netFloorAreaSqm * pCeilLabor, 2),
      });
    }
  }

  // =========================================================================
  // ASSEMBLY 5: DOORS, WINDOWS & ROOF (SRN 4.02.10 & SRN 4.02.12)
  // =========================================================================
  const openingsRoofItems: BimTakeoffLineItem[] = [];
  if (doorOpenings.length > 0) {
    const USD_TO_UZS_STD = 12800;
    let standardFrameCount = 0;
    let hiddenBoxCount = 0;
    let interiorHardwareCount = 0;
    let entranceCount = 0;

    // Group placed doors by their exact catalog model ID (real MAFF & Entrance UZS prices!)
    const doorGroups = new Map<
      string,
      { door: ReturnType<typeof getDoorById>; count: number; isExterior: boolean }
    >();

    for (const dOp of doorOpenings) {
      const isExt = exteriorWallIds.has(dOp.wallId);
      const model = getDoorById(dOp.doorModelId, isExt);
      const existing = doorGroups.get(model.id);
      if (existing) {
        existing.count += 1;
      } else {
        doorGroups.set(model.id, { door: model, count: 1, isExterior: isExt });
      }

      if (model.doorType === 'entrance') {
        entranceCount += 1;
      } else if (model.doorType === 'hidden') {
        hiddenBoxCount += 1;
        interiorHardwareCount += 1;
      } else {
        standardFrameCount += 1;
        interiorHardwareCount += 1;
      }
    }

    let doorSeq = 1;
    doorGroups.forEach(({ door, count }) => {
      const seqStr = String(doorSeq++).padStart(2, '0');
      const priceKey = `srn_door_model_${door.id}`;
      const catalogUsd = roundQty(door.priceUzs / USD_TO_UZS_STD, 2);
      const unitUsd = resolvePrice(priceKey, catalogUsd);
      const sizeStr = formatDoorSizeMm(door);

      openingsRoofItems.push({
        id: priceKey,
        priceKey,
        srnCode: `SRN 4.02.10-${seqStr}`,
        assemblyGroup: 'openings_roof',
        nameUz: `Eshik polotnosi: ${door.nameUz} (${door.brand})`,
        nameRu: `Дверное полотно: ${door.nameRu} (${door.brand})`,
        layerDetailUz: `${sizeStr} · ${door.country} · ${
          door.doorType === 'entrance'
            ? 'Kirish termo-eshigi (korobkasi bilan)'
            : door.doorType === 'hidden'
            ? 'Yashirin (Invisible) eshik polotnosi'
            : door.doorType === 'glazed'
            ? 'Oynali ichki eshik polotnosi'
            : 'Yopiq ichki eshik polotnosi'
        }`,
        layerDetailRu: `${sizeStr} · ${door.country} · ${
          door.doorType === 'entrance'
            ? 'Входная термодверь (в сборе)'
            : door.doorType === 'hidden'
            ? 'Полотно скрытой двери (Invisible)'
            : door.doorType === 'glazed'
            ? 'Остеклённое межкомнатное полотно'
            : 'Глухое межкомнатное полотно'
        }`,
        homeownerNameUz: `${door.nameUz} (${door.brand})`,
        homeownerNameRu: `${door.nameRu} (${door.brand})`,
        homeownerNoteUz: `${sizeStr} · 3D dizaynda tanlangan real eshik modeli`,
        homeownerNoteRu: `${sizeStr} · выбранная модель двери в 3D`,
        netQty: count,
        wastePct: 0,
        grossQty: count,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: unitUsd,
        totalCostUsd: roundQty(count * unitUsd, 2),
      });
    });

    // Companion Line A: Standard Korobka + Nalichnik Set (for solid/glazed interior doors)
    if (standardFrameCount > 0) {
      const pFrame = resolvePrice('srn_door_frame_set', 33);
      openingsRoofItems.push({
        id: 'srn_door_frame_set',
        priceKey: 'srn_door_frame_set',
        srnCode: 'SRN 4.02.10-50',
        assemblyGroup: 'openings_roof',
        nameUz: 'Korobka + Nalichnik to‘plami (Teleskopik)',
        nameRu: 'Комплект коробки и телескопических наличников',
        layerDetailUz: 'Har bir standart/oynali ichki eshik uchun (2 tomonlama nalichnik)',
        layerDetailRu: 'Для каждой стандартной/остеклённой двери (двусторонние наличники)',
        homeownerNameUz: 'Eshik korobkasi va nalichniklari',
        homeownerNameRu: 'Коробка и наличники для дверей',
        homeownerNoteUz: 'Ichki eshiklarni devorga chiroyli romlab o‘rnatish uchun',
        homeownerNoteRu: 'Для аккуратного обрамления проёмов с обеих сторон',
        netQty: standardFrameCount,
        wastePct: 0,
        grossQty: standardFrameCount,
        unitUz: 'to‘plam',
        unitRu: 'компл',
        unitPriceUsd: pFrame,
        totalCostUsd: roundQty(standardFrameCount * pFrame, 2),
      });
    }

    // Companion Line B: Hidden Aluminum Box for Invisible Doors
    if (hiddenBoxCount > 0) {
      const pHiddenBox = resolvePrice('srn_door_hidden_box', 115);
      openingsRoofItems.push({
        id: 'srn_door_hidden_box',
        priceKey: 'srn_door_hidden_box',
        srnCode: 'SRN 4.02.10-51',
        assemblyGroup: 'openings_roof',
        nameUz: 'Yashirin alyuminiy korobka (Invisible Box)',
        nameRu: 'Скрытый алюминиевый короб (Invisible Box)',
        layerDetailUz: 'Anodlangan alyuminiy profil + yashirin 3D petlyalar o‘rni',
        layerDetailRu: 'Анодированный алюминиевый профиль под отделку вровень со стеной',
        homeownerNameUz: 'Yashirin eshik alyuminiy korobkasi',
        homeownerNameRu: 'Скрытый алюминиевый короб (Invisible)',
        homeownerNoteUz: 'Devor bilan tekis turadigan yashirin eshiklar uchun maxsus rom',
        homeownerNoteRu: 'Специальный скрытый короб для дверей в уровень со стеной',
        netQty: hiddenBoxCount,
        wastePct: 0,
        grossQty: hiddenBoxCount,
        unitUz: 'to‘plam',
        unitRu: 'компл',
        unitPriceUsd: pHiddenBox,
        totalCostUsd: roundQty(hiddenBoxCount * pHiddenBox, 2),
      });
    }

    // Companion Line C: Door Hardware Set (Handles, Magnetic Lock, Hinges)
    if (interiorHardwareCount > 0) {
      const pHardware = resolvePrice('srn_door_hardware_set', 24);
      openingsRoofItems.push({
        id: 'srn_door_hardware_set',
        priceKey: 'srn_door_hardware_set',
        srnCode: 'SRN 4.02.10-52',
        assemblyGroup: 'openings_roof',
        nameUz: 'Furnitura to‘plami (Tutqich, magnit qulf, petlyalar)',
        nameRu: 'Комплект фурнитуры (Ручка, магнитный замок, петли)',
        layerDetailUz: '2 tomonlama tutqich + shovqinsiz magnit mexanizm + 3 dona petlya',
        layerDetailRu: 'Двусторонняя ручка + бесшумный магнитный замок + 3 петли',
        homeownerNameUz: 'Eshik tutqichi, qulfi va petlyalari',
        homeownerNameRu: 'Ручки, замки и петли для дверей',
        homeownerNoteUz: 'Har bir ichki eshik uchun to‘liq sifatli furnitura to‘plami',
        homeownerNoteRu: 'Полный комплект ручек, магнитных замков и петель',
        netQty: interiorHardwareCount,
        wastePct: 0,
        grossQty: interiorHardwareCount,
        unitUz: 'to‘plam',
        unitRu: 'компл',
        unitPriceUsd: pHardware,
        totalCostUsd: roundQty(interiorHardwareCount * pHardware, 2),
      });
    }

    // Companion Line D: Door Installation Work (Montaj + Penopolietilen ko'pik)
    const pInstall = resolvePrice('srn_door_installation', entranceCount > 0 ? 32 : 28);
    openingsRoofItems.push({
      id: 'srn_door_installation',
      priceKey: 'srn_door_installation',
      srnCode: 'SRN 4.02.10-53',
      assemblyGroup: 'openings_roof',
      nameUz: 'Eshik bloklarini o‘rnatish ishi (Montaj + ko‘pik)',
      nameRu: 'Монтаж дверных блоков (с пеной и регулировкой)',
      layerDetailUz: `${doorOpenings.length} ta eshik o‘rnatish, qulf kesish va sozlash`,
      layerDetailRu: `Установка ${doorOpenings.length} дверей, врезка фурнитуры и регулировка`,
      homeownerNameUz: 'Eshiklarni o‘rnatish usta xizmati',
      homeownerNameRu: 'Установка (монтаж) дверей под ключ',
      homeownerNoteUz: 'Montaj ko‘pigi, qulf o‘yish va to‘liq sozlash bilan birga',
      homeownerNoteRu: 'Включая монтажную пену, врезку ручек и точную регулировку',
      netQty: doorOpenings.length,
      wastePct: 0,
      grossQty: doorOpenings.length,
      unitUz: 'dona',
      unitRu: 'шт',
      unitPriceUsd: pInstall,
      totalCostUsd: roundQty(doorOpenings.length * pInstall, 2),
    });
  }

  if (windowOpenings.length > 0 && windowAreaSqm > 0) {
    const USD_TO_UZS_WIN = 12800;
    let totalPodokonnikM = 0;
    let totalOtlivM = 0;

    // Group placed windows by chosen IMZO catalog model
    const winGroups = new Map<
      string,
      { model: ReturnType<typeof getWindowById>; areaSqm: number; count: number; colorLabelUz: string; colorLabelRu: string }
    >();

    for (const wOp of windowOpenings) {
      const model = getWindowById(wOp.windowModelId);
      const area = Math.max(0.25, wOp.width * wOp.height);
      const colKey = wOp.frameColor || model.defaultFrameColor;
      const colSpec = WINDOW_FRAME_PALETTE[colKey];
      const existing = winGroups.get(model.id);
      if (existing) {
        existing.areaSqm += area;
        existing.count += 1;
      } else {
        winGroups.set(model.id, {
          model,
          areaSqm: area,
          count: 1,
          colorLabelUz: colSpec.labelUz,
          colorLabelRu: colSpec.labelRu,
        });
      }
      if (!model.isBalconyDoor) {
        totalPodokonnikM += wOp.width + 0.12;
        totalOtlivM += wOp.width + 0.08;
      }
    }

    let winSeq = 60;
    winGroups.forEach(({ model, areaSqm, count, colorLabelUz, colorLabelRu }) => {
      const roundedArea = roundQty(areaSqm, 2);
      const priceKey = `srn_window_model_${model.id}`;
      const catalogUsdSqm = roundQty(model.priceUzsPerSqm / USD_TO_UZS_WIN, 2);
      const unitUsd = resolvePrice(priceKey, catalogUsdSqm);

      openingsRoofItems.push({
        id: priceKey,
        priceKey,
        srnCode: `SRN 4.02.10-${winSeq++}`,
        assemblyGroup: 'openings_roof',
        nameUz: `IMZO Deraza: ${model.nameUz} (${count} dona)`,
        nameRu: `Окно IMZO: ${model.nameRu} (${count} шт)`,
        layerDetailUz: `${model.profileMaterial === 'thermal_aluminum' ? 'Termal Alyumin' : 'PVX'} · ${model.glazingLayers}-qatlam shisha · ${colorLabelUz}`,
        layerDetailRu: `${model.profileMaterial === 'thermal_aluminum' ? 'Термо-алюминий' : 'ПВХ'} · ${model.glazingLayers}-слойный пакет · ${colorLabelRu}`,
        homeownerNameUz: `IMZO ${model.nameUz} (${count} ta)`,
        homeownerNameRu: `IMZO ${model.nameRu} (${count} шт)`,
        homeownerNoteUz: `${roundedArea} m² · ${colorLabelUz} profil`,
        homeownerNoteRu: `${roundedArea} м² · профиль ${colorLabelRu}`,
        netQty: roundedArea,
        wastePct: 0,
        grossQty: roundedArea,
        unitUz: 'm²',
        unitRu: 'м²',
        unitPriceUsd: unitUsd,
        totalCostUsd: roundQty(roundedArea * unitUsd, 2),
      });
    });

    // Companion Line 1: Interior Podokonnik (Window Sill)
    if (totalPodokonnikM > 0.2) {
      const podM = roundQty(totalPodokonnikM, 1);
      const pPod = resolvePrice('srn_window_podokonnik', 14.5);
      openingsRoofItems.push({
        id: 'srn_window_podokonnik',
        priceKey: 'srn_window_podokonnik',
        srnCode: 'SRN 4.02.10-80',
        assemblyGroup: 'openings_roof',
        nameUz: 'Deraza tokchasi (Podokonnik PVX 300 mm)',
        nameRu: 'Подоконник ПВХ (ширина 300 мм)',
        layerDetailUz: 'Ichki oyna tokchalari (chetdan +6 sm chiqishi bilan)',
        layerDetailRu: 'Внутренние подоконники с припуском на откосы',
        homeownerNameUz: 'Deraza tokchalari (Podokonnik)',
        homeownerNameRu: 'Подоконники для окон',
        homeownerNoteUz: 'Barcha derazalar kengligi bo‘yicha aniq hisoblangan',
        homeownerNoteRu: 'Точный расчёт по ширине всех окон в доме',
        netQty: podM,
        wastePct: 0,
        grossQty: podM,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pPod,
        totalCostUsd: roundQty(podM * pPod, 2),
      });
    }

    // Companion Line 2: Exterior Otliv (Rain Drip Ledge)
    if (totalOtlivM > 0.2) {
      const otlM = roundQty(totalOtlivM, 1);
      const pOtl = resolvePrice('srn_window_otliv', 6.2);
      openingsRoofItems.push({
        id: 'srn_window_otliv',
        priceKey: 'srn_window_otliv',
        srnCode: 'SRN 4.02.10-81',
        assemblyGroup: 'openings_roof',
        nameUz: 'Tashqi yomg‘ir qaytaruvchi (Otliv 150 mm)',
        nameRu: 'Наружный водоотлив (Оцинкованный 150 мм)',
        layerDetailUz: 'Fasad tomondan suv oqizuvchi metall profil',
        layerDetailRu: 'Металлический отлив для защиты от дождя',
        homeownerNameUz: 'Deraza tashqi otlivi (suv qaytaruvchi)',
        homeownerNameRu: 'Наружные оконные отливы',
        homeownerNoteUz: 'Yomg‘ir suvi devorga kirmasligi uchun tashqi metall profil',
        homeownerNoteRu: 'Защищает фасад от дождевой воды под окнами',
        netQty: otlM,
        wastePct: 0,
        grossQty: otlM,
        unitUz: 'metr',
        unitRu: 'м',
        unitPriceUsd: pOtl,
        totalCostUsd: roundQty(otlM * pOtl, 2),
      });
    }

    // Companion Line 3: Mounting Foam (Montaj ko'pigi / Pena)
    const foamCans = Math.max(1, Math.ceil(windowOpenings.length * 0.75));
    const pFoam = resolvePrice('srn_window_foam', 5.8);
    openingsRoofItems.push({
      id: 'srn_window_foam',
      priceKey: 'srn_window_foam',
      srnCode: 'SRN 4.02.10-82',
      assemblyGroup: 'openings_roof',
      nameUz: 'Professional montaj ko‘pigi (Pena + germetik)',
      nameRu: 'Профессиональная монтажная пена и герметик',
      layerDetailUz: `${windowOpenings.length} ta deraza atrofini germetik yopish`,
      layerDetailRu: `Герметизация швов для ${windowOpenings.length} окон`,
      homeownerNameUz: 'Deraza montaj ko‘pigi (Pena)',
      homeownerNameRu: 'Монтажная пена для окон',
      homeownerNoteUz: 'Deraza chetidan sovuq kirmasligi uchun issiq izolyatsiya',
      homeownerNoteRu: 'Для плотной теплоизоляции оконных швов',
      netQty: foamCans,
      wastePct: 0,
      grossQty: foamCans,
      unitUz: 'ballon',
      unitRu: 'баллон',
      unitPriceUsd: pFoam,
      totalCostUsd: roundQty(foamCans * pFoam, 2),
    });

    // Companion Line 4: Window Installation Work
    const pWinInstall = resolvePrice('srn_window_installation', 22);
    openingsRoofItems.push({
      id: 'srn_window_installation',
      priceKey: 'srn_window_installation',
      srnCode: 'SRN 4.02.10-83',
      assemblyGroup: 'openings_roof',
      nameUz: 'Deraza bloklarini o‘rnatish va sozlash ishi (IMZO Montaj)',
      nameRu: 'Монтаж и регулировка оконных блоков (IMZO)',
      layerDetailUz: `${windowOpenings.length} ta deraza, podokonnik va otliv o‘rnatish`,
      layerDetailRu: `Установка ${windowOpenings.length} окон, подоконников и отливов`,
      homeownerNameUz: 'Derazalarni o‘rnatish usta xizmati',
      homeownerNameRu: 'Установка (монтаж) окон под ключ',
      homeownerNoteUz: 'Podokonnik, otliv va tabaqalarni aniq sozlash bilan birga',
      homeownerNoteRu: 'Включая монтаж подоконников, отливов и регулировку створок',
      netQty: windowOpenings.length,
      wastePct: 0,
      grossQty: windowOpenings.length,
      unitUz: 'dona',
      unitRu: 'шт',
      unitPriceUsd: pWinInstall,
      totalCostUsd: roundQty(windowOpenings.length * pWinInstall, 2),
    });
  }

  if (isFullBuild && roofSurfaceAreaSqm > 0) {
    if (roofType !== 'flat_roof') {
      const timberNet = roofSurfaceAreaSqm * 0.042;
      const timberGross = roundQty(timberNet * 1.08, 2);
      const pTimber = resolvePrice('srn_roof_timber', 260);
      openingsRoofItems.push({
        id: 'srn_roof_timber',
        priceKey: 'srn_roof_timber',
        srnCode: 'SRN 4.02.12-01',
        assemblyGroup: 'openings_roof',
        nameUz: 'Tom yog‘och karkasi (Stropila va obreshetka)',
        nameRu: 'Стропильная система и обрешётка (Хвоя)',
        layerDetailUz: 'Antiseptiklangan qarag‘ay brusi 50×150 mm',
        layerDetailRu: 'Антисептированный брус 50×150 мм',
        homeownerNameUz: 'Tom yog‘ochlari (Stropila / Reyka)',
        homeownerNameRu: 'Пиломатериалы для крыши (Брус / Доска)',
        homeownerNoteUz: 'Tom karkasini yig‘ish uchun yog‘och, 8% zaxirasi bilan',
        homeownerNoteRu: 'Для деревянного каркаса кровли, запас 8%',
        netQty: roundQty(timberNet, 2),
        wastePct: 8,
        grossQty: timberGross,
        unitUz: 'm³',
        unitRu: 'м³',
        unitPriceUsd: pTimber,
        totalCostUsd: roundQty(timberGross * pTimber, 2),
      });
    }

    const membraneNet = roofSurfaceAreaSqm * 2;
    const membraneGross = roundQty(membraneNet * 1.1, 1);
    const pMembrane = resolvePrice('srn_roof_membranes', 1.4);
    openingsRoofItems.push({
      id: 'srn_roof_membranes',
      priceKey: 'srn_roof_membranes',
      srnCode: 'SRN 4.02.12-02',
      assemblyGroup: 'openings_roof',
      nameUz: 'Bug‘ va gidroizolyatsiya membranalari',
      nameRu: 'Паро- и гидроизоляционные мембраны',
      layerDetailUz: 'Ikki tomonlama tom himoya pardasi',
      layerDetailRu: 'Двухслойная кровельная мембрана',
      homeownerNameUz: 'Tom namlik va bug‘ himoya pardasi',
      homeownerNameRu: 'Защитная плёнка для крыши (паро/гидро)',
      homeownerNoteUz: 'Yomg‘ir va kondensatdan himoya, 10% zaxirasi bilan',
      homeownerNoteRu: 'Защита утеплителя от влаги и конденсата, запас 10%',
      netQty: roundQty(membraneNet, 1),
      wastePct: 10,
      grossQty: membraneGross,
      unitUz: 'm²',
      unitRu: 'м²',
      unitPriceUsd: pMembrane,
      totalCostUsd: roundQty(membraneGross * pMembrane, 2),
    });

    const woolGross = roundQty(roofSurfaceAreaSqm * 1.05, 1);
    const pWool = resolvePrice('srn_roof_insulation', 6.5);
    openingsRoofItems.push({
      id: 'srn_roof_insulation',
      priceKey: 'srn_roof_insulation',
      srnCode: 'SRN 4.02.12-03',
      assemblyGroup: 'openings_roof',
      nameUz: 'Mineral paxta issiqlik izolyatsiyasi (100 mm)',
      nameRu: 'Теплоизоляция из минеральной ваты (100 мм)',
      layerDetailUz: 'Bazalt plita 50+50 mm (SHNQ energiya standarti)',
      layerDetailRu: 'Базальтовая плита 50+50 мм (стандарт SHNQ)',
      homeownerNameUz: 'Tom issiqlik izolyatsiyasi (Minvata 10 sm)',
      homeownerNameRu: 'Утеплитель крыши (Минвата 10 см)',
      homeownerNoteUz: 'Qishda issiq, yozda salqin saqlash uchun, 5% zaxira bilan',
      homeownerNoteRu: 'Сохраняет тепло зимой и прохладу летом, запас 5%',
      netQty: roofSurfaceAreaSqm,
      wastePct: 5,
      grossQty: woolGross,
      unitUz: 'm²',
      unitRu: 'м²',
      unitPriceUsd: pWool,
      totalCostUsd: roundQty(woolGross * pWool, 2),
    });

    const roofCoverGross = roundQty(roofSurfaceAreaSqm * 1.1, 1);
    const roofPriceKey = `srn_roof_cover_${roofType}`;
    const roofMeta =
      roofType === 'metal_tile'
        ? {
            uz: 'Metallocherepitsa tom qoplamasi (0.45 mm)',
            ru: 'Кровля из металлочерепицы (0.45 мм)',
            homeUz: 'Metallocherepitsa (tom qoplamasi)',
            homeRu: 'Металлочерепица (покрытие крыши)',
            price: 11.5,
          }
        : roofType === 'profnastil'
        ? {
            uz: 'Profnastil tom qoplamasi (0.45 mm)',
            ru: 'Кровля из профнастила (0.45 мм)',
            homeUz: 'Profnastil (tom qoplamasi)',
            homeRu: 'Профнастил (покрытие крыши)',
            price: 9.2,
          }
        : {
            uz: 'Yassi tom EPDM / 2-qatlam bitum qoplama',
            ru: 'Плоская кровля EPDM / 2-слойная наплавляемая',
            homeUz: 'Yassi tom qoplamasi (suv o‘tkazmas)',
            homeRu: 'Покрытие плоской крыши',
            price: 14.5,
          };

    const pRoofCover = resolvePrice(roofPriceKey, roofMeta.price);
    openingsRoofItems.push({
      id: roofPriceKey,
      priceKey: roofPriceKey,
      srnCode: 'SRN 4.02.12-04',
      assemblyGroup: 'openings_roof',
      nameUz: roofMeta.uz,
      nameRu: roofMeta.ru,
      layerDetailUz: '+10% ustma-ust qoplash (naxlyost) zaxirasi',
      layerDetailRu: '+10% запас на нахлёст и подрезку',
      homeownerNameUz: roofMeta.homeUz,
      homeownerNameRu: roofMeta.homeRu,
      homeownerNoteUz: 'Tom yopish materiali, 10% ustma-ust qoplash zaxirasi bilan',
      homeownerNoteRu: 'Кровельное покрытие с учётом 10% нахлёста',
      netQty: roofSurfaceAreaSqm,
      wastePct: 10,
      grossQty: roofCoverGross,
      unitUz: 'm²',
      unitRu: 'м²',
      unitPriceUsd: pRoofCover,
      totalCostUsd: roundQty(roofCoverGross * pRoofCover, 2),
    });
  }

  // =========================================================================
  // ASSEMBLY 6: 3D FURNITURE & FIXTURES
  // =========================================================================
  const furnGrouped = new Map<string, { item: PlacedFurniture; qty: number }>();
  for (const f of furniture) {
    const existing = furnGrouped.get(f.catalogId);
    if (existing) {
      existing.qty += 1;
    } else {
      furnGrouped.set(f.catalogId, { item: f, qty: 1 });
    }
  }

  const furnitureItems: BimTakeoffLineItem[] = Array.from(furnGrouped.values()).map(
    ({ item, qty }, idx) => {
      const cat = getFurnitureCatalogItem(item.catalogId);
      const unitPrice = resolvePrice(item.catalogId, item.price || cat.price, true);
      const labelUz = cat.nameUz || item.name || cat.name;
      const labelRu = cat.nameRu || item.name || cat.name;
      const brandPrefix = cat.brand ? `${cat.brand} · ` : '';
      const dimTextUz =
        cat.dimensionsLabel ||
        `${cat.dimensions.width}×${cat.dimensions.depth}×${cat.dimensions.height} m`;
      const dimTextRu =
        cat.dimensionsLabel
          ? cat.dimensionsLabel.replace('sm', 'см')
          : `${cat.dimensions.width}×${cat.dimensions.depth}×${cat.dimensions.height} м`;
      return {
        id: `srn_furn_${item.catalogId}`,
        priceKey: item.catalogId,
        isFurniture: true,
        srnCode: `INT-${String(idx + 1).padStart(2, '0')}`,
        assemblyGroup: 'furniture',
        nameUz: labelUz,
        nameRu: labelRu,
        layerDetailUz: `${brandPrefix}${dimTextUz}`,
        layerDetailRu: `${brandPrefix}${dimTextRu}`,
        homeownerNameUz: labelUz,
        homeownerNameRu: labelRu,
        homeownerNoteUz: `${brandPrefix}O‘lchami: ${dimTextUz}`,
        homeownerNoteRu: `${brandPrefix}Размер: ${dimTextRu}`,
        netQty: qty,
        wastePct: 0,
        grossQty: qty,
        unitUz: 'dona',
        unitRu: 'шт',
        unitPriceUsd: unitPrice,
        totalCostUsd: roundQty(qty * unitPrice, 2),
      };
    }
  );

  const sumItems = (items: BimTakeoffLineItem[]) =>
    roundQty(items.reduce((s, it) => s + it.totalCostUsd, 0), 2);

  const assemblies: BimAssemblyGroup[] = [
    {
      id: 'foundation',
      order: 1,
      srnRef: 'SRN 4.02.06',
      titleUz: '1. Poydevor va Seysmopoyas',
      titleRu: '1. Фундамент и Сейсмопояс',
      subtitleUz: 'Tasma temir-beton lenta (400×800mm) va seysmik kamar',
      subtitleRu: 'Монолитная ж/б лента (400×800мм) и сейсмопояс',
      homeownerTitleUz: '1. Poydevor va Beton ishlari',
      homeownerTitleRu: '1. Фундамент и Бетонные работы',
      homeownerSubtitleUz: 'Poydevor betoni, armatura, namlikdan himoya',
      homeownerSubtitleRu: 'Бетон, арматура, защита от влаги и сейсмопояс',
      items: foundationItems,
      subtotalUsd: sumItems(foundationItems),
      includedInScope: isFullBuild,
    },
    {
      id: 'masonry',
      order: 2,
      srnRef: 'SRN 4.02.08',
      titleUz: '2. Tashqi va Ichki Devorlar',
      titleRu: '2. Наружные и Внутренние Стены',
      subtitleUz:
        wallSystem === 'brick_380'
          ? 'Pishgan g‘isht (380mm tashqi / 120mm ichki) · o‘ymalar chegirilgan'
          : 'Gazoblok D500 (300mm tashqi / 150mm ichki) · o‘ymalar chegirilgan',
      subtitleRu:
        wallSystem === 'brick_380'
          ? 'Жжёный кирпич (380мм наруж. / 120мм внутр.) · проёмы вычтены'
          : 'Газоблок D500 (300мм наруж. / 150мм внутр.) · проёмы вычтены',
      homeownerTitleUz: '2. G‘isht va Devor urish',
      homeownerTitleRu: '2. Кладка стен (Кирпич / Газоблок)',
      homeownerSubtitleUz:
        wallSystem === 'brick_380'
          ? 'Pishgan g‘isht, sement-qum qorishma va temir to‘r'
          : 'Gazoblok, blok kleyi va mustahkamlash to‘ri',
      homeownerSubtitleRu:
        wallSystem === 'brick_380'
          ? 'Кирпич, кладочный раствор и арматурная сетка'
          : 'Газоблок, клей для блоков и армирующая сетка',
      items: masonryItems,
      subtotalUsd: sumItems(masonryItems),
      includedInScope: isFullBuild,
    },
    {
      id: 'flooring',
      order: 3,
      srnRef: 'SRN 4.02.11',
      titleUz: '3. Pol Konstruksiyasi',
      titleRu: '3. Конструкция Пола',
      subtitleUz: 'Styajka (60mm), nam zonalar gidroizolyatsiyasi va 3D pol qoplamasi',
      subtitleRu: 'Стяжка (60мм), гидроизоляция влажных зон и 3D покрытие',
      homeownerTitleUz: '3. Pol va Kafel / Laminat',
      homeownerTitleRu: '3. Пол, Плитка и Ламинат',
      homeownerSubtitleUz: 'Pol styajkasi, kafel, laminat/parket, plintus',
      homeownerSubtitleRu: 'Стяжка пола, плитка, ламинат/паркет и плинтус',
      items: flooringItems,
      subtotalUsd: sumItems(flooringItems),
      includedInScope: true,
    },
    {
      id: 'finishes',
      order: 4,
      srnRef: 'SRN 4.02.15',
      titleUz: '4. Devor va Shift Pardozi',
      titleRu: '4. Отделка Стен и Потолков',
      subtitleUz: 'Suvoq, 2 qatlam shpaklyovka, gruntovka, gulqog‘oz/bo‘yoq va shift',
      subtitleRu: 'Штукатурка, 2 слоя шпаклёвки, грунтовка, обои/краска и потолок',
      homeownerTitleUz: '4. Suvoq, Bo‘yoq va Oboy (Pardoz)',
      homeownerTitleRu: '4. Штукатурка, Краска и Обои (Отделка)',
      homeownerSubtitleUz: 'Suvoq, shpaklyovka, gruntovka, bo‘yoq, gulqog‘oz',
      homeownerSubtitleRu: 'Штукатурка, шпаклёвка, грунтовка, краска, обои и потолок',
      items: finishesItems,
      subtotalUsd: sumItems(finishesItems),
      includedInScope: true,
    },
    {
      id: 'openings_roof',
      order: 5,
      srnRef: isFullBuild ? 'SRN 4.02.10 · 4.02.12' : 'SRN 4.02.10',
      titleUz: isFullBuild ? '5. Eshik, Deraza va Tom' : '5. Eshik va Derazalar',
      titleRu: isFullBuild ? '5. Двери, Окна и Кровля' : '5. Двери и Окна',
      subtitleUz: isFullBuild
        ? 'Eshik/deraza bloklari, stropila, issiqlik izolyatsiyasi va tom qoplamasi'
        : 'Eshik va energiya tejovchi deraza bloklari',
      subtitleRu: isFullBuild
        ? 'Дверные/оконные блоки, стропила, утепление и кровельное покрытие'
        : 'Дверные и энергосберегающие оконные блоки',
      homeownerTitleUz: isFullBuild
        ? '5. Tom yopish, Eshik va Derazalar'
        : '5. Eshik va Derazalar',
      homeownerTitleRu: isFullBuild
        ? '5. Крыша, Двери и Окна'
        : '5. Двери и Окна',
      homeownerSubtitleUz: isFullBuild
        ? 'Tom qoplamasi, yog‘och, kirish/ichki eshiklar, derazalar'
        : 'Kirish/ichki eshiklar va issiq saqlovchi derazalar',
      homeownerSubtitleRu: isFullBuild
        ? 'Кровля, брус, утепление, входные/межкомнатные двери и окна'
        : 'Входные/межкомнатные двери и тёплые окна',
      items: openingsRoofItems,
      subtotalUsd: sumItems(openingsRoofItems),
      includedInScope: true,
    },
    {
      id: 'furniture',
      order: 6,
      srnRef: 'INTERIOR 3D',
      titleUz: '6. Mebel va Jihozlar',
      titleRu: '6. Мебель и Оснащение',
      subtitleUz: '3D studiyada joylashtirilgan barcha mebel va bezaklar',
      subtitleRu: 'Вся мебель и декор, размещённые в 3D студии',
      homeownerTitleUz: '6. Mebel va Uy jihozlari',
      homeownerTitleRu: '6. Мебель и Предметы интерьера',
      homeownerSubtitleUz: 'Xonalarga joylangan barcha mebellar va bezaklar',
      homeownerSubtitleRu: 'Вся мебель и декор, расставленные по комнатам',
      items: furnitureItems,
      subtotalUsd: sumItems(furnitureItems),
      includedInScope: true,
    },
  ];

  const structuralSubtotalUsd = roundQty(
    assemblies[0].subtotalUsd +
      assemblies[1].subtotalUsd +
      (isFullBuild ? assemblies[4].subtotalUsd : 0),
    2
  );
  const finishesSubtotalUsd = roundQty(
    assemblies[2].subtotalUsd +
      assemblies[3].subtotalUsd +
      (!isFullBuild ? assemblies[4].subtotalUsd : 0),
    2
  );
  const materialsOnlySubtotalUsd = roundQty(structuralSubtotalUsd + finishesSubtotalUsd, 2);
  const furnitureSubtotalUsd = assemblies[5].subtotalUsd;
  const grandTotalUsd = roundQty(
    assemblies.reduce((s, a) => s + a.subtotalUsd, 0),
    2
  );
  const costPerSqmUsd =
    netFloorAreaSqm > 0 ? roundQty(grandTotalUsd / netFloorAreaSqm, 2) : 0;

  return {
    wallSystem,
    roofType,
    constructionScope,
    metrics: {
      footprintAreaSqm,
      netFloorAreaSqm,
      exteriorWallLengthM: roundQty(exteriorWallLengthM, 1),
      interiorWallLengthM: roundQty(interiorWallLengthM, 1),
      exteriorNetWallAreaSqm: roundQty(exteriorNetWallAreaSqm, 1),
      interiorNetWallAreaSqm: roundQty(interiorNetWallAreaSqm, 1),
      totalOpeningsAreaSqm: roundQty(totalOpeningsAreaSqm, 1),
      totalMasonryVolumeM3,
      interiorFinishFacesSqm: roundQty(interiorFinishFacesSqm, 1),
      wetRoomAreaSqm,
      netSkirtingLengthM,
      roofSurfaceAreaSqm,
      doorCount: doorOpenings.length,
      windowCount: windowOpenings.length,
      windowAreaSqm,
    },
    assemblies,
    structuralSubtotalUsd,
    finishesSubtotalUsd,
    materialsOnlySubtotalUsd,
    furnitureSubtotalUsd,
    grandTotalUsd,
    costPerSqmUsd,
  };
}
