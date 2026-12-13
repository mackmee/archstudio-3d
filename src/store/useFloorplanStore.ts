import { create } from 'zustand';
import {
  BackgroundImage,
  CalibrationState,
  EditorMode,
  LightingPreset,
  Opening,
  PlacedFurniture,
  Point2D,
  Room,
  Selected3DTarget,
  ToolType,
  View2DMode,
  View3DSettings,
  Wall,
  ProjectMetadata,
  ReadinessChecklist,
  MarketPresetType,
  InteriorPresetKey,
  BackdropMode,
  BimWallSystem,
  BimRoofType,
  BimConstructionScope,
} from '@/types/floorplan';
import { distance } from '@/lib/geometry';
import { splitWallsAtIntersections, getRoomBoundingWalls } from '@/lib/wallGeometry';
import {
  recomputeRoomsFromWalls,
  getRoomInteriorWallFaces,
  hydrateRoomsFloorTopology,
  isWetRoomName,
  getDefaultFloorMaterialForRoom,
} from '@/lib/roomTopology';
import { getMaterialById } from '@/data/materials';
import { getUzbekistanMarketPreset } from '@/lib/estimator';
import { classifyExteriorWalls } from '@/lib/revitSrnEngine';
import {
  DEFAULT_FLOOR_MATERIAL_ID,
  DEFAULT_CEILING_MATERIAL_ID,
  DEFAULT_WALL_MATERIAL_ID,
  MaterialItem,
  syncCustomMaterialsRegistry,
} from '@/data/materials';
import { DoorHandleFinish } from '@/data/doorsCatalog';
import { WindowFrameColor, getWindowById } from '@/data/windowsCatalog';
import { CeilingLedColor, getCeilingModelById } from '@/data/ceilingsCatalog';
import {
  COLOR_PALETTES,
  getDesignStyleById,
  getColorPaletteById,
} from '@/data/designThemes';

interface ProjectState {
  projectName: string;
  targetAreaSqm?: number;
  numRooms?: number;
  isCalibrated: boolean;
  pixelsPerMeter: number;
  ceilingHeight: number;
  backgroundImage: BackgroundImage | null;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  furniture: PlacedFurniture[];
  floorMaterialId: string;
  ceilingMaterialId: string;
  // Estimator overrides & settings
  customMaterialPrices: Record<string, number>;
  customFurniturePrices: Record<string, number>;
  wasteFactor: number;
  includeLabor: boolean;
  laborRatePerSqm: number;
  includeDelivery: boolean;
  deliveryFee: number;
  view2DMode?: View2DMode;
}

interface FloorplanStore extends ProjectState {
  // App Mode (Onboarding / 2D / 3D / Estimator)
  currentMode: EditorMode;
  setCurrentMode: (mode: EditorMode) => void;

  // 2D View Mode (Split / Overlay / Clean)
  view2DMode: View2DMode;
  setView2DMode: (mode: View2DMode) => void;
  splitAllWallsAtIntersections: () => { wallsSplit: number; junctionsSnapped: number };

  // Project Metadata Actions
  setProjectMetadata: (partial: Partial<ProjectMetadata>) => void;
  getReadinessChecklist: () => ReadinessChecklist;

  // Estimator Actions
  setCustomMaterialPrice: (materialId: string, price: number) => void;
  setCustomFurniturePrice: (catalogId: string, price: number) => void;
  setWasteFactor: (factor: number) => void;
  setIncludeLabor: (include: boolean) => void;
  setLaborRatePerSqm: (rate: number) => void;
  setIncludeDelivery: (include: boolean) => void;
  setDeliveryFee: (fee: number) => void;
  applyUzbekistanMarketPreset: (preset: MarketPresetType) => void;
  resetPriceOverrides: () => void;

  // Stage 14: Revit BIM Structural Settings & SHNQ Auto-Fix
  bimWallSystem: BimWallSystem;
  bimRoofType: BimRoofType;
  bimConstructionScope: BimConstructionScope;
  setBimWallSystem: (system: BimWallSystem) => void;
  setBimRoofType: (roof: BimRoofType) => void;
  setBimConstructionScope: (scope: BimConstructionScope) => void;
  applyShnqAutoFix: () => {
    ceilingFixed: boolean;
    wallsUpgraded: number;
    windowsWidened: number;
  };

  // 3D View Settings & Selection
  view3dSettings: View3DSettings;
  selected3DTarget: Selected3DTarget | null;
  isTransformDragging: boolean;
  setIsTransformDragging: (isDragging: boolean) => void;
  isDraggingFurniture3D: boolean;
  setIsDraggingFurniture3D: (isDragging: boolean) => void;
  interactionMode3D: 'view' | 'move';
  setInteractionMode3D: (mode: 'view' | 'move') => void;
  is3DEntryModalOpen: boolean;
  setIs3DEntryModalOpen: (open: boolean) => void;
  setView3dSettings: (partial: Partial<View3DSettings>) => void;
  toggleCeiling3D: () => void;
  toggleRoomLabels3D: () => void;
  setCameraMode3D: (mode: 'orbit' | 'walkthrough') => void;
  setLightingPreset: (preset: LightingPreset) => void;
  setTimeOfDay: (time: number) => void;
  applyInteriorPreset: (presetKey: InteriorPresetKey) => void;
  activeStyleId: string;
  activePaletteId: string;
  applyDesignTheme: (options: { styleId?: string; paletteId?: string }) => {
    appliedStyleId: string;
    appliedPaletteId: string;
  };
  toggleCutawayMode: () => void;
  setFocusedRoomId: (id: string | null) => void;
  toggleFovMode: () => void;
  setCameraFov: (fov: number) => void;
  toggleAutoHideBlockingWalls: () => void;
  toggleHighQualityPostProcessing: () => void;
  toggleDarkStudioMode: () => void;
  setBackdropMode: (mode: BackdropMode) => void;
  openDoors: Record<string, boolean>;
  toggleDoorOpen: (openingId: string) => void;
  setDoorOpen: (openingId: string, isOpen: boolean) => void;
  // Stage 18: Interactive 3D Door Catalog Actions
  setDoorModel: (openingId: string, doorModelId: string) => void;
  applyDoorModelToAllInteriorDoors: (doorModelId: string) => number;
  setDoorHandleFinish: (openingId: string, finish: DoorHandleFinish) => void;
  applyDoorHandleFinishToAll: (finish: DoorHandleFinish) => void;
  // Stage 19: Interactive 3D IMZO Window Catalog Actions
  openWindows: Record<string, boolean>;
  toggleWindowOpen: (openingId: string) => void;
  setWindowModel: (openingId: string, windowModelId: string) => void;
  applyWindowModelToAll: (windowModelId: string) => number;
  setWindowFrameColor: (openingId: string, frameColor: WindowFrameColor) => void;
  applyWindowFrameColorToAll: (frameColor: WindowFrameColor) => void;
  setSelected3DTarget: (target: Selected3DTarget | null) => void;
  applyMaterialToRoom: (roomId: string, materialId: string) => number;

  // Furniture Actions
  addFurniture: (item: Omit<PlacedFurniture, 'id'>) => string;
  updateFurniture: (id: string, partial: Partial<PlacedFurniture>) => void;
  removeFurniture: (id: string) => void;
  duplicateFurniture: (id: string) => string | null;

  // Materials Actions
  setWallMaterial: (wallId: string, materialId: string, side: 'left' | 'right' | 'both') => void;
  applyMaterialToAllWalls: (materialId: string) => void;
  setFloorMaterial: (materialId: string) => void;
  setRoomFloorMaterial: (roomId: string, materialId: string) => void;
  applyFloorMaterialToAllRooms: (materialId: string) => void;
  setCeilingMaterial: (materialId: string) => void;
  // Stage 20: Independent Per-Room Sculpted 3D Ceiling Actions
  setRoomCeilingModel: (roomId: string, ceilingModelId: string) => void;
  applyCeilingModelToAllRooms: (ceilingModelId: string) => void;
  setRoomCeilingLedColor: (roomId: string, ledColor: CeilingLedColor) => void;
  applyCeilingLedColorToAllRooms: (ledColor: CeilingLedColor) => void;
  setRoomCustomCeilingTexture: (roomId: string, dataUrl: string | undefined) => void;
  // Stage 16: Custom Uploaded & Online CC0 PBR Materials
  customMaterials: MaterialItem[];
  addCustomMaterial: (mat: MaterialItem) => void;
  updateCustomMaterialTileSize: (id: string, tileSizeMeters: number) => void;
  removeCustomMaterial: (id: string) => void;

  // Active UI & Editor State
  activeTool: ToolType;
  selectedId: string | null;
  isOrthoSnapEnabled: boolean;
  showGrid: boolean;
  calibrationState: CalibrationState;

  // History Stack
  historyPast: ProjectState[];
  historyFuture: ProjectState[];

  // Actions
  setActiveTool: (tool: ToolType) => void;
  setSelectedId: (id: string | null) => void;
  setPixelsPerMeter: (ppm: number) => void;
  setCeilingHeight: (h: number) => void;
  setBackgroundImage: (bg: BackgroundImage | null) => void;
  updateBackgroundImage: (partial: Partial<BackgroundImage>) => void;

  // Walls
  addWall: (wall: Omit<Wall, 'id'>) => string;
  updateWall: (id: string, partial: Partial<Wall>) => void;
  deleteWall: (id: string) => void;

  // Openings
  addOpening: (opening: Omit<Opening, 'id'>) => string;
  updateOpening: (id: string, partial: Partial<Opening>) => void;
  deleteOpening: (id: string) => void;

  // Rooms
  addRoom: (room: Omit<Room, 'id'>) => string;
  updateRoom: (id: string, partial: Partial<Room>) => void;
  deleteRoom: (id: string) => void;

  // Generic selection delete
  deleteSelected: () => void;

  // Editor Toggles
  toggleOrthoSnap: () => void;
  toggleShowGrid: () => void;
  setOrthoSnap: (enabled: boolean) => void;
  setShowGrid: (show: boolean) => void;

  // Calibration
  setCalibrationPointA: (pt: Point2D | null) => void;
  setCalibrationPointB: (pt: Point2D | null) => void;
  cancelCalibration: () => void;
  applyCalibration: (realWorldLengthMeters: number) => void;

  // History Actions
  undo: () => void;
  redo: () => void;
  resetProject: () => void;
  loadSamplePlan: () => void;
  loadGeneratedVariant: (variant: {
    title: string;
    totalAreaSqm: number;
    roomCounts: { bedrooms: number; living: number };
    walls: Wall[];
    openings: Opening[];
    rooms: Room[];
    furniture: PlacedFurniture[];
  }) => void;

  // Cloud Project State & Actions
  currentProjectId: string | null;
  lastSavedAt: string | null;
  isSaving: boolean;
  setCurrentProjectId: (id: string | null) => void;
  setLastSavedAt: (timestamp: string | null) => void;
  setIsSaving: (saving: boolean) => void;
  loadProjectData: (project: { id: string; name: string; floorplan_data: Partial<ProjectState>; updated_at?: string }) => void;
  createNewProject: (name?: string) => void;
}

const MAX_HISTORY = 40;

const initialProjectState: ProjectState = {
  projectName: 'My 2-Bedroom Residence',
  targetAreaSqm: 84,
  numRooms: 2,
  isCalibrated: false,
  pixelsPerMeter: 60,
  ceilingHeight: 2.8,
  backgroundImage: null,
  walls: [],
  openings: [],
  rooms: [],
  furniture: [],
  floorMaterialId: DEFAULT_FLOOR_MATERIAL_ID,
  ceilingMaterialId: DEFAULT_CEILING_MATERIAL_ID,
  customMaterialPrices: {},
  customFurniturePrices: {},
  wasteFactor: 0.1,
  includeLabor: true,
  laborRatePerSqm: 25,
  includeDelivery: true,
  deliveryFee: 25,
  view2DMode: 'clean',
};

export const useFloorplanStore = create<FloorplanStore>((set, get) => {
  const pushHistory = () => {
    const {
      projectName,
      targetAreaSqm,
      numRooms,
      isCalibrated,
      pixelsPerMeter,
      ceilingHeight,
      backgroundImage,
      walls,
      openings,
      rooms,
      furniture,
      floorMaterialId,
      ceilingMaterialId,
      customMaterialPrices,
      customFurniturePrices,
      wasteFactor,
      includeLabor,
      laborRatePerSqm,
      includeDelivery,
      deliveryFee,
      view2DMode,
      historyPast,
    } = get();

    const snapshot: ProjectState = {
      projectName,
      targetAreaSqm,
      numRooms,
      isCalibrated,
      pixelsPerMeter,
      ceilingHeight,
      backgroundImage: backgroundImage ? { ...backgroundImage } : null,
      walls: walls.map((w) => ({ ...w, start: { ...w.start }, end: { ...w.end } })),
      openings: openings.map((o) => ({ ...o })),
      rooms: rooms.map((r) => ({ ...r })),
      furniture: furniture.map((f) => ({ ...f, position: [...f.position] as [number, number, number] })),
      floorMaterialId,
      ceilingMaterialId,
      customMaterialPrices: { ...customMaterialPrices },
      customFurniturePrices: { ...customFurniturePrices },
      wasteFactor,
      includeLabor,
      laborRatePerSqm,
      includeDelivery,
      deliveryFee,
      view2DMode,
    };

    set({
      historyPast: [...historyPast.slice(-MAX_HISTORY + 1), snapshot],
      historyFuture: [],
    });
  };

  return {
    ...initialProjectState,
    currentMode: 'onboarding',
    setCurrentMode: (mode) => set({ currentMode: mode }),

    view2DMode: 'clean',
    setView2DMode: (mode) => set({ view2DMode: mode }),

    customMaterials: [],
    addCustomMaterial: (mat) =>
      set((s) => {
        const exists = s.customMaterials.some((m) => m.id === mat.id);
        const next = exists
          ? s.customMaterials.map((m) => (m.id === mat.id ? mat : m))
          : [mat, ...s.customMaterials];
        syncCustomMaterialsRegistry(next);
        return { customMaterials: next };
      }),
    updateCustomMaterialTileSize: (id, tileSizeMeters) =>
      set((s) => {
        const clamped = Math.max(0.25, Math.min(3.5, Number(tileSizeMeters.toFixed(2))));
        const next = s.customMaterials.map((m) =>
          m.id === id ? { ...m, tileSizeMeters: clamped } : m
        );
        syncCustomMaterialsRegistry(next);
        return { customMaterials: next };
      }),
    removeCustomMaterial: (id) =>
      set((s) => {
        const next = s.customMaterials.filter((m) => m.id !== id);
        syncCustomMaterialsRegistry(next);
        return { customMaterials: next };
      }),

    splitAllWallsAtIntersections: () => {
      const { walls, openings, rooms } = get();
      pushHistory();
      const res = splitWallsAtIntersections(walls, openings, 0.15);
      const updatedRooms = recomputeRoomsFromWalls(res.walls, rooms);
      set({
        walls: res.walls,
        openings: res.openings,
        rooms: updatedRooms,
      });
      return { wallsSplit: res.splitCount, junctionsSnapped: res.snappedCount };
    },

    setProjectMetadata: (partial) =>
      set((s) => ({
        projectName: partial.projectName !== undefined ? partial.projectName : s.projectName,
        targetAreaSqm: partial.targetAreaSqm !== undefined ? partial.targetAreaSqm : s.targetAreaSqm,
        numRooms: partial.numRooms !== undefined ? partial.numRooms : s.numRooms,
        isCalibrated: partial.isCalibrated !== undefined ? partial.isCalibrated : s.isCalibrated,
      })),

    getReadinessChecklist: () => {
      const s = get();
      const hasBlueprint = Boolean(s.backgroundImage?.url);
      const isCalibrated = s.isCalibrated || s.pixelsPerMeter !== 60;
      const hasWalls = s.walls.length >= 3;
      const hasOpenings = s.openings.length >= 1;
      const hasRooms = s.rooms.length >= 1;

      const checks = [hasBlueprint, isCalibrated, hasWalls, hasOpenings, hasRooms];
      const completedCount = checks.filter(Boolean).length;
      const totalCount = 5;
      const progressPercent = Math.round((completedCount / totalCount) * 100);
      const isReadyFor3D = hasWalls; // Minimum 3 structural walls needed to generate 3D

      return {
        hasBlueprint,
        isCalibrated,
        hasWalls,
        hasOpenings,
        hasRooms,
        completedCount,
        totalCount,
        progressPercent,
        isReadyFor3D,
      };
    },

    // Estimator Actions
    setCustomMaterialPrice: (materialId, price) =>
      set((s) => ({ customMaterialPrices: { ...s.customMaterialPrices, [materialId]: price } })),
    setCustomFurniturePrice: (catalogId, price) =>
      set((s) => ({ customFurniturePrices: { ...s.customFurniturePrices, [catalogId]: price } })),
    setWasteFactor: (factor) => set({ wasteFactor: factor }),
    setIncludeLabor: (include) => set({ includeLabor: include }),
    setLaborRatePerSqm: (rate) => set({ laborRatePerSqm: rate }),
    setIncludeDelivery: (include) => set({ includeDelivery: include }),
    setDeliveryFee: (fee) => set({ deliveryFee: fee }),
    applyUzbekistanMarketPreset: (preset) => {
      pushHistory();
      const data = getUzbekistanMarketPreset(preset);
      set((s) => ({
        customMaterialPrices: {
          ...s.customMaterialPrices,
          ...data.materialPrices,
        },
        laborRatePerSqm: data.laborRatePerSqm,
        deliveryFee: data.deliveryFee,
      }));
    },
    resetPriceOverrides: () => set({ customMaterialPrices: {}, customFurniturePrices: {} }),

    // Stage 14: Revit BIM Structural Settings & SHNQ 2.08.01-24 Auto-Fix
    bimWallSystem: 'brick_380',
    bimRoofType: 'metal_tile',
    bimConstructionScope: 'full_build',
    setBimWallSystem: (bimWallSystem) => set({ bimWallSystem }),
    setBimRoofType: (bimRoofType) => set({ bimRoofType }),
    setBimConstructionScope: (bimConstructionScope) => set({ bimConstructionScope }),
    applyShnqAutoFix: () => {
      const state = get();
      pushHistory();

      let ceilingFixed = false;
      let wallsUpgraded = 0;
      let windowsWidened = 0;

      // 1. Ensure clear ceiling height >= 2.80m per SHNQ 2.08.01-24
      const nextCeilingHeight = state.ceilingHeight < 2.7 ? 2.8 : state.ceilingHeight;
      if (nextCeilingHeight !== state.ceilingHeight) {
        ceilingFixed = true;
      }

      // 2. Upgrade exterior load-bearing walls to recommended seismic thickness (0.38m brick / 0.30m gazoblok)
      const targetExtThickness = state.bimWallSystem === 'brick_380' ? 0.38 : 0.3;
      const extIds = classifyExteriorWalls(state.walls, state.openings);
      const nextWalls = state.walls.map((w) => {
        if (extIds.has(w.id) && w.thickness < targetExtThickness - 0.005) {
          wallsUpgraded += 1;
          return { ...w, thickness: targetExtThickness };
        }
        return w;
      });

      // 3. Widen undersized windows to meet SHNQ 2.01.05-24 natural daylighting ratio (>= 1:8)
      const nextOpenings = state.openings.map((op) => {
        if (op.type !== 'window') return op;
        const hostWall = nextWalls.find((w) => w.id === op.wallId);
        if (!hostWall) return op;
        const wallLen = distance(hostWall.start, hostWall.end);
        const maxSafeWidth = Math.max(0.9, Number((wallLen - 0.5).toFixed(2)));
        const targetWidth = Math.min(maxSafeWidth, Math.max(op.width, 1.8));
        const targetHeight = Math.max(op.height, 1.55);
        if (targetWidth > op.width + 0.05 || targetHeight > op.height + 0.05) {
          windowsWidened += 1;
          return {
            ...op,
            width: Number(targetWidth.toFixed(2)),
            height: Number(targetHeight.toFixed(2)),
            sillHeight: Math.min(op.sillHeight, 0.85),
          };
        }
        return op;
      });

      set({
        ceilingHeight: nextCeilingHeight,
        walls: nextWalls,
        openings: nextOpenings,
      });

      return { ceilingFixed, wallsUpgraded, windowsWidened };
    },

    view3dSettings: {
      showCeiling: false,
      showRoomLabels: false,
      cameraMode: 'orbit',
      lightingPreset: 'day',
      timeOfDay: 13.0,
      cutawayMode: false,
      focusedRoomId: null,
      fovMode: 'wide',
      cameraFov: 65,
      autoHideBlockingWalls: true,
      highQualityPostProcessing: true,
      darkStudioMode: false,
      backdropMode: 'light_studio',
    },
    openDoors: {},
    openWindows: {},
    activeStyleId: 'warm_minimalism',
    activePaletteId: 'warm_minimal',
    selected3DTarget: null,
    isTransformDragging: false,
    setIsTransformDragging: (isDragging) =>
      set({ isTransformDragging: isDragging, isDraggingFurniture3D: isDragging }),
    isDraggingFurniture3D: false,
    setIsDraggingFurniture3D: (isDragging) =>
      set({ isDraggingFurniture3D: isDragging, isTransformDragging: isDragging }),
    interactionMode3D: 'view',
    setInteractionMode3D: (mode) => set({ interactionMode3D: mode }),
    is3DEntryModalOpen: false,
    setIs3DEntryModalOpen: (open) => set({ is3DEntryModalOpen: open }),

    setView3dSettings: (partial) =>
      set((s) => ({ view3dSettings: { ...s.view3dSettings, ...partial } })),
    toggleCeiling3D: () =>
      set((s) => ({
        view3dSettings: { ...s.view3dSettings, showCeiling: !s.view3dSettings.showCeiling },
      })),
    toggleRoomLabels3D: () =>
      set((s) => ({
        view3dSettings: {
          ...s.view3dSettings,
          showRoomLabels: !s.view3dSettings.showRoomLabels,
        },
      })),
    setCameraMode3D: (mode) =>
      set((s) => ({
        view3dSettings: { ...s.view3dSettings, cameraMode: mode },
        interactionMode3D: mode === 'walkthrough' ? 'view' : s.interactionMode3D,
      })),
    setLightingPreset: (preset) =>
      set((s) => {
        let timeOfDay = 13.0;
        if (preset === 'sunset') timeOfDay = 18.75;
        if (preset === 'night') timeOfDay = 22.0;
        return {
          view3dSettings: {
            ...s.view3dSettings,
            lightingPreset: preset,
            timeOfDay,
          },
        };
      }),
    setTimeOfDay: (time) =>
      set((s) => {
        let preset: LightingPreset = 'day';
        if (time < 7.5 || (time >= 17.0 && time < 19.8)) {
          preset = 'sunset';
        } else if (time >= 19.8) {
          preset = 'night';
        }
        return {
          view3dSettings: {
            ...s.view3dSettings,
            timeOfDay: time,
            lightingPreset: preset,
          },
        };
      }),
    applyInteriorPreset: (presetKey) => {
      const state = get();
      pushHistory();

      let wallMatId = 'paint_warm_greige';
      let floorMatId = 'floor_natural_oak';
      let ceilMatId = 'ceil_warm_cream';
      let timeOfDay = 18.25; // 18:15 (Golden hour)
      let lightingPreset: LightingPreset = 'sunset';

      switch (presetKey) {
        case 'warm_minimalism':
          wallMatId = 'paint_warm_greige';
          floorMatId = 'floor_natural_oak';
          ceilMatId = 'ceil_warm_cream';
          timeOfDay = 18.25;
          lightingPreset = 'sunset';
          break;
        case 'dubai_luxury':
          wallMatId = 'wp_venetian_plaster';
          floorMatId = 'floor_warm_travertine';
          ceilMatId = 'ceil_matte_white';
          timeOfDay = 19.25;
          lightingPreset = 'sunset';
          break;
        case 'scandi_bright':
          wallMatId = 'paint_pure_white';
          floorMatId = 'floor_natural_oak';
          ceilMatId = 'ceil_matte_white';
          timeOfDay = 12.5;
          lightingPreset = 'day';
          break;
        case 'modern_loft':
          wallMatId = 'wp_exposed_brick';
          floorMatId = 'floor_walnut_herringbone';
          ceilMatId = 'ceil_matte_white';
          timeOfDay = 21.5;
          lightingPreset = 'night';
          break;
      }

      const updatedWalls = state.walls.map((w) => ({
        ...w,
        materialLeftId: wallMatId,
        materialRightId: wallMatId,
      }));
      const isChosenWaterproof = Boolean(getMaterialById(floorMatId).waterproof);
      const updatedRooms = state.rooms.map((r) => ({
        ...r,
        floorMaterialId:
          isWetRoomName(r.name) && !isChosenWaterproof
            ? r.floorMaterialId && getMaterialById(r.floorMaterialId).waterproof
              ? r.floorMaterialId
              : 'tile_travertine_matte_60x60'
            : floorMatId,
      }));

      set((s) => ({
        walls: updatedWalls,
        rooms: updatedRooms,
        floorMaterialId: floorMatId,
        ceilingMaterialId: ceilMatId,
        activeStyleId: presetKey === 'scandi_bright' ? 'scandinavian' : presetKey,
        view3dSettings: {
          ...s.view3dSettings,
          timeOfDay,
          lightingPreset,
        },
      }));
    },
    applyDesignTheme: ({ styleId, paletteId }) => {
      const state = get();
      pushHistory();

      let nextPaletteId = paletteId || state.activePaletteId;
      if (paletteId === 'surprise_me') {
        const concretePalettes = COLOR_PALETTES.filter((p) => !p.isSurprise);
        const pick =
          concretePalettes[Math.floor(Math.random() * concretePalettes.length)] ||
          concretePalettes[0];
        nextPaletteId = pick.id;
      }

      const nextStyleId = styleId || state.activeStyleId;
      const styleObj = getDesignStyleById(nextStyleId);
      const paletteObj = getColorPaletteById(nextPaletteId);

      // If user explicitly clicked a Palette, let palette drive walls/floor/upholstery;
      // if user explicitly clicked a Style, let style drive walls/floor/lighting + upholstery.
      const usePaletteFinish = Boolean(paletteId) && !styleId;
      const wallMatId = usePaletteFinish ? paletteObj.wallMaterialId : styleObj.wallMaterialId;
      const floorMatId = usePaletteFinish ? paletteObj.floorMaterialId : styleObj.floorMaterialId;
      const ceilMatId = usePaletteFinish ? paletteObj.ceilingMaterialId : styleObj.ceilingMaterialId;
      const upholsteryTint = usePaletteFinish ? paletteObj.upholsteryColor : styleObj.upholsteryTint;
      const accentTint = paletteObj.accentColor;

      const updatedWalls = state.walls.map((w) => ({
        ...w,
        materialLeftId: wallMatId,
        materialRightId: wallMatId,
      }));

      // Coordinate upholstery & soft-furnishing colors cleanly
      const updatedFurniture = state.furniture.map((f) => {
        if (
          f.catalogId === 'furn_sofa_3seater' ||
          f.catalogId === 'furn_bed_queen' ||
          f.catalogId === 'furn_curtains_pleated' ||
          f.catalogId === 'furn_curtain'
        ) {
          return { ...f, color: upholsteryTint };
        }
        if (f.catalogId === 'furn_armchair' || f.catalogId === 'furn_wall_art') {
          return { ...f, color: accentTint };
        }
        return f;
      });

      const isThemeFloorWaterproof = Boolean(getMaterialById(floorMatId).waterproof);
      const updatedRooms = state.rooms.map((r) => ({
        ...r,
        floorMaterialId:
          isWetRoomName(r.name) && !isThemeFloorWaterproof
            ? r.floorMaterialId && getMaterialById(r.floorMaterialId).waterproof
              ? r.floorMaterialId
              : 'tile_travertine_matte_60x60'
            : floorMatId,
      }));

      set((s) => ({
        walls: updatedWalls,
        rooms: updatedRooms,
        furniture: updatedFurniture,
        floorMaterialId: floorMatId,
        ceilingMaterialId: ceilMatId,
        activeStyleId: styleObj.id,
        activePaletteId: paletteObj.id,
        view3dSettings: {
          ...s.view3dSettings,
          timeOfDay: styleId ? styleObj.timeOfDay : s.view3dSettings.timeOfDay,
          lightingPreset: styleId ? styleObj.lightingPreset : s.view3dSettings.lightingPreset,
        },
      }));

      return { appliedStyleId: styleObj.id, appliedPaletteId: paletteObj.id };
    },
    toggleCutawayMode: () =>
      set((s) => ({
        view3dSettings: { ...s.view3dSettings, cutawayMode: !s.view3dSettings.cutawayMode },
      })),
    setFocusedRoomId: (id) =>
      set((s) => ({
        view3dSettings: { ...s.view3dSettings, focusedRoomId: id },
      })),
    toggleFovMode: () =>
      set((s) => {
        const nextMode = s.view3dSettings.fovMode === 'wide' ? 'standard' : 'wide';
        return {
          view3dSettings: {
            ...s.view3dSettings,
            fovMode: nextMode,
            cameraFov: nextMode === 'wide' ? 72 : 55,
          },
        };
      }),
    setCameraFov: (fov) =>
      set((s) => {
        const clamped = Math.max(45, Math.min(85, Math.round(fov)));
        return {
          view3dSettings: {
            ...s.view3dSettings,
            cameraFov: clamped,
            fovMode: clamped >= 65 ? 'wide' : 'standard',
          },
        };
      }),
    toggleAutoHideBlockingWalls: () =>
      set((s) => ({
        view3dSettings: {
          ...s.view3dSettings,
          autoHideBlockingWalls: !s.view3dSettings.autoHideBlockingWalls,
        },
      })),
    toggleHighQualityPostProcessing: () =>
      set((s) => ({
        view3dSettings: {
          ...s.view3dSettings,
          highQualityPostProcessing: !s.view3dSettings.highQualityPostProcessing,
        },
      })),
    toggleDarkStudioMode: () =>
      set((s) => {
        const nextDark = !s.view3dSettings.darkStudioMode;
        return {
          view3dSettings: {
            ...s.view3dSettings,
            darkStudioMode: nextDark,
            backdropMode: nextDark ? 'dark_studio' : 'sky',
          },
        };
      }),
    setBackdropMode: (mode) =>
      set((s) => ({
        view3dSettings: {
          ...s.view3dSettings,
          backdropMode: mode,
          darkStudioMode: mode === 'dark_studio',
        },
      })),
    toggleDoorOpen: (openingId) =>
      set((s) => ({
        openDoors: {
          ...s.openDoors,
          [openingId]: !s.openDoors[openingId],
        },
      })),
    setDoorOpen: (openingId, isOpen) =>
      set((s) => {
        if (Boolean(s.openDoors[openingId]) === isOpen) return s;
        return {
          openDoors: {
            ...s.openDoors,
            [openingId]: isOpen,
          },
        };
      }),
    toggleWindowOpen: (openingId) =>
      set((s) => ({
        openWindows: {
          ...s.openWindows,
          [openingId]: !s.openWindows[openingId],
        },
      })),
    setSelected3DTarget: (target) => set({ selected3DTarget: target }),

    applyMaterialToRoom: (roomId, materialId) => {
      const state = get();
      const room = state.rooms.find((r) => r.id === roomId);
      if (!room) return 0;

      pushHistory();
      // Prefer exact live planar-graph polygon containment so merged/resized rooms paint strictly inward faces
      const polygonFaces = getRoomInteriorWallFaces(room, state.walls);
      const boundingWalls =
        polygonFaces.length > 0 ? polygonFaces : getRoomBoundingWalls(room, state.walls);
      const wallFaceMap = new Map(boundingWalls.map((bw) => [bw.wallId, bw.inwardSide]));

      let facesUpdated = 0;
      const updatedWalls = state.walls.map((wall) => {
        const inwardSide = wallFaceMap.get(wall.id);
        if (!inwardSide) return wall;

        facesUpdated++;
        if (inwardSide === 'left') {
          return { ...wall, materialLeftId: materialId };
        } else {
          return { ...wall, materialRightId: materialId };
        }
      });

      set({ walls: updatedWalls });
      return facesUpdated;
    },

    // Furniture Actions
    addFurniture: (item) => {
      pushHistory();
      const id = `furn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newFurniture: PlacedFurniture = { ...item, id };
      set((state) => ({
        furniture: [...state.furniture, newFurniture],
        selected3DTarget: { type: 'furniture', id },
      }));
      return id;
    },

    updateFurniture: (id, partial) => {
      set((state) => ({
        furniture: state.furniture.map((f) => (f.id === id ? { ...f, ...partial } : f)),
      }));
    },

    removeFurniture: (id) => {
      pushHistory();
      set((state) => ({
        furniture: state.furniture.filter((f) => f.id !== id),
        selected3DTarget:
          state.selected3DTarget?.type === 'furniture' && state.selected3DTarget.id === id
            ? null
            : state.selected3DTarget,
      }));
    },

    duplicateFurniture: (id) => {
      const item = get().furniture.find((f) => f.id === id);
      if (!item) return null;
      pushHistory();
      const newId = `furn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const duplicated: PlacedFurniture = {
        ...item,
        id: newId,
        position: [
          Number((item.position[0] + 0.6).toFixed(3)),
          item.position[1],
          Number((item.position[2] + 0.6).toFixed(3)),
        ],
      };
      set((state) => ({
        furniture: [...state.furniture, duplicated],
        selected3DTarget: { type: 'furniture', id: newId },
      }));
      return newId;
    },

    // Materials Actions
    setWallMaterial: (wallId, materialId, side) => {
      pushHistory();
      set((state) => ({
        walls: state.walls.map((w) => {
          if (w.id !== wallId) return w;
          if (side === 'left') {
            return { ...w, materialLeftId: materialId };
          } else if (side === 'right') {
            return { ...w, materialRightId: materialId };
          } else {
            return { ...w, materialLeftId: materialId, materialRightId: materialId };
          }
        }),
      }));
    },

    applyMaterialToAllWalls: (materialId) => {
      pushHistory();
      set((state) => ({
        walls: state.walls.map((w) => ({
          ...w,
          materialLeftId: materialId,
          materialRightId: materialId,
        })),
      }));
    },

    setFloorMaterial: (materialId) => {
      pushHistory();
      set((state) => ({
        floorMaterialId: materialId,
        rooms: state.rooms.map((r) => ({ ...r, floorMaterialId: materialId })),
      }));
    },

    // Stage 18: Interactive 3D Door Catalog Actions
    setDoorModel: (openingId, doorModelId) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.map((o) =>
          o.id === openingId && o.type === 'door' ? { ...o, doorModelId } : o
        ),
      }));
    },

    applyDoorModelToAllInteriorDoors: (doorModelId) => {
      pushHistory();
      const { walls, openings } = get();
      const exteriorWallIds = classifyExteriorWalls(walls);

      let updatedCount = 0;
      const nextOpenings = openings.map((o) => {
        if (o.type !== 'door') return o;
        if (exteriorWallIds.has(o.wallId)) return o;
        updatedCount++;
        return { ...o, doorModelId };
      });

      // Fallback if all walls classified as exterior (e.g. single-room sketch)
      if (updatedCount === 0) {
        const allUpdated = openings.map((o) => {
          if (o.type !== 'door') return o;
          updatedCount++;
          return { ...o, doorModelId };
        });
        set({ openings: allUpdated });
        return updatedCount;
      }

      set({ openings: nextOpenings });
      return updatedCount;
    },

    setDoorHandleFinish: (openingId, finish) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.map((o) =>
          o.id === openingId && o.type === 'door' ? { ...o, handleFinish: finish } : o
        ),
      }));
    },

    applyDoorHandleFinishToAll: (finish) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.map((o) =>
          o.type === 'door' ? { ...o, handleFinish: finish } : o
        ),
      }));
    },

    // Stage 19: Interactive 3D IMZO Window Catalog Actions
    setWindowModel: (openingId, windowModelId) => {
      pushHistory();
      const model = getWindowById(windowModelId);
      set((state) => ({
        openings: state.openings.map((o) =>
          o.id === openingId && o.type === 'window'
            ? {
                ...o,
                windowModelId,
                frameColor: model.defaultFrameColor,
                openStyle: model.openStyle,
              }
            : o
        ),
      }));
    },

    applyWindowModelToAll: (windowModelId) => {
      pushHistory();
      const model = getWindowById(windowModelId);
      let count = 0;
      set((state) => ({
        openings: state.openings.map((o) => {
          if (o.type !== 'window') return o;
          count++;
          return {
            ...o,
            windowModelId,
            frameColor: model.defaultFrameColor,
            openStyle: model.openStyle,
          };
        }),
      }));
      return count;
    },

    setWindowFrameColor: (openingId, frameColor) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.map((o) =>
          o.id === openingId && o.type === 'window' ? { ...o, frameColor } : o
        ),
      }));
    },

    applyWindowFrameColorToAll: (frameColor) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.map((o) =>
          o.type === 'window' ? { ...o, frameColor } : o
        ),
      }));
    },

    setRoomFloorMaterial: (roomId, materialId) => {
      pushHistory();
      set((state) => ({
        rooms: state.rooms.map((r) =>
          r.id === roomId ? { ...r, floorMaterialId: materialId } : r
        ),
      }));
    },

    applyFloorMaterialToAllRooms: (materialId) => {
      pushHistory();
      set((state) => ({
        floorMaterialId: materialId,
        rooms: state.rooms.map((r) => ({ ...r, floorMaterialId: materialId })),
      }));
    },

    setCeilingMaterial: (materialId) => {
      pushHistory();
      set({ ceilingMaterialId: materialId });
    },

    // Stage 20: Independent Per-Room Sculpted 3D Ceiling Actions
    setRoomCeilingModel: (roomId, ceilingModelId) => {
      pushHistory();
      const model = getCeilingModelById(ceilingModelId);
      set((state) => ({
        rooms: state.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                ceilingModelId,
                ceilingLedColor: model.defaultLedColor ?? r.ceilingLedColor ?? 'warm',
                customCeilingTextureUrl: undefined,
              }
            : r
        ),
      }));
    },

    applyCeilingModelToAllRooms: (ceilingModelId) => {
      pushHistory();
      const model = getCeilingModelById(ceilingModelId);
      set((state) => ({
        rooms: state.rooms.map((r) => ({
          ...r,
          ceilingModelId,
          ceilingLedColor: model.defaultLedColor ?? r.ceilingLedColor ?? 'warm',
          customCeilingTextureUrl: undefined,
        })),
      }));
    },

    setRoomCeilingLedColor: (roomId, ledColor) => {
      pushHistory();
      set((state) => ({
        rooms: state.rooms.map((r) =>
          r.id === roomId ? { ...r, ceilingLedColor: ledColor } : r
        ),
      }));
    },

    applyCeilingLedColorToAllRooms: (ledColor) => {
      pushHistory();
      set((state) => ({
        rooms: state.rooms.map((r) => ({ ...r, ceilingLedColor: ledColor })),
      }));
    },

    setRoomCustomCeilingTexture: (roomId, dataUrl) => {
      pushHistory();
      set((state) => ({
        rooms: state.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                ceilingModelId: 'ceil_photo_sky_palms',
                customCeilingTextureUrl: dataUrl,
              }
            : r
        ),
      }));
    },

    activeTool: 'select',
    selectedId: null,
    isOrthoSnapEnabled: true,
    showGrid: true,
    calibrationState: {
      pointA: null,
      pointB: null,
      isCalibrating: false,
    },
    historyPast: [],
    historyFuture: [],

    setActiveTool: (tool) => {
      if (tool !== 'calibrate') {
        set({
          activeTool: tool,
          calibrationState: { pointA: null, pointB: null, isCalibrating: false },
        });
      } else {
        set({
          activeTool: tool,
          selectedId: null,
          calibrationState: { pointA: null, pointB: null, isCalibrating: true },
        });
      }
    },

    setSelectedId: (id) => set({ selectedId: id }),

    setPixelsPerMeter: (ppm) => {
      pushHistory();
      set({ pixelsPerMeter: Math.max(10, Math.min(500, ppm)) });
    },

    setCeilingHeight: (h) => {
      pushHistory();
      set({ ceilingHeight: Math.max(1.8, Math.min(8.0, h)) });
    },

    setBackgroundImage: (bg) => {
      pushHistory();
      set({ backgroundImage: bg });
    },

    updateBackgroundImage: (partial) => {
      const current = get().backgroundImage;
      if (!current) return;
      pushHistory();
      set({
        backgroundImage: {
          ...current,
          ...partial,
        },
      });
    },

    // Walls
    addWall: (wallData) => {
      pushHistory();
      const id = `wall_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newWall: Wall = {
        ...wallData,
        id,
        materialLeftId: wallData.materialLeftId || DEFAULT_WALL_MATERIAL_ID,
        materialRightId: wallData.materialRightId || DEFAULT_WALL_MATERIAL_ID,
      };
      set((state) => {
        const nextWalls = [...state.walls, newWall];
        const nextRooms = recomputeRoomsFromWalls(nextWalls, state.rooms);
        return {
          walls: nextWalls,
          rooms: nextRooms,
          selectedId: id,
        };
      });
      return id;
    },

    updateWall: (id, partial) => {
      pushHistory();
      set((state) => {
        const nextWalls = state.walls.map((w) => (w.id === id ? { ...w, ...partial } : w));
        const geometryChanged = partial.start !== undefined || partial.end !== undefined;
        const nextRooms = geometryChanged
          ? recomputeRoomsFromWalls(nextWalls, state.rooms)
          : state.rooms;
        return {
          walls: nextWalls,
          rooms: nextRooms,
        };
      });
    },

    deleteWall: (id) => {
      pushHistory();
      set((state) => {
        const nextWalls = state.walls.filter((w) => w.id !== id);
        const nextRooms = recomputeRoomsFromWalls(nextWalls, state.rooms);
        const focusedStillExists = state.view3dSettings.focusedRoomId
          ? nextRooms.some((r) => r.id === state.view3dSettings.focusedRoomId)
          : true;
        return {
          walls: nextWalls,
          openings: state.openings.filter((o) => o.wallId !== id),
          rooms: nextRooms,
          selectedId: state.selectedId === id ? null : state.selectedId,
          selected3DTarget:
            state.selected3DTarget?.id === id ? null : state.selected3DTarget,
          view3dSettings: focusedStillExists
            ? state.view3dSettings
            : { ...state.view3dSettings, focusedRoomId: null },
        };
      });
    },

    // Openings
    addOpening: (openingData) => {
      pushHistory();
      const id = `opening_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newOpening: Opening = { ...openingData, id };
      set((state) => ({
        openings: [...state.openings, newOpening],
        selectedId: id,
      }));
      return id;
    },

    updateOpening: (id, partial) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.map((o) => (o.id === id ? { ...o, ...partial } : o)),
      }));
    },

    deleteOpening: (id) => {
      pushHistory();
      set((state) => ({
        openings: state.openings.filter((o) => o.id !== id),
        selectedId: state.selectedId === id ? null : state.selectedId,
      }));
    },

    // Rooms
    addRoom: (roomData) => {
      pushHistory();
      const id = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newRoom: Room = {
        ...roomData,
        id,
        floorMaterialId:
          roomData.floorMaterialId ||
          getDefaultFloorMaterialForRoom(roomData.name, get().floorMaterialId),
      };
      set((state) => ({
        rooms: hydrateRoomsFloorTopology(
          state.walls,
          [...state.rooms, newRoom],
          state.floorMaterialId
        ),
        selectedId: id,
      }));
      return id;
    },

    updateRoom: (id, partial) => {
      pushHistory();
      set((state) => ({
        rooms: state.rooms.map((r) => (r.id === id ? { ...r, ...partial } : r)),
      }));
    },

    deleteRoom: (id) => {
      pushHistory();
      set((state) => ({
        rooms: state.rooms.filter((r) => r.id !== id),
        selectedId: state.selectedId === id ? null : state.selectedId,
      }));
    },

    deleteSelected: () => {
      const { selectedId, walls, openings, rooms, selected3DTarget } = get();
      if (selected3DTarget?.type === 'furniture' && selected3DTarget.id) {
        get().removeFurniture(selected3DTarget.id);
        return;
      }
      if (!selectedId) return;

      if (walls.some((w) => w.id === selectedId)) {
        get().deleteWall(selectedId);
      } else if (openings.some((o) => o.id === selectedId)) {
        get().deleteOpening(selectedId);
      } else if (rooms.some((r) => r.id === selectedId)) {
        get().deleteRoom(selectedId);
      }
    },

    // Toggles
    toggleOrthoSnap: () => set((s) => ({ isOrthoSnapEnabled: !s.isOrthoSnapEnabled })),
    toggleShowGrid: () => set((s) => ({ showGrid: !s.showGrid })),
    setOrthoSnap: (enabled) => set({ isOrthoSnapEnabled: enabled }),
    setShowGrid: (show) => set({ showGrid: show }),

    // Calibration
    setCalibrationPointA: (pt) => {
      set((s) => ({
        calibrationState: { ...s.calibrationState, pointA: pt, isCalibrating: true },
      }));
    },

    setCalibrationPointB: (pt) => {
      const { calibrationState } = get();
      if (!calibrationState.pointA || !pt) {
        set((s) => ({
          calibrationState: { ...s.calibrationState, pointB: pt },
        }));
        return;
      }
      const dist = distance(calibrationState.pointA, pt);
      set((s) => ({
        calibrationState: {
          ...s.calibrationState,
          pointB: pt,
          measuredDistanceMeters: dist,
        },
      }));
    },

    cancelCalibration: () => {
      set({
        calibrationState: { pointA: null, pointB: null, isCalibrating: false },
        activeTool: 'select',
      });
    },

    applyCalibration: (realWorldLengthMeters) => {
      const { calibrationState, pixelsPerMeter } = get();
      if (!calibrationState.pointA || !calibrationState.pointB || realWorldLengthMeters <= 0) {
        return;
      }

      const currentMeters = distance(calibrationState.pointA, calibrationState.pointB);
      const pixelLength = currentMeters * pixelsPerMeter;
      const newPixelsPerMeter = Math.max(10, Math.min(500, pixelLength / realWorldLengthMeters));

      pushHistory();
      set({
        pixelsPerMeter: Math.round(newPixelsPerMeter * 10) / 10,
        isCalibrated: true,
        calibrationState: { pointA: null, pointB: null, isCalibrating: false },
        activeTool: 'select',
      });
    },

    // Undo / Redo
    undo: () => {
      const { historyPast, historyFuture } = get();
      if (historyPast.length === 0) return;

      const previous = historyPast[historyPast.length - 1];
      const newPast = historyPast.slice(0, -1);

      const currentSnapshot: ProjectState = {
        projectName: get().projectName,
        targetAreaSqm: get().targetAreaSqm,
        numRooms: get().numRooms,
        isCalibrated: get().isCalibrated,
        pixelsPerMeter: get().pixelsPerMeter,
        ceilingHeight: get().ceilingHeight,
        backgroundImage: get().backgroundImage,
        walls: get().walls,
        openings: get().openings,
        rooms: get().rooms,
        furniture: get().furniture,
        floorMaterialId: get().floorMaterialId,
        ceilingMaterialId: get().ceilingMaterialId,
        customMaterialPrices: { ...get().customMaterialPrices },
        customFurniturePrices: { ...get().customFurniturePrices },
        wasteFactor: get().wasteFactor,
        includeLabor: get().includeLabor,
        laborRatePerSqm: get().laborRatePerSqm,
        includeDelivery: get().includeDelivery,
        deliveryFee: get().deliveryFee,
      };

      set({
        ...previous,
        historyPast: newPast,
        historyFuture: [currentSnapshot, ...historyFuture],
        selectedId: null,
        selected3DTarget: null,
      });
    },

    redo: () => {
      const { historyPast, historyFuture } = get();
      if (historyFuture.length === 0) return;

      const next = historyFuture[0];
      const newFuture = historyFuture.slice(1);

      const currentSnapshot: ProjectState = {
        projectName: get().projectName,
        targetAreaSqm: get().targetAreaSqm,
        numRooms: get().numRooms,
        isCalibrated: get().isCalibrated,
        pixelsPerMeter: get().pixelsPerMeter,
        ceilingHeight: get().ceilingHeight,
        backgroundImage: get().backgroundImage,
        walls: get().walls,
        openings: get().openings,
        rooms: get().rooms,
        furniture: get().furniture,
        floorMaterialId: get().floorMaterialId,
        ceilingMaterialId: get().ceilingMaterialId,
        customMaterialPrices: { ...get().customMaterialPrices },
        customFurniturePrices: { ...get().customFurniturePrices },
        wasteFactor: get().wasteFactor,
        includeLabor: get().includeLabor,
        laborRatePerSqm: get().laborRatePerSqm,
        includeDelivery: get().includeDelivery,
        deliveryFee: get().deliveryFee,
      };

      set({
        ...next,
        historyPast: [...historyPast, currentSnapshot],
        historyFuture: newFuture,
        selectedId: null,
        selected3DTarget: null,
      });
    },

    resetProject: () => {
      pushHistory();
      set({
        ...initialProjectState,
        selectedId: null,
        selected3DTarget: null,
        activeTool: 'select',
        calibrationState: { pointA: null, pointB: null, isCalibrating: false },
      });
    },

    loadSamplePlan: () => {
      pushHistory();
      const sampleWalls: Wall[] = [
        {
          id: 'w1',
          start: { x: 0, y: 0 },
          end: { x: 8, y: 0 },
          thickness: 0.2,
          materialLeftId: 'wp_linen_beige',
          materialRightId: 'paint_pure_white',
        },
        {
          id: 'w2',
          start: { x: 8, y: 0 },
          end: { x: 8, y: 6 },
          thickness: 0.2,
          materialLeftId: 'wp_vertical_stripes',
          materialRightId: 'paint_pure_white',
        },
        {
          id: 'w3',
          start: { x: 8, y: 6 },
          end: { x: 0, y: 6 },
          thickness: 0.2,
          materialLeftId: 'paint_soft_sage',
          materialRightId: 'paint_pure_white',
        },
        {
          id: 'w4',
          start: { x: 0, y: 6 },
          end: { x: 0, y: 0 },
          thickness: 0.2,
          materialLeftId: 'wp_exposed_brick',
          materialRightId: 'paint_pure_white',
        },
        {
          id: 'w5',
          start: { x: 4.5, y: 0 },
          end: { x: 4.5, y: 6 },
          thickness: 0.15,
          materialLeftId: 'wp_acoustic_slats',
          materialRightId: 'paint_warm_greige',
        },
        {
          id: 'w6',
          start: { x: 4.5, y: 3 },
          end: { x: 8, y: 3 },
          thickness: 0.15,
          materialLeftId: 'wp_venetian_plaster',
          materialRightId: 'paint_terracotta',
        },
        {
          id: 'w7',
          start: { x: 0, y: 4 },
          end: { x: 2.2, y: 4 },
          thickness: 0.15,
          materialLeftId: 'paint_midnight_navy',
          materialRightId: 'paint_warm_greige',
        },
        {
          id: 'w8',
          start: { x: 2.2, y: 4 },
          end: { x: 2.2, y: 6 },
          thickness: 0.15,
          materialLeftId: 'paint_midnight_navy',
          materialRightId: 'paint_pure_white',
        },
      ];

      const sampleOpenings: Opening[] = [
        { id: 'op1', wallId: 'w4', type: 'door', positionRatio: 0.25, width: 0.9, height: 2.1, sillHeight: 0, flip: false },
        { id: 'op2', wallId: 'w1', type: 'window', positionRatio: 0.35, width: 1.6, height: 1.4, sillHeight: 0.9 },
        { id: 'op3', wallId: 'w5', type: 'door', positionRatio: 0.25, width: 0.85, height: 2.1, sillHeight: 0, flip: true },
        { id: 'op4', wallId: 'w2', type: 'window', positionRatio: 0.25, width: 1.4, height: 1.4, sillHeight: 0.9 },
        { id: 'op5', wallId: 'w5', type: 'door', positionRatio: 0.75, width: 0.85, height: 2.1, sillHeight: 0, flip: false },
        { id: 'op6', wallId: 'w2', type: 'window', positionRatio: 0.75, width: 1.4, height: 1.4, sillHeight: 0.9 },
        { id: 'op7', wallId: 'w7', type: 'door', positionRatio: 0.55, width: 0.75, height: 2.1, sillHeight: 0, flip: true },
      ];

      const sampleRooms: Room[] = [
        { id: 'r1', name: 'Living & Dining', x: 2.2, y: 2.0 },
        { id: 'r2', name: 'Master Bedroom', x: 6.2, y: 1.5 },
        { id: 'r3', name: 'Guest Bedroom', x: 6.2, y: 4.5 },
        { id: 'r4', name: 'Bathroom', x: 1.1, y: 5.0 },
      ];

      const sampleFurniture: PlacedFurniture[] = [
        // Living room sofa, coffee table, TV console, lamp
        {
          id: 'furn_demo_sofa',
          catalogId: 'furn_sofa_3seater',
          name: 'Modern 3-Seater Sofa',
          position: [2.2, 0, 1.4],
          rotationY: 0,
          scale: 1,
          color: '#475569',
          price: 850,
        },
        {
          id: 'furn_demo_table',
          catalogId: 'furn_coffee_table',
          name: 'Minimalist Coffee Table',
          position: [2.2, 0, 2.3],
          rotationY: 0,
          scale: 1,
          color: '#78350f',
          price: 240,
        },
        {
          id: 'furn_demo_tv',
          catalogId: 'furn_tv_console',
          name: 'Media Console & 65" TV',
          position: [2.2, 0, 3.7],
          rotationY: Math.PI,
          scale: 1,
          color: '#1e293b',
          price: 1100,
        },
        {
          id: 'furn_demo_plant',
          catalogId: 'furn_potted_plant',
          name: 'Monstera in Ceramic Pot',
          position: [0.6, 0, 0.6],
          rotationY: 0,
          scale: 1,
          color: '#15803d',
          price: 85,
        },
        // Living room window curtains
        {
          id: 'furn_demo_curtains',
          catalogId: 'furn_curtains_pleated',
          name: 'Floor-to-Ceiling Curtains',
          position: [2.8, 0, 0.15],
          rotationY: 0,
          scale: 1,
          color: '#fef3c7',
          price: 280,
        },
        // Master Bedroom Bed & Nightstand
        {
          id: 'furn_demo_bed',
          catalogId: 'furn_bed_queen',
          name: 'Queen Bed with Headboard',
          position: [6.2, 0, 1.3],
          rotationY: Math.PI / 2,
          scale: 1,
          color: '#f1f5f9',
          price: 1250,
        },
        {
          id: 'furn_demo_nightstand',
          catalogId: 'furn_nightstand',
          name: 'Floating Bedside Nightstand',
          position: [6.2, 0, 2.45],
          rotationY: Math.PI / 2,
          scale: 1,
          color: '#451a03',
          price: 160,
        },
      ];

      const hydratedSampleRooms = hydrateRoomsFloorTopology(
        sampleWalls,
        sampleRooms,
        'lam_corona_1045'
      );

      set({
        projectName: 'Sample 84 m² Apartment',
        targetAreaSqm: 84,
        numRooms: 2,
        isCalibrated: true,
        currentMode: '2d',
        pixelsPerMeter: 60,
        ceilingHeight: 2.8,
        floorMaterialId: 'lam_corona_1045',
        ceilingMaterialId: 'ceil_matte_white',
        walls: sampleWalls,
        openings: sampleOpenings,
        rooms: hydratedSampleRooms,
        furniture: sampleFurniture,
        customMaterialPrices: {},
        customFurniturePrices: {},
        wasteFactor: 0.1,
        includeLabor: true,
        laborRatePerSqm: 25,
        selectedId: null,
        selected3DTarget: null,
      });
    },

    loadGeneratedVariant: (variant) => {
      const hydratedRooms = hydrateRoomsFloorTopology(
        variant.walls,
        variant.rooms,
        DEFAULT_FLOOR_MATERIAL_ID
      );
      set({
        projectName: `${variant.title} (${variant.totalAreaSqm} m²)`,
        targetAreaSqm: variant.totalAreaSqm,
        numRooms: variant.roomCounts.bedrooms + variant.roomCounts.living,
        isCalibrated: true,
        currentMode: '2d',
        pixelsPerMeter: 60,
        ceilingHeight: 2.8,
        floorMaterialId: DEFAULT_FLOOR_MATERIAL_ID,
        ceilingMaterialId: DEFAULT_CEILING_MATERIAL_ID,
        walls: variant.walls,
        openings: variant.openings,
        rooms: hydratedRooms,
        furniture: variant.furniture,
        customMaterialPrices: {},
        customFurniturePrices: {},
        wasteFactor: 0.1,
        includeLabor: true,
        laborRatePerSqm: 25,
        selectedId: null,
        selected3DTarget: null,
        historyPast: [],
        historyFuture: [],
      });
    },

    // Cloud Project State & Actions
    currentProjectId: null,
    lastSavedAt: null,
    isSaving: false,

    setCurrentProjectId: (id) => set({ currentProjectId: id }),
    setLastSavedAt: (timestamp) => set({ lastSavedAt: timestamp }),
    setIsSaving: (saving) => set({ isSaving: saving }),

    loadProjectData: ({ id, name, floorplan_data, updated_at }) => {
      const loadedWalls = floorplan_data?.walls ?? [];
      const loadedFloorId = floorplan_data?.floorMaterialId ?? DEFAULT_FLOOR_MATERIAL_ID;
      const hydratedRooms = hydrateRoomsFloorTopology(
        loadedWalls,
        floorplan_data?.rooms ?? [],
        loadedFloorId
      );
      set({
        currentProjectId: id,
        lastSavedAt: updated_at || new Date().toISOString(),
        projectName: name || floorplan_data?.projectName || 'Project',
        targetAreaSqm: floorplan_data?.targetAreaSqm ?? 84,
        numRooms: floorplan_data?.numRooms ?? 2,
        isCalibrated: floorplan_data?.isCalibrated ?? true,
        pixelsPerMeter: floorplan_data?.pixelsPerMeter ?? 60,
        ceilingHeight: floorplan_data?.ceilingHeight ?? 2.8,
        backgroundImage: floorplan_data?.backgroundImage ?? null,
        walls: loadedWalls,
        openings: floorplan_data?.openings ?? [],
        rooms: hydratedRooms,
        furniture: floorplan_data?.furniture ?? [],
        floorMaterialId: loadedFloorId,
        ceilingMaterialId: floorplan_data?.ceilingMaterialId ?? DEFAULT_CEILING_MATERIAL_ID,
        customMaterialPrices: floorplan_data?.customMaterialPrices ?? {},
        customFurniturePrices: floorplan_data?.customFurniturePrices ?? {},
        wasteFactor: floorplan_data?.wasteFactor ?? 0.1,
        includeLabor: floorplan_data?.includeLabor ?? true,
        laborRatePerSqm: floorplan_data?.laborRatePerSqm ?? 25,
        includeDelivery: floorplan_data?.includeDelivery ?? true,
        deliveryFee: floorplan_data?.deliveryFee ?? 25,
        selectedId: null,
        selected3DTarget: null,
        currentMode: (floorplan_data?.walls && floorplan_data.walls.length >= 3) ? '2d' : 'onboarding',
        historyPast: [],
        historyFuture: [],
      });
    },

    createNewProject: (name) => {
      set({
        ...initialProjectState,
        projectName: name || 'New Architecture Project',
        currentProjectId: null,
        lastSavedAt: null,
        isSaving: false,
        selectedId: null,
        selected3DTarget: null,
        currentMode: 'onboarding',
        historyPast: [],
        historyFuture: [],
      });
    },
  };
});
