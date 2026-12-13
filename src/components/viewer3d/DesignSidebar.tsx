'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { formatPrice } from '@/lib/currency';
import { getTranslation, materialNames, furnitureNames } from '@/lib/i18n';
import {
  MaterialCategory,
  FlooringCategory,
  MaterialItem,
  WallpaperColorFamily,
  getMaterialsByCategory,
  getMaterialById,
} from '@/data/materials';
import { isWetRoomName } from '@/lib/roomTopology';
import {
  DESIGN_STYLES,
  COLOR_PALETTES,
  RoomFilterCategory,
  getColorPaletteById,
  getStyleRoomPreview,
  getPaletteRoomPreview,
} from '@/data/designThemes';
import {
  FurnitureCategory,
  FURNITURE_CATALOG,
  getFurnitureByCategory,
  getFurnitureCatalogItem,
} from '@/data/furniture';
import { distance, formatMeters } from '@/lib/geometry';
import {
  Palette,
  Armchair,
  Check,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Plus,
  Upload,
  RotateCw,
  Copy,
  Trash2,
  Pipette,
  Shuffle,
  Layers,
  Globe,
  ImagePlus,
  Droplets,
  AlertTriangle,
  DoorOpen,
  DoorClosed,
  Lightbulb,
  AppWindow,
} from 'lucide-react';
import { OnlineAssetBrowserModal } from './OnlineAssetBrowserModal';
import { resolveRenderableTextureUrl, preloadImageUrls } from '@/lib/textures';
import { createSeamlessWallpaperDataUrl } from '@/lib/seamlessTexture';
import { resolveWallSides } from '@/lib/wallSideResolver';
import {
  DOORS_CATALOG,
  DoorCatalogItem,
  DoorColorFamily,
  DoorHandleFinish,
  DoorType,
  formatDoorSizeMm,
  getDoorById,
} from '@/data/doorsCatalog';
import {
  WINDOWS_CATALOG,
  WINDOW_FRAME_PALETTE,
  WindowCatalogItem,
  WindowCategory,
  WindowFrameColor,
  getWindowById,
} from '@/data/windowsCatalog';
import {
  CEILINGS_CATALOG,
  CEILING_LED_PALETTE,
  CeilingCatalogItem,
  CeilingCategory,
  CeilingLedColor,
  getCeilingModelById,
  getDefaultCeilingModelForRoom,
} from '@/data/ceilingsCatalog';

type SidebarTopTab = 'materials' | 'themes' | 'furniture';
type SidebarMaterialCategory = MaterialCategory | 'doors' | 'windows';
type ThemesSubTab = 'palettes' | 'styles';

export const DesignSidebar: React.FC = () => {
  const {
    walls,
    openings,
    rooms,
    ceilingHeight,
    selected3DTarget,
    setSelected3DTarget,
    setWallMaterial,
    applyMaterialToAllWalls,
    applyMaterialToRoom,
    activeStyleId,
    activePaletteId,
    applyDesignTheme,
    view3dSettings,
    floorMaterialId,
    setFloorMaterial,
    setRoomFloorMaterial,
    applyFloorMaterialToAllRooms,
    ceilingMaterialId,
    setCeilingMaterial,
    setRoomCeilingModel,
    applyCeilingModelToAllRooms,
    setRoomCeilingLedColor,
    setRoomCustomCeilingTexture,
    openDoors,
    toggleDoorOpen,
    setDoorModel,
    applyDoorModelToAllInteriorDoors,
    setDoorHandleFinish,
    applyDoorHandleFinishToAll,
    openWindows,
    toggleWindowOpen,
    setWindowModel,
    applyWindowModelToAll,
    setWindowFrameColor,
    applyWindowFrameColorToAll,
    customMaterials,
    addCustomMaterial,
    updateCustomMaterialTileSize,
    removeCustomMaterial,
    furniture,
    addFurniture,
    updateFurniture,
    removeFurniture,
    duplicateFurniture,
  } = useFloorplanStore();

  const { language, currency, usdToUzsRate } = usePreferencesStore();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<SidebarTopTab>('materials');

  // Materials & Doors Sub-state
  const [activeCategory, setActiveCategory] = useState<SidebarMaterialCategory>('wallpaper');
  const [wallpaperSubFilter, setWallpaperSubFilter] = useState<'all' | 'classic_damask' | 'modern'>('all');
  const [colorFamilyFilter, setColorFamilyFilter] = useState<'all' | WallpaperColorFamily>('all');
  const [flooringSubFilter, setFlooringSubFilter] = useState<'all' | FlooringCategory>('all');
  const [doorTypeFilter, setDoorTypeFilter] = useState<'all' | DoorType>('all');
  const [doorColorFilter, setDoorColorFilter] = useState<'all' | DoorColorFamily>('all');
  const [windowCategoryFilter, setWindowCategoryFilter] = useState<'all' | WindowCategory>('all');
  const [ceilingCatFilter, setCeilingCatFilter] = useState<'all' | CeilingCategory>('all');
  const [wallSide, setWallSide] = useState<'both' | 'left' | 'right'>('both');
  const [prevTargetSig, setPrevTargetSig] = useState<string>(
    `${selected3DTarget?.type || ''}:${selected3DTarget?.id || ''}:${selected3DTarget?.side || ''}:${selected3DTarget?.roomId || ''}`
  );

  // Stage 15: Dedicated Styles & Recommended Color Palettes Sub-state
  const [themesSubTab, setThemesSubTab] = useState<ThemesSubTab>('palettes');
  const [roomFilter, setRoomFilter] = useState<RoomFilterCategory>('all');

  // Eye-Dropper (Pipetka) & Apply to Room state
  const [isEyeDropperActive, setIsEyeDropperActive] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [selectedRoomToApply, setSelectedRoomToApply] = useState<string>('');
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = (msg: string, durationMs = 3000) => {
    setFeedbackMsg(msg);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedbackMsg(null), durationMs);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Active room for "Apply to Room", per-room 3D floor & per-room 3D ceiling editing
  const activeTargetRoomId =
    (selected3DTarget?.type === 'floor' && selected3DTarget.roomId) ||
    (selected3DTarget?.type === 'ceiling' && selected3DTarget.roomId) ||
    selectedRoomToApply ||
    view3dSettings.focusedRoomId ||
    (rooms[0]?.id ?? '');
  const activeTargetRoom = rooms.find((r) => r.id === activeTargetRoomId) ?? null;

  // Furniture Sub-state
  const [furnitureCategory, setFurnitureCategory] = useState<FurnitureCategory | 'all'>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customImageInputRef = useRef<HTMLInputElement | null>(null);
  const customCeilingPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Stage 16: Online CC0 Asset Browser Modal state
  const [isOnlineBrowserOpen, setIsOnlineBrowserOpen] = useState(false);
  const [onlineBrowserMode, setOnlineBrowserMode] = useState<'textures' | 'models'>('textures');

  // Eye-Dropper sampling effect: when active and user clicks on a 3D element
  useEffect(() => {
    if (!isEyeDropperActive || !selected3DTarget) return;

    let sampledMatId: string | undefined;
    if (selected3DTarget.type === 'wall') {
      const wall = walls.find((w) => w.id === selected3DTarget.id);
      if (wall) {
        if (wallSide === 'right') {
          sampledMatId = wall.materialRightId || wall.materialLeftId;
        } else {
          sampledMatId = wall.materialLeftId || wall.materialRightId;
        }
      }
    } else if (selected3DTarget.type === 'floor') {
      const clickedRoom = selected3DTarget.roomId
        ? rooms.find((r) => r.id === selected3DTarget.roomId)
        : null;
      sampledMatId = clickedRoom?.floorMaterialId || floorMaterialId;
    } else if (selected3DTarget.type === 'ceiling') {
      sampledMatId = ceilingMaterialId;
    }

    if (sampledMatId) {
      const mat = getMaterialById(sampledMatId);
      const name = materialNames[mat.id]?.[language] || mat.name;
      const sampledCategory = mat.category;
      const msg = `${getTranslation(language, 'eyeDropperSampled')} ${name}`;

      const t1 = setTimeout(() => {
        setActiveCategory(sampledCategory);
        setIsEyeDropperActive(false);
        setFeedbackMsg(msg);
      }, 0);

      const t2 = setTimeout(() => setFeedbackMsg(null), 3000);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [selected3DTarget, isEyeDropperActive, walls, rooms, wallSide, floorMaterialId, ceilingMaterialId, language]);

  // Auto-switch tabs & sync exact clicked 3D wall face / room floor when 3D selection changes
  const currentTargetSig = `${selected3DTarget?.type || ''}:${selected3DTarget?.id || ''}:${selected3DTarget?.side || ''}:${selected3DTarget?.roomId || ''}`;
  if (currentTargetSig !== prevTargetSig) {
    setPrevTargetSig(currentTargetSig);

    if (selected3DTarget?.type === 'furniture') {
      setActiveTab('furniture');
    } else if (selected3DTarget?.type === 'door') {
      setActiveTab('materials');
      setActiveCategory('doors');
    } else if (selected3DTarget?.type === 'window') {
      setActiveTab('materials');
      setActiveCategory('windows');
    } else if (
      selected3DTarget?.type === 'wall' ||
      selected3DTarget?.type === 'floor' ||
      selected3DTarget?.type === 'ceiling'
    ) {
      setActiveTab('materials');
      if (selected3DTarget.type === 'floor') {
        setActiveCategory('flooring');
        if (selected3DTarget.roomId) {
          setSelectedRoomToApply(selected3DTarget.roomId);
        }
      } else if (selected3DTarget.type === 'ceiling') {
        setActiveCategory('ceiling');
        if (selected3DTarget.roomId) {
          setSelectedRoomToApply(selected3DTarget.roomId);
        }
      } else if (selected3DTarget.type === 'wall') {
        if (selected3DTarget.side === 'left' || selected3DTarget.side === 'right' || selected3DTarget.side === 'both') {
          setWallSide(selected3DTarget.side);
        }
        if (
          activeCategory === 'flooring' ||
          activeCategory === 'ceiling' ||
          activeCategory === 'doors' ||
          activeCategory === 'windows'
        ) {
          setActiveCategory('wallpaper');
        }
      }
    }
  }

  // Selected Wall details + Room-Aware Interior/Exterior Side Labels
  const selectedWall =
    selected3DTarget?.type === 'wall' && selected3DTarget.id
      ? walls.find((w) => w.id === selected3DTarget.id) ?? null
      : null;

  const currentWallLength = selectedWall
    ? formatMeters(distance(selectedWall.start, selectedWall.end))
    : null;

  const resolvedWallSides = selectedWall
    ? resolveWallSides(selectedWall, rooms, walls, language)
    : null;

  const activeSelectedFaceLabel = resolvedWallSides
    ? wallSide === 'left'
      ? resolvedWallSides.leftLabel
      : wallSide === 'right'
      ? resolvedWallSides.rightLabel
      : resolvedWallSides.bothLabel
    : null;

  // Derived active surface pill ('wall' | 'floor' | 'ceiling')
  const activeSurfaceType: 'wall' | 'floor' | 'ceiling' =
    selected3DTarget?.type === 'floor'
      ? 'floor'
      : selected3DTarget?.type === 'ceiling'
      ? 'ceiling'
      : selected3DTarget?.type === 'wall'
      ? 'wall'
      : activeCategory === 'flooring'
      ? 'floor'
      : activeCategory === 'ceiling'
      ? 'ceiling'
      : 'wall';

  const handleSelectSurfaceTarget = (surface: 'wall' | 'floor' | 'ceiling') => {
    if (surface === 'wall') {
      setSelected3DTarget(selectedWall ? { type: 'wall', id: selectedWall.id } : { type: 'wall' });
      if (
        activeCategory === 'flooring' ||
        activeCategory === 'ceiling' ||
        activeCategory === 'doors' ||
        activeCategory === 'windows'
      ) {
        setActiveCategory('wallpaper');
      }
    } else if (surface === 'floor') {
      setSelected3DTarget({ type: 'floor', roomId: activeTargetRoomId || undefined });
      setActiveCategory('flooring');
    } else {
      setSelected3DTarget({ type: 'ceiling', roomId: activeTargetRoomId || undefined });
      setActiveCategory('ceiling');
    }
  };

  // All windows & active target window for IMZO 40-Model Derazalar catalog
  const allWindowOpenings = openings.filter((o) => o.type === 'window');
  const activeWindowOpening =
    (selected3DTarget?.type === 'window' && selected3DTarget.id
      ? allWindowOpenings.find((w) => w.id === selected3DTarget.id)
      : null) ||
    allWindowOpenings[0] ||
    null;
  const activeWindowModel: WindowCatalogItem | null = activeWindowOpening
    ? getWindowById(activeWindowOpening.windowModelId)
    : null;
  const activeWindowIsOpen = activeWindowOpening
    ? Boolean(openWindows[activeWindowOpening.id] ?? activeWindowOpening.isOpen3D)
    : false;
  const activeWindowFrameColor: WindowFrameColor =
    activeWindowOpening?.frameColor || activeWindowModel?.defaultFrameColor || 'white';

  // All doors in the floorplan & active target door for the Eshiklar catalog
  const allDoorOpenings = openings.filter((o) => o.type === 'door');
  const activeDoorOpening =
    (selected3DTarget?.type === 'door' && selected3DTarget.id
      ? allDoorOpenings.find((d) => d.id === selected3DTarget.id)
      : null) ||
    allDoorOpenings[0] ||
    null;

  const activeDoorHostWall = activeDoorOpening
    ? walls.find((w) => w.id === activeDoorOpening.wallId) ?? null
    : null;
  const activeDoorIsExterior = activeDoorHostWall
    ? resolveWallSides(activeDoorHostWall, rooms, walls, language).isExterior
    : false;
  const activeDoorModel: DoorCatalogItem | null = activeDoorOpening
    ? getDoorById(activeDoorOpening.doorModelId, activeDoorIsExterior)
    : null;
  const activeDoorIsOpen = activeDoorOpening
    ? Boolean(openDoors[activeDoorOpening.id] ?? activeDoorOpening.isOpen3D)
    : false;
  const activeDoorHandleFinish: DoorHandleFinish =
    activeDoorOpening?.handleFinish || 'black';

  const handleSelectCategory = (catId: SidebarMaterialCategory) => {
    setActiveCategory(catId);
    if (catId === 'flooring') {
      setSelected3DTarget({ type: 'floor', roomId: activeTargetRoomId || undefined });
    } else if (catId === 'ceiling') {
      setSelected3DTarget({ type: 'ceiling', roomId: activeTargetRoomId || undefined });
    } else if (catId === 'doors') {
      if (activeDoorOpening) {
        setSelected3DTarget({ type: 'door', id: activeDoorOpening.id });
      }
    } else if (catId === 'windows') {
      if (activeWindowOpening) {
        setSelected3DTarget({ type: 'window', id: activeWindowOpening.id });
      }
    } else if (
      selected3DTarget?.type === 'floor' ||
      selected3DTarget?.type === 'ceiling' ||
      selected3DTarget?.type === 'door' ||
      selected3DTarget?.type === 'window'
    ) {
      setSelected3DTarget({ type: 'wall' });
    }
  };

  const handleApplyWindowModel = (win: WindowCatalogItem) => {
    if (!activeWindowOpening) {
      showFeedback(getTranslation(language, 'winNoWindowsInPlan'), 3000);
      return;
    }
    setWindowModel(activeWindowOpening.id, win.id);
    setSelected3DTarget({ type: 'window', id: activeWindowOpening.id });
    showFeedback(language === 'ru' ? win.nameRu : win.nameUz, 2400);
  };

  const handleApplyDoorModel = (door: DoorCatalogItem) => {
    if (!activeDoorOpening) {
      showFeedback(getTranslation(language, 'doorNoDoorsInPlan'), 3000);
      return;
    }
    setDoorModel(activeDoorOpening.id, door.id);
    setSelected3DTarget({ type: 'door', id: activeDoorOpening.id });
    const dName = language === 'ru' ? door.nameRu : door.nameUz;
    showFeedback(`${dName}`, 2400);
  };

  // Selected Furniture details
  const selectedFurniture =
    selected3DTarget?.type === 'furniture'
      ? furniture.find((f) => f.id === selected3DTarget.id)
      : null;

  // Active material ID for current selection (per-room when floor is selected!)
  const activeRoomFloorMaterialId =
    activeTargetRoom?.floorMaterialId || floorMaterialId;
  const activeRoomFloorMat = getMaterialById(activeRoomFloorMaterialId);
  const showWetRoomFloorWarning =
    activeSurfaceType === 'floor' &&
    Boolean(activeTargetRoom) &&
    isWetRoomName(activeTargetRoom!.name) &&
    !activeRoomFloorMat.waterproof;

  // Active per-room sculpted 3D ceiling model & LED color (Stage 20)
  const activeRoomCeilingModelId =
    activeTargetRoom?.ceilingModelId ||
    getDefaultCeilingModelForRoom(activeTargetRoom?.name || '');
  const activeRoomCeilingModel: CeilingCatalogItem = getCeilingModelById(activeRoomCeilingModelId);
  const activeRoomCeilingLedColor: CeilingLedColor =
    activeTargetRoom?.ceilingLedColor || activeRoomCeilingModel.defaultLedColor || 'warm';
  const showWetRoomCeilingWarning =
    activeSurfaceType === 'ceiling' &&
    Boolean(activeTargetRoom) &&
    isWetRoomName(activeTargetRoom!.name) &&
    !activeRoomCeilingModel.waterproof;

  const handleApplyCeilingModel = (ceil: CeilingCatalogItem) => {
    const cName = language === 'ru' ? ceil.nameRu : ceil.nameUz;
    if (activeTargetRoomId) {
      setRoomCeilingModel(activeTargetRoomId, ceil.id);
      setSelected3DTarget({ type: 'ceiling', roomId: activeTargetRoomId });
      showFeedback(`${activeTargetRoom?.name || ''}: ${cName}`, 2600);
    } else {
      applyCeilingModelToAllRooms(ceil.id);
      showFeedback(cName, 2600);
    }
  };

  const handleCustomCeilingPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const targetId = activeTargetRoomId || rooms[0]?.id;
      if (targetId) {
        setRoomCustomCeilingTexture(targetId, dataUrl);
        setSelected3DTarget({ type: 'ceiling', roomId: targetId });
        showFeedback(
          language === 'uz'
            ? `${activeTargetRoom?.name || 'Xona'}: shaxsiy foto-shift qo‘llandi!`
            : `${activeTargetRoom?.name || 'Комната'}: фото-потолок применён!`,
          3000
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const currentActiveMaterialId: string | null =
    activeSurfaceType === 'floor'
      ? activeRoomFloorMaterialId
      : activeSurfaceType === 'ceiling'
      ? ceilingMaterialId
      : selectedWall
      ? wallSide === 'left'
        ? selectedWall.materialLeftId ?? null
        : wallSide === 'right'
        ? selectedWall.materialRightId ?? null
        : selectedWall.materialLeftId || selectedWall.materialRightId || null
      : walls[0]?.materialLeftId || null;

  const handleSelectMaterial = (item: MaterialItem) => {
    if (item.category === 'flooring') {
      if (activeTargetRoomId) {
        setRoomFloorMaterial(activeTargetRoomId, item.id);
        setSelected3DTarget({ type: 'floor', roomId: activeTargetRoomId });
        const rName = activeTargetRoom?.name || '';
        const mName = materialNames[item.id]?.[language] || item.name;
        showFeedback(
          language === 'uz'
            ? `${rName}: ${mName}`
            : `${rName}: ${mName}`,
          2600
        );
      } else {
        setFloorMaterial(item.id);
      }
    } else if (item.category === 'ceiling') {
      setCeilingMaterial(item.id);
    } else if (selected3DTarget?.type === 'wall' && selectedWall) {
      setWallMaterial(selectedWall.id, item.id, wallSide);
    } else {
      applyMaterialToAllWalls(item.id);
    }
  };

  const resolveWallMaterialForBatch = (): string => {
    if (
      currentActiveMaterialId &&
      (getMaterialById(currentActiveMaterialId).category === 'wallpaper' ||
        getMaterialById(currentActiveMaterialId).category === 'paint' ||
        getMaterialById(currentActiveMaterialId).category === 'wallpanel')
    ) {
      return currentActiveMaterialId;
    }
    if (
      activeCategory === 'wallpaper' ||
      activeCategory === 'paint' ||
      activeCategory === 'wallpanel'
    ) {
      return categoryMaterials[0]?.id ?? 'wp_linen_beige';
    }
    return walls[0]?.materialLeftId || 'wp_linen_beige';
  };

  const handlePlaceFurniture = (catItem: typeof FURNITURE_CATALOG[0]) => {
    let px = 3.5,
      pz = 3.0;
    const focusedRoom = view3dSettings.focusedRoomId
      ? rooms.find((r) => r.id === view3dSettings.focusedRoomId)
      : null;
    if (focusedRoom) {
      px = focusedRoom.x;
      pz = focusedRoom.y;
    } else if (rooms.length > 0) {
      px = rooms[0].x;
      pz = rooms[0].y;
    } else if (walls.length > 0) {
      px = walls[0].start.x + 1.0;
      pz = walls[0].start.y + 1.0;
    }

    const mountY =
      catItem.mountType === 'ceiling'
        ? ceilingHeight
        : catItem.mountType === 'wall'
        ? catItem.defaultElevation ?? 1.45
        : 0;

    const placedName =
      (language === 'ru' ? catItem.nameRu : catItem.nameUz) ||
      furnitureNames[catItem.id]?.[language] ||
      catItem.name;

    addFurniture({
      catalogId: catItem.id,
      name: placedName,
      position: [px, mountY, pz],
      rotationY: 0,
      scale: 1,
      color: catItem.defaultColor,
      price: catItem.price,
      ledOn3D: Boolean(catItem.cabinetConfig?.hasLedBacklight),
    });

    showFeedback(
      `${placedName} ${
        language === 'uz' ? 'sahnaga qo‘yildi' : 'добавлено в сцену'
      }`
    );
  };

  // Stage 16C: Auto-Seamless Custom Wallpaper / Tile image upload (.jpg / .png / .webp)
  const handleCustomTextureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;

      try {
        const { dataUrl, aspectRatio } = await createSeamlessWallpaperDataUrl(rawUrl, {
          maxSize: 1024,
          trimBorders: true,
          equalizeEdges: true,
          featherRatio: 0.12,
        });

        const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 36) || 'Custom Texture';
        const targetCategory: MaterialCategory =
          activeCategory === 'paint' || activeCategory === 'doors' || activeCategory === 'windows'
            ? 'wallpaper'
            : activeCategory;
        const matId = `custom_tex_${Date.now()}`;
        const baseTileW = targetCategory === 'flooring' ? 1.0 : 1.06;
        const baseTileH = Number(Math.max(0.4, Math.min(2.8, baseTileW * aspectRatio)).toFixed(2));

        const newMat: MaterialItem = {
          id: matId,
          name: cleanName,
          category: targetCategory,
          type: 'pbr',
          color: '#ffffff',
          roughness: targetCategory === 'flooring' ? 0.42 : 0.62,
          metalness: targetCategory === 'wallpaper' ? 0.08 : 0.03,
          tileSizeMeters: baseTileW,
          tileHeightMeters: baseTileH,
          seamlessWrap: 'mirrored',
          bumpScale: targetCategory === 'wallpaper' ? 0.016 : 0.01,
          pricePerUnit: targetCategory === 'flooring' ? 40 : 42,
          unit: targetCategory === 'flooring' ? 'sqm' : 'roll',
          description:
            language === 'uz'
              ? 'Avto-choksiz (Seamless) yuklangan tekstura'
              : 'Авто-бесшовная загруженная текстура',
          diffuseUrl: dataUrl,
          previewUrl: dataUrl,
          isCustom: true,
          source: 'upload',
        };

        addCustomMaterial(newMat);
        setActiveCategory(targetCategory);
        handleSelectMaterial(newMat);
        showFeedback(
          `${cleanName} ${
            language === 'uz'
              ? 'avto-choksiz tayyorlandi va qo‘llandi!'
              : 'обработано бесшовно и применено!'
          }`
        );
      } catch {
        showFeedback(
          language === 'uz' ? 'Rasmni qayta ishlashda xatolik.' : 'Ошибка обработки изображения.'
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCustomGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const fileName = file.name.replace(/\.[^/.]+$/, '');

    let px = 3.5,
      pz = 3.0;
    if (rooms.length > 0) {
      px = rooms[0].x;
      pz = rooms[0].y;
    }

    addFurniture({
      catalogId: 'custom_glb',
      name: fileName || 'Custom 3D Model',
      position: [px, 0, pz],
      rotationY: 0,
      scale: 1,
      customGlbUrl: url,
      price: 150,
    });

    e.target.value = '';
  };

  const categories: { id: SidebarMaterialCategory; label: string }[] = [
    { id: 'wallpaper', label: language === 'uz' ? 'Gulqog‘oz' : 'Обои' },
    { id: 'paint', label: language === 'uz' ? 'Bo‘yoq' : 'Краска' },
    { id: 'wallpanel', label: getTranslation(language, 'catWallPanels') },
    { id: 'flooring', label: language === 'uz' ? 'Pol' : 'Пол' },
    { id: 'ceiling', label: language === 'uz' ? 'Shift' : 'Потолок' },
    { id: 'doors', label: getTranslation(language, 'catDoors') },
    { id: 'windows', label: getTranslation(language, 'catWindows') },
  ];

  const furnitureCategories: { id: FurnitureCategory | 'all'; label: string }[] = [
    { id: 'all', label: language === 'uz' ? 'Hammasi' : 'Все' },
    { id: 'stenkalar', label: getTranslation(language, 'furnCatStenkalar') },
    { id: 'shkaflar', label: getTranslation(language, 'furnCatShkaflar') },
    { id: 'living', label: language === 'uz' ? 'Mehmonxona' : 'Гостиная' },
    { id: 'bedroom', label: language === 'uz' ? 'Yotoqxona' : 'Спальня' },
    { id: 'kitchen', label: language === 'uz' ? 'Oshxona' : 'Кухня' },
    { id: 'bathroom', label: language === 'uz' ? 'Hammom' : 'Ванная' },
    { id: 'lighting', label: language === 'uz' ? 'Yoritish' : 'Свет' },
    { id: 'curtains', label: language === 'uz' ? 'Pardalar' : 'Шторы' },
    { id: 'decor', label: language === 'uz' ? 'Bezak' : 'Декор' },
  ];

  // Subscribe to customMaterials so list refreshes immediately when user uploads/imports textures
  void customMaterials;
  const rawCategoryMaterials =
    activeCategory === 'doors' || activeCategory === 'windows'
      ? []
      : getMaterialsByCategory(activeCategory);
  const categoryMaterials =
    activeCategory === 'wallpaper'
      ? rawCategoryMaterials.filter((m) => {
          const matchesSub =
            wallpaperSubFilter === 'all' ||
            (m.isCustom
              ? wallpaperSubFilter === 'modern'
              : (m.subcategory || 'modern') === wallpaperSubFilter);
          const matchesColor =
            colorFamilyFilter === 'all' || m.colorFamily === colorFamilyFilter;
          return matchesSub && matchesColor;
        })
      : activeCategory === 'flooring'
      ? rawCategoryMaterials.filter((m) => {
          if (flooringSubFilter === 'all') return true;
          return m.flooringCategory === flooringSubFilter;
        })
      : rawCategoryMaterials;

  const filteredDoors = DOORS_CATALOG.filter((d) => {
    const matchesType = doorTypeFilter === 'all' || d.doorType === doorTypeFilter;
    const matchesColor = doorColorFilter === 'all' || d.colorFamily === doorColorFilter;
    return matchesType && matchesColor;
  });

  const filteredWindows = WINDOWS_CATALOG.filter(
    (w) => windowCategoryFilter === 'all' || w.category === windowCategoryFilter
  );

  const filteredCeilings = CEILINGS_CATALOG.filter(
    (c) => ceilingCatFilter === 'all' || c.category === ceilingCatFilter
  );

  // Stage 18/19/20: Gently preload lightweight preview textures for active floor/panel/door/ceiling category
  useEffect(() => {
    if (activeTab !== 'materials') return;
    if (activeCategory === 'flooring' || activeCategory === 'wallpanel') {
      preloadImageUrls(
        categoryMaterials.slice(0, 18).map((m) => m.previewUrl || m.diffuseUrl),
        18
      );
    } else if (activeCategory === 'doors') {
      preloadImageUrls(
        filteredDoors.slice(0, 16).map((d) => d.thumbnailUrl),
        16
      );
    } else if (activeCategory === 'ceiling') {
      preloadImageUrls(
        filteredCeilings.slice(0, 20).map((c) => c.thumbnailUrl),
        20
      );
    }
  }, [
    activeTab,
    activeCategory,
    flooringSubFilter,
    doorTypeFilter,
    doorColorFilter,
    ceilingCatFilter,
    categoryMaterials,
    filteredDoors,
    filteredCeilings,
  ]);

  const filteredFurniture = getFurnitureByCategory(furnitureCategory);

  const fabricColorPresets = [
    '#475569',
    '#78350f',
    '#1e293b',
    '#d97706',
    '#f1f5f9',
    '#15803d',
    '#c27156',
    '#0f172a',
  ];

  const swatchRoles =
    language === 'ru'
      ? ['Стена', 'Акцент', 'Пол', 'Потолок', 'Мебель']
      : ['Devor', 'Aksent', 'Pol', 'Shift', 'Mebel'];

  return (
    <div
      className={`relative h-full z-20 flex shrink-0 transition-[width] duration-300 ${
        isCollapsed ? 'w-0' : 'w-[360px] lg:w-[380px]'
      }`}
    >
      {/* Hidden GLB & Custom Image File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        className="hidden"
        onChange={handleCustomGlbUpload}
      />
      <input
        ref={customImageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleCustomTextureUpload}
      />
      <input
        ref={customCeilingPhotoInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleCustomCeilingPhotoUpload}
      />

      {/* Online CC0 Asset Browser Modal (Poly Haven & AmbientCG) */}
      <OnlineAssetBrowserModal
        isOpen={isOnlineBrowserOpen}
        initialMode={onlineBrowserMode}
        activeMaterialCategory={
          activeCategory === 'doors' || activeCategory === 'windows' || activeCategory === 'wallpanel'
            ? 'wallpaper'
            : activeCategory
        }
        onClose={() => setIsOnlineBrowserOpen(false)}
        onApplyOnlineMaterial={(mat) => {
          addCustomMaterial(mat);
          setActiveCategory(mat.category);
          handleSelectMaterial(mat);
          showFeedback(
            `${mat.name} ${language === 'uz' ? 'qo‘llandi!' : 'применено!'}`
          );
        }}
        onPlaceOnlineModel={({ name, modelUrl }) => {
          let px = 3.5,
            pz = 3.0;
          const focusedRoom = view3dSettings.focusedRoomId
            ? rooms.find((r) => r.id === view3dSettings.focusedRoomId)
            : null;
          if (focusedRoom) {
            px = focusedRoom.x;
            pz = focusedRoom.y;
          } else if (rooms.length > 0) {
            px = rooms[0].x;
            pz = rooms[0].y;
          }
          addFurniture({
            catalogId: 'custom_glb',
            name,
            position: [px, 0, pz],
            rotationY: 0,
            scale: 1,
            customGlbUrl: modelUrl,
            price: 220,
          });
          setActiveTab('furniture');
          showFeedback(
            `${name} ${language === 'uz' ? '3D sahnaga qo‘yildi!' : 'добавлено в 3D сцену!'}`
          );
        }}
      />

      {/* Collapse / Expand Toggle Button (Anchored to left edge of sidebar) */}
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -left-8 top-1/2 -translate-y-1/2 h-14 w-8 rounded-l-xl bg-white/95 dark:bg-slate-900/95 border-l border-t border-b border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shadow-xl backdrop-blur-md transition hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer z-30"
        title={isCollapsed ? 'Expand' : 'Collapse'}
      >
        {isCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {/* Main Studio Sidebar Panel */}
      <aside
        className={`w-[360px] lg:w-[380px] h-full bg-white/95 dark:bg-slate-900/95 border-l border-slate-200 dark:border-slate-800 backdrop-blur-xl flex flex-col text-slate-800 dark:text-slate-200 select-none shadow-2xl transition-opacity duration-200 overflow-hidden ${
          isCollapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {/* 3 Clean Top-Level Tabs: Materiallar | Uslub & Ranglar | Mebel & Jihoz */}
        <div className="border-b border-slate-200 dark:border-slate-800 p-2.5 bg-slate-100/80 dark:bg-slate-950/70 shrink-0">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('materials')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                activeTab === 'materials'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 border border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{getTranslation(language, 'tabMaterials')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('themes')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                activeTab === 'themes'
                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/40 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 border border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
              <span className="truncate">{getTranslation(language, 'tabStylesAndColors')}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('furniture')}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                activeTab === 'furniture'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 border border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/70'
              }`}
            >
              <Armchair className="w-3.5 h-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
              <span className="truncate">{getTranslation(language, 'tabFurniture')}</span>
              {furniture.length > 0 && (
                <span className="text-[10px] px-1.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono shrink-0">
                  {furniture.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Transient Eye-Dropper / Toast Feedback Strip */}
        {isEyeDropperActive && (
          <div className="px-3.5 py-2 bg-cyan-500/15 border-b border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-[11px] font-medium flex items-center gap-2 shrink-0 animate-pulse">
            <Pipette className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{getTranslation(language, 'eyeDropperActive')}</span>
          </div>
        )}
        {feedbackMsg && (
          <div className="px-3.5 py-2 bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium flex items-center gap-2 shrink-0">
            <Check className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
            <span className="truncate">{feedbackMsg}</span>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: MATERIALS STUDIO (Unobstructed & Spacious)            */}
        {/* ============================================================ */}
        {activeTab === 'materials' && (
          <div className="flex-1 flex flex-col overflow-hidden animate-in fade-in duration-150">
            {/* Compact 2-Row Surface & Room Control Bar */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 shrink-0 space-y-2.5">
              {/* Row 1: Surface Target Switcher (Devor | Pol | Shift) + Compact Pipetka */}
              <div className="flex items-center gap-2">
                <div className="flex-1 grid grid-cols-3 p-0.5 rounded-xl bg-slate-200/75 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {(
                    [
                      {
                        id: 'wall',
                        label: currentWallLength
                          ? `${getTranslation(language, 'surfaceWallShort')} · ${currentWallLength}`
                          : getTranslation(language, 'surfaceWallShort'),
                      },
                      { id: 'floor', label: getTranslation(language, 'surfaceFloorShort') },
                      { id: 'ceiling', label: getTranslation(language, 'surfaceCeilingShort') },
                    ] as Array<{ id: 'wall' | 'floor' | 'ceiling'; label: string }>
                  ).map((surf) => (
                    <button
                      key={surf.id}
                      type="button"
                      onClick={() => handleSelectSurfaceTarget(surf.id)}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold transition truncate cursor-pointer ${
                        activeSurfaceType === surf.id
                          ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      title={surf.label}
                    >
                      {surf.label}
                    </button>
                  ))}
                </div>

                {/* Compact Pipetka Button */}
                <button
                  type="button"
                  onClick={() => setIsEyeDropperActive(!isEyeDropperActive)}
                  className={`px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                    isEyeDropperActive
                      ? 'bg-cyan-500 text-white shadow-md shadow-cyan-500/25 ring-2 ring-cyan-400'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-600 dark:hover:text-cyan-400'
                  }`}
                  title={getTranslation(language, 'eyeDropperTool')}
                >
                  <Pipette className="w-3.5 h-3.5" />
                  <span>{getTranslation(language, 'eyeDropperTool')}</span>
                </button>
              </div>

              {/* Row 2: Room Dropdown + Side-by-Side Apply Buttons (Shu xonaga | Barchasiga) */}
              <div className="flex items-center gap-1.5">
                {rooms.length > 0 && (
                  <select
                    value={activeTargetRoomId}
                    onChange={(e) => {
                      const nextRid = e.target.value;
                      setSelectedRoomToApply(nextRid);
                      if (activeSurfaceType === 'floor') {
                        setSelected3DTarget({ type: 'floor', roomId: nextRid });
                      } else if (activeSurfaceType === 'ceiling') {
                        setSelected3DTarget({ type: 'ceiling', roomId: nextRid });
                      }
                    }}
                    className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] py-1.5 px-2.5 text-slate-800 dark:text-slate-200 font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  >
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                )}

                {rooms.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeSurfaceType === 'floor') {
                        if (activeTargetRoomId) {
                          setRoomFloorMaterial(activeTargetRoomId, activeRoomFloorMaterialId);
                          setSelected3DTarget({ type: 'floor', roomId: activeTargetRoomId });
                          const rObj = rooms.find((r) => r.id === activeTargetRoomId);
                          showFeedback(
                            language === 'uz'
                              ? `${rObj?.name || 'Xona'} poliga qo‘llandi!`
                              : `Применено к полу: ${rObj?.name || 'Комната'}!`,
                            2800
                          );
                        }
                        return;
                      }
                      if (activeSurfaceType === 'ceiling') {
                        if (activeTargetRoomId) {
                          setRoomCeilingModel(activeTargetRoomId, activeRoomCeilingModel.id);
                          setSelected3DTarget({ type: 'ceiling', roomId: activeTargetRoomId });
                          const rObj = rooms.find((r) => r.id === activeTargetRoomId);
                          showFeedback(
                            language === 'uz'
                              ? `${rObj?.name || 'Xona'} shiftiga qo‘llandi!`
                              : `Применено к потолку: ${rObj?.name || 'Комната'}!`,
                            2800
                          );
                        }
                        return;
                      }
                      const matToApply = resolveWallMaterialForBatch();
                      if (activeTargetRoomId) {
                        const updatedCount = applyMaterialToRoom(activeTargetRoomId, matToApply);
                        const rObj = rooms.find((r) => r.id === activeTargetRoomId);
                        showFeedback(
                          language === 'uz'
                            ? `${rObj?.name || 'Xona'}: ${updatedCount} ta ichki devorga qo‘llandi`
                            : `${rObj?.name || 'Комната'}: применено к ${updatedCount} стенам`,
                          3500
                        );
                      }
                    }}
                    className="py-1.5 px-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35 text-[11px] font-bold transition shrink-0 cursor-pointer"
                    title={
                      activeSurfaceType === 'floor'
                        ? getTranslation(language, 'applyFloorRoomOnly')
                        : activeSurfaceType === 'ceiling'
                        ? getTranslation(language, 'applyCeilingRoomOnly')
                        : getTranslation(language, 'paintRoomOnlyBtn')
                    }
                  >
                    {getTranslation(language, 'applyThisRoomShort')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (activeSurfaceType === 'floor') {
                      applyFloorMaterialToAllRooms(activeRoomFloorMaterialId);
                      showFeedback(
                        language === 'uz'
                          ? 'Barcha xonalar poliga muvaffaqiyatli qo‘llandi!'
                          : 'Успешно применено к полам всех комнат!'
                      );
                      return;
                    }
                    if (activeSurfaceType === 'ceiling') {
                      applyCeilingModelToAllRooms(activeRoomCeilingModel.id);
                      showFeedback(
                        language === 'uz'
                          ? 'Barcha xonalar shiftiga muvaffaqiyatli qo‘llandi!'
                          : 'Успешно применено к потолкам всех комнат!'
                      );
                      return;
                    }
                    const matToApply = resolveWallMaterialForBatch();
                    applyMaterialToAllWalls(matToApply);
                    showFeedback(
                      language === 'uz'
                        ? 'Barcha devorlarga muvaffaqiyatli qo‘llandi!'
                        : 'Успешно применено ко всем стенам!'
                    );
                  }}
                  className={`${
                    rooms.length > 0 ? 'shrink-0' : 'flex-1'
                  } py-1.5 px-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold transition cursor-pointer`}
                  title={
                    activeSurfaceType === 'floor'
                      ? getTranslation(language, 'applyFloorAllRooms')
                      : activeSurfaceType === 'ceiling'
                      ? getTranslation(language, 'applyCeilingAllRooms')
                      : getTranslation(language, 'applyToAllWallsBtn')
                  }
                >
                  {getTranslation(language, 'applyAllShort')}
                </button>
              </div>

              {/* Active Per-Room Floor / Ceiling Badge */}
              {(activeSurfaceType === 'floor' || activeSurfaceType === 'ceiling') && activeTargetRoom && (
                <div className="flex items-center justify-between gap-2 text-[11px] bg-cyan-500/10 border border-cyan-500/25 rounded-lg px-2.5 py-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium shrink-0">
                    {getTranslation(language, 'selectedFacePrefix')}
                  </span>
                  <span className="font-bold text-cyan-700 dark:text-cyan-300 truncate">
                    {activeSurfaceType === 'ceiling'
                      ? getTranslation(language, 'surfaceCeilingShort')
                      : getTranslation(language, 'surfaceFloorShort')}{' '}
                    ({activeTargetRoom.name})
                  </span>
                </div>
              )}

              {/* Room-Aware Wall Face Selector (Ichki / Tashqi tomon or Room A / Room B) */}
              {selectedWall && resolvedWallSides ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">
                      {getTranslation(language, 'selectedFacePrefix')}
                    </span>
                    <span className="font-bold text-cyan-700 dark:text-cyan-300 truncate">
                      {activeSelectedFaceLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 rounded-lg bg-white dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-800 text-[10px] gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setWallSide('left');
                        setSelected3DTarget({ type: 'wall', id: selectedWall.id, side: 'left' });
                      }}
                      title={resolvedWallSides.leftLabel}
                      className={`py-1 px-1 rounded-md font-semibold transition truncate cursor-pointer ${
                        wallSide === 'left'
                          ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {resolvedWallSides.leftShortLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWallSide('right');
                        setSelected3DTarget({ type: 'wall', id: selectedWall.id, side: 'right' });
                      }}
                      title={resolvedWallSides.rightLabel}
                      className={`py-1 px-1 rounded-md font-semibold transition truncate cursor-pointer ${
                        wallSide === 'right'
                          ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {resolvedWallSides.rightShortLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWallSide('both');
                        setSelected3DTarget({ type: 'wall', id: selectedWall.id, side: 'both' });
                      }}
                      title={resolvedWallSides.bothLabel}
                      className={`py-1 px-1 rounded-md font-semibold transition truncate cursor-pointer ${
                        wallSide === 'both'
                          ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {resolvedWallSides.bothLabel}
                    </button>
                  </div>
                </div>
              ) : (
                !selected3DTarget && (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {getTranslation(language, 'selectSurfaceSlimHint')}
                  </p>
                )
              )}
            </div>

            {/* 7 Material & Architectural Category Pills (Clean 2-row flex layout with generous breathing room) */}
            <div className="flex flex-wrap px-3 py-2 gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-950/40 shrink-0">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`py-1.5 px-2.5 text-[10.5px] font-bold rounded-xl transition cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 border border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                  }`}
                  title={cat.label}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Stage 16: Quick Upload Custom Wallpaper/Tile + Live CC0 Online Texture Library (hidden on Eshiklar/Derazalar/Shift) */}
            {activeCategory !== 'doors' && activeCategory !== 'windows' && activeCategory !== 'ceiling' && (
              <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-950/40 flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => customImageInputRef.current?.click()}
                  className="flex-1 py-1.5 px-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-dashed border-cyan-500/40 text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer truncate"
                  title={getTranslation(language, 'uploadCustomTextureBtn')}
                >
                  <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{getTranslation(language, 'uploadCustomTextureShort')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOnlineBrowserMode('textures');
                    setIsOnlineBrowserOpen(true);
                  }}
                  className="py-1.5 px-2.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 text-[11px] font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
                  title={getTranslation(language, 'openOnlineLibraryBtn')}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{getTranslation(language, 'openOnlineLibraryShort')}</span>
                </button>
              </div>
            )}

            {/* Wallpaper Subcategory + 7-Color-Family Filter Pills */}
            {activeCategory === 'wallpaper' && (
              <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 space-y-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: getTranslation(language, 'wpSubAll') },
                      { id: 'classic_damask', label: getTranslation(language, 'wpSubClassicDamask') },
                      { id: 'modern', label: getTranslation(language, 'wpSubModern') },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setWallpaperSubFilter(sub.id)}
                      className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer truncate ${
                        wallpaperSubFilter === sub.id
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>

                {/* Color Family Showroom Pills */}
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {(
                    [
                      { id: 'all', label: getTranslation(language, 'wpSubAll'), dot: null },
                      { id: 'white_silver', label: getTranslation(language, 'wpFamWhiteSilver'), dot: '#e5e7eb' },
                      { id: 'beige_gold', label: getTranslation(language, 'wpFamBeigeGold'), dot: '#d4af54' },
                      { id: 'blue_navy', label: getTranslation(language, 'wpFamBlueNavy'), dot: '#3b6ea5' },
                      { id: 'pink_purple', label: getTranslation(language, 'wpFamPinkPurple'), dot: '#c988a4' },
                      { id: 'green_sage', label: getTranslation(language, 'wpFamGreenSage'), dot: '#7ea18a' },
                      { id: 'dark_royal', label: getTranslation(language, 'wpFamDarkRoyal'), dot: '#6e1e2b' },
                      { id: 'relief_3d', label: getTranslation(language, 'wpFamRelief3d'), dot: '#f8fafc' },
                    ] as Array<{ id: 'all' | WallpaperColorFamily; label: string; dot: string | null }>
                  ).map((fam) => (
                    <button
                      key={fam.id}
                      type="button"
                      onClick={() => setColorFamilyFilter(fam.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        colorFamilyFilter === fam.id
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/40 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {fam.dot && (
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                          style={{ backgroundColor: fam.dot }}
                        />
                      )}
                      <span>{fam.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stage 17: 7-Category Real Tashkent Flooring Filter Pills + Wet-Room Suitability Tip */}
            {activeCategory === 'flooring' && (
              <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/30 space-y-2 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {(
                    [
                      { id: 'all', label: getTranslation(language, 'floorCatAll'), waterproof: false },
                      { id: 'kafel', label: getTranslation(language, 'floorCatKafel'), waterproof: true },
                      { id: 'laminat', label: getTranslation(language, 'floorCatLaminat'), waterproof: false },
                      { id: 'archa', label: getTranslation(language, 'floorCatArcha'), waterproof: false },
                      { id: 'spc', label: getTranslation(language, 'floorCatSpc'), waterproof: true },
                      { id: 'parket', label: getTranslation(language, 'floorCatParket'), waterproof: false },
                      { id: 'linoleum', label: getTranslation(language, 'floorCatLinoleum'), waterproof: true },
                      { id: 'kovrolin', label: getTranslation(language, 'floorCatKovrolin'), waterproof: false },
                    ] as Array<{ id: 'all' | FlooringCategory; label: string; waterproof: boolean }>
                  ).map((fCat) => (
                    <button
                      key={fCat.id}
                      type="button"
                      onClick={() => setFlooringSubFilter(fCat.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition flex items-center gap-1 cursor-pointer shrink-0 ${
                        flooringSubFilter === fCat.id
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/40 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span>{fCat.label}</span>
                      {fCat.waterproof && (
                        <Droplets className="w-2.5 h-2.5 text-sky-500 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                {/* Smart Wet-Room Suitability Tip (Bathroom / Sanuzel) */}
                {showWetRoomFloorWarning && (
                  <div className="rounded-lg bg-amber-500/12 border border-amber-500/35 px-2.5 py-2 flex items-start gap-2 text-[10px] text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="font-semibold leading-snug">
                        {getTranslation(language, 'wetRoomSuitabilityTip')}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFlooringSubFilter('kafel')}
                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 font-bold text-amber-900 dark:text-amber-100 transition cursor-pointer"
                        >
                          {getTranslation(language, 'floorCatKafel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFlooringSubFilter('spc')}
                          className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 font-bold text-sky-900 dark:text-sky-100 transition cursor-pointer"
                        >
                          {getTranslation(language, 'floorCatSpc')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Stage 18: Interactive 3D Doors (Eshiklar) Control Bar + Type & Color Filters */}
            {activeCategory === 'doors' && (
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-2 shrink-0">
                {/* Selected Door Status, Open/Close Toggle & Handle Finish */}
                {activeDoorOpening && activeDoorModel ? (
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                              activeDoorIsExterior
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            }`}
                          >
                            {activeDoorIsExterior
                              ? getTranslation(language, 'doorBadgeExterior')
                              : getTranslation(language, 'doorBadgeInterior')}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {activeDoorModel.brand}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate mt-0.5">
                          {language === 'ru' ? activeDoorModel.nameRu : activeDoorModel.nameUz}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleDoorOpen(activeDoorOpening.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                          activeDoorIsOpen
                            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25'
                            : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35'
                        }`}
                      >
                        {activeDoorIsOpen ? (
                          <DoorClosed className="w-3.5 h-3.5" />
                        ) : (
                          <DoorOpen className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {activeDoorIsOpen
                            ? getTranslation(language, 'doorToggleClose')
                            : getTranslation(language, 'doorToggleOpen')}
                        </span>
                      </button>
                    </div>

                    {/* Handle Finish Picker (Qora | Oltin | Xrom) */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                        {getTranslation(language, 'doorHandleLabel')}
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'black', label: getTranslation(language, 'doorHandleBlack'), dot: '#18181b' },
                            { id: 'gold', label: getTranslation(language, 'doorHandleGold'), dot: '#d4af37' },
                            { id: 'chrome', label: getTranslation(language, 'doorHandleChrome'), dot: '#cbd5e1' },
                          ] as Array<{ id: DoorHandleFinish; label: string; dot: string }>
                        ).map((hf) => (
                          <button
                            key={hf.id}
                            type="button"
                            onClick={() => {
                              setDoorHandleFinish(activeDoorOpening.id, hf.id);
                              applyDoorHandleFinishToAll(hf.id);
                              showFeedback(`${getTranslation(language, 'doorHandleLabel')} ${hf.label}`, 2000);
                            }}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                              activeDoorHandleFinish === hf.id
                                ? 'bg-cyan-500/15 border-cyan-500/45 text-cyan-700 dark:text-cyan-300'
                                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: hf.dot }}
                            />
                            {hf.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Apply to Single vs All Interior Doors */}
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDoorModel(activeDoorOpening.id, activeDoorModel.id);
                          showFeedback(
                            language === 'uz'
                              ? 'Tanlangan eshikka qo‘llandi!'
                              : 'Применено к выбранной двери!',
                            2200
                          );
                        }}
                        className="py-1 px-2 rounded-lg bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-[10px] font-bold transition truncate cursor-pointer"
                      >
                        {getTranslation(language, 'doorApplySingle')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const count = applyDoorModelToAllInteriorDoors(activeDoorModel.id);
                          showFeedback(
                            language === 'uz'
                              ? `${count} ta ichki eshikka qo‘llandi!`
                              : `Применено к ${count} внутренним дверям!`,
                            2800
                          );
                        }}
                        className="py-1 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[10px] font-bold transition truncate cursor-pointer"
                      >
                        {getTranslation(language, 'doorApplyAllInterior')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                    {getTranslation(language, 'doorNoDoorsInPlan')}
                  </p>
                )}

                {/* Door Type Filter Pills */}
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'all', label: `${getTranslation(language, 'doorTypeAll')} (${DOORS_CATALOG.length})` },
                      { id: 'solid', label: getTranslation(language, 'doorTypeSolid') },
                      { id: 'glazed', label: getTranslation(language, 'doorTypeGlazed') },
                      { id: 'hidden', label: getTranslation(language, 'doorTypeHidden') },
                      { id: 'entrance', label: getTranslation(language, 'doorTypeEntrance') },
                    ] as Array<{ id: 'all' | DoorType; label: string }>
                  ).map((dt) => (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => setDoorTypeFilter(dt.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                        doorTypeFilter === dt.id
                          ? 'bg-cyan-500 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-cyan-500/40'
                      }`}
                    >
                      {dt.label}
                    </button>
                  ))}
                </div>

                {/* Color Filter Dots */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'all', label: getTranslation(language, 'doorColorAll'), swatch: 'conic-gradient(#f8fafc, #d9c8b4, #6b442a, #475569, #18181b)' },
                      { id: 'white', label: getTranslation(language, 'doorColorWhite'), swatch: '#f8fafc' },
                      { id: 'cream', label: getTranslation(language, 'doorColorCream'), swatch: '#ded3c2' },
                      { id: 'walnut', label: getTranslation(language, 'doorColorWalnut'), swatch: '#785032' },
                      { id: 'graphite', label: getTranslation(language, 'doorColorGraphite'), swatch: '#525866' },
                      { id: 'black', label: getTranslation(language, 'doorColorBlack'), swatch: '#1e222b' },
                    ] as Array<{ id: 'all' | DoorColorFamily; label: string; swatch: string }>
                  ).map((cf) => (
                    <button
                      key={cf.id}
                      type="button"
                      onClick={() => setDoorColorFilter(cf.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 border transition cursor-pointer ${
                        doorColorFilter === cf.id
                          ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-700 dark:text-cyan-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                        style={{ background: cf.swatch }}
                      />
                      <span>{cf.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stage 19: Interactive 3D IMZO Windows (Derazalar — 40 Models) Control Bar + Category Filters */}
            {activeCategory === 'windows' && (
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-2 shrink-0">
                {activeWindowOpening && activeWindowModel ? (
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase bg-sky-500/15 text-sky-700 dark:text-sky-300">
                            IMZO · {activeWindowModel.profileMaterial === 'thermal_aluminum' ? 'Termal Alyumin' : 'PVX'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {activeWindowOpening.width.toFixed(1)}×{activeWindowOpening.height.toFixed(1)} m
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate mt-0.5">
                          {language === 'ru' ? activeWindowModel.nameRu : activeWindowModel.nameUz}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleWindowOpen(activeWindowOpening.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                          activeWindowIsOpen
                            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25'
                            : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/35'
                        }`}
                      >
                        <AppWindow className="w-3.5 h-3.5" />
                        <span>
                          {activeWindowIsOpen
                            ? getTranslation(language, 'winToggleClose')
                            : getTranslation(language, 'winToggleOpen')}
                        </span>
                      </button>
                    </div>

                    {/* 5 Frame Colors (Oq, Yog'och, Qora, Kulrang, Bronza) */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                        {getTranslation(language, 'winFrameColorLabel')}
                      </span>
                      <div className="flex items-center gap-1 flex-wrap justify-end">
                        {(Object.keys(WINDOW_FRAME_PALETTE) as WindowFrameColor[]).map((fc) => {
                          const spec = WINDOW_FRAME_PALETTE[fc];
                          return (
                            <button
                              key={fc}
                              type="button"
                              onClick={() => {
                                setWindowFrameColor(activeWindowOpening.id, fc);
                                showFeedback(
                                  `${getTranslation(language, 'winFrameColorLabel')} ${
                                    language === 'ru' ? spec.labelRu : spec.labelUz
                                  }`,
                                  2000
                                );
                              }}
                              title={language === 'ru' ? spec.labelRu : spec.labelUz}
                              className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                                activeWindowFrameColor === fc
                                  ? 'ring-2 ring-cyan-500 scale-110 border-white'
                                  : 'border-slate-300 dark:border-slate-600 hover:scale-105'
                              }`}
                              style={{ backgroundColor: spec.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Apply Single vs All Windows */}
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setWindowModel(activeWindowOpening.id, activeWindowModel.id);
                          showFeedback(
                            language === 'uz'
                              ? 'Tanlangan derazaga qo‘llandi!'
                              : 'Применено к выбранному окну!',
                            2200
                          );
                        }}
                        className="py-1 px-2 rounded-lg bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-[10px] font-bold transition truncate cursor-pointer"
                      >
                        {getTranslation(language, 'winApplySingle')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const count = applyWindowModelToAll(activeWindowModel.id);
                          applyWindowFrameColorToAll(activeWindowFrameColor);
                          showFeedback(
                            language === 'uz'
                              ? `${count} ta derazaga qo‘llandi!`
                              : `Применено к ${count} окнам!`,
                            2800
                          );
                        }}
                        className="py-1 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[10px] font-bold transition truncate cursor-pointer"
                      >
                        {getTranslation(language, 'winApplyAll')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                    {getTranslation(language, 'winNoWindowsInPlan')}
                  </p>
                )}

                {/* 4 Architectural Window Group Filters */}
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'all', label: `${getTranslation(language, 'winCatAll')} (${WINDOWS_CATALOG.length})` },
                      { id: 'standard', label: getTranslation(language, 'winCatStandard') },
                      { id: 'panorama_slide', label: getTranslation(language, 'winCatPanorama') },
                      { id: 'arch_decor', label: getTranslation(language, 'winCatArchDecor') },
                      { id: 'profile_energy', label: getTranslation(language, 'winCatProfileEnergy') },
                    ] as Array<{ id: 'all' | WindowCategory; label: string }>
                  ).map((wc) => (
                    <button
                      key={wc.id}
                      type="button"
                      onClick={() => setWindowCategoryFilter(wc.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                        windowCategoryFilter === wc.id
                          ? 'bg-cyan-500 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-cyan-500/40'
                      }`}
                    >
                      {wc.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stage 20: Independent Per-Room Sculpted 3D Ceilings (Shift — 36 Models) Control Bar */}
            {activeCategory === 'ceiling' && (
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-2 shrink-0">
                {/* LED Color Control Bar (Iliq 3000K | Oq 4500K | Moviy LED | Muz-Oq 6500K | O'chiq) */}
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 space-y-1.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <Lightbulb className="w-3 h-3 text-amber-500" />
                      {getTranslation(language, 'ceilLedLabel')}
                    </span>
                    <span className="text-[9.5px] font-semibold text-cyan-600 dark:text-cyan-400 truncate max-w-[140px]">
                      {language === 'ru'
                        ? activeRoomCeilingModel.nameRu
                        : activeRoomCeilingModel.nameUz}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {(Object.keys(CEILING_LED_PALETTE) as CeilingLedColor[]).map((ledKey) => {
                      const spec = CEILING_LED_PALETTE[ledKey];
                      const isSelected = activeRoomCeilingLedColor === ledKey;
                      return (
                        <button
                          key={ledKey}
                          type="button"
                          onClick={() => {
                            if (activeTargetRoomId) {
                              setRoomCeilingLedColor(activeTargetRoomId, ledKey);
                              showFeedback(
                                `${activeTargetRoom?.name || ''}: LED ${
                                  language === 'ru' ? spec.labelRu : spec.labelUz
                                }`,
                                2000
                              );
                            }
                          }}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                            isSelected
                              ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-700 dark:text-cyan-300 shadow-2xs'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                            style={{
                              backgroundColor: ledKey === 'off' ? '#64748b' : spec.emissive,
                            }}
                          />
                          <span>{language === 'ru' ? spec.labelRu : spec.labelUz}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Photo-Ceiling Uploader */}
                <button
                  type="button"
                  onClick={() => customCeilingPhotoInputRef.current?.click()}
                  className="w-full py-1.5 px-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-dashed border-cyan-500/45 text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{getTranslation(language, 'ceilUploadPhotoBtn')}</span>
                </button>

                {/* 6 Ceiling Category Filter Pills */}
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {(
                    [
                      {
                        id: 'all',
                        label: `${getTranslation(language, 'ceilCatAll')} (${CEILINGS_CATALOG.length})`,
                        waterproof: false,
                      },
                      { id: 'gypsum_3d', label: getTranslation(language, 'ceilCatGypsum3d'), waterproof: false },
                      {
                        id: 'figure_classic',
                        label: getTranslation(language, 'ceilCatFigureClassic'),
                        waterproof: false,
                      },
                      {
                        id: 'track_linear',
                        label: getTranslation(language, 'ceilCatTrackLinear'),
                        waterproof: false,
                      },
                      { id: 'stretch_pvc', label: getTranslation(language, 'ceilCatStretchPvc'), waterproof: true },
                      {
                        id: 'photoprint_sky',
                        label: getTranslation(language, 'ceilCatPhotoprintSky'),
                        waterproof: true,
                      },
                      { id: 'slats_wet', label: getTranslation(language, 'ceilCatSlatsWet'), waterproof: true },
                    ] as Array<{ id: 'all' | CeilingCategory; label: string; waterproof: boolean }>
                  ).map((cc) => (
                    <button
                      key={cc.id}
                      type="button"
                      onClick={() => setCeilingCatFilter(cc.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition flex items-center gap-1 cursor-pointer shrink-0 ${
                        ceilingCatFilter === cc.id
                          ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/40 shadow-2xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span>{cc.label}</span>
                      {cc.waterproof && <Droplets className="w-2.5 h-2.5 text-sky-500 shrink-0" />}
                    </button>
                  ))}
                </div>

                {/* Smart Wet-Room Ceiling Moisture Tip (Bathroom / Sanuzel) */}
                {showWetRoomCeilingWarning && (
                  <div className="rounded-lg bg-amber-500/12 border border-amber-500/35 px-2.5 py-2 flex items-start gap-2 text-[10px] text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="font-semibold leading-snug">
                        {getTranslation(language, 'wetRoomCeilingTip')}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCeilingCatFilter('stretch_pvc')}
                          className="px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 font-bold text-sky-900 dark:text-sky-100 transition cursor-pointer"
                        >
                          {getTranslation(language, 'ceilCatStretchPvc')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCeilingCatFilter('slats_wet')}
                          className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 font-bold text-amber-900 dark:text-amber-100 transition cursor-pointer"
                        >
                          {getTranslation(language, 'ceilCatSlatsWet')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tall, Unobstructed Scrollable Material Cards OR Ceiling/Door/Window Catalog Grids */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {activeCategory === 'ceiling' && (
                <div className="space-y-2">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {getTranslation(language, 'ceilClickHint')}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredCeilings.map((ceil) => {
                      const isCurrentCeil = activeRoomCeilingModel.id === ceil.id;
                      const ceilPriceUsd = ceil.priceUzsPerSqm / Math.max(1, usdToUzsRate);
                      const cName = language === 'ru' ? ceil.nameRu : ceil.nameUz;
                      const cSub = language === 'ru' ? ceil.subtitleRu : ceil.subtitleUz;
                      const cBadge = language === 'ru' ? ceil.badgeRu : ceil.badgeUz;

                      return (
                        <div
                          key={ceil.id}
                          onClick={() => handleApplyCeilingModel(ceil)}
                          className={`group cursor-pointer rounded-xl p-2 border transition-all duration-150 flex flex-col gap-1.5 ${
                            isCurrentCeil
                              ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-500/65 shadow-md shadow-cyan-500/10 ring-1 ring-cyan-500/30'
                              : 'bg-white dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-800/65 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                          }`}
                        >
                          <div className="relative w-full aspect-[16/10] rounded-lg overflow-hidden bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={ceil.thumbnailUrl}
                              alt={cName}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            {cBadge && (
                              <span className="absolute top-1.5 left-1.5 text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-slate-900/75 text-white backdrop-blur-xs">
                                {cBadge}
                              </span>
                            )}
                            {ceil.waterproof && (
                              <span
                                className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 text-[8px] font-bold px-1.5 py-0.5 rounded bg-sky-600/90 text-white backdrop-blur-xs"
                                title={getTranslation(language, 'waterproofBadge')}
                              >
                                <Droplets className="w-2.5 h-2.5" />
                                {getTranslation(language, 'waterproofShort')}
                              </span>
                            )}
                            {isCurrentCeil && (
                              <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-cyan-500 text-white flex items-center justify-center shadow">
                                <Check className="w-3 h-3" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <h4
                              className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight line-clamp-2 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition"
                              title={cName}
                            >
                              {cName}
                            </h4>
                            <p className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate">
                              {cSub}
                            </p>
                            <div className="flex items-center gap-1 pt-0.5">
                              <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">
                                {formatPrice(ceilPriceUsd, currency, language, usdToUzsRate)}
                              </span>
                              <span className="text-[9px] text-slate-400">/ m²</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeCategory === 'windows' && (
                <div className="space-y-2">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {getTranslation(language, 'winClickHint')}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredWindows.map((win) => {
                      const isCurrentWin = activeWindowModel?.id === win.id;
                      const winPriceUsd = win.priceUzsPerSqm / Math.max(1, usdToUzsRate);
                      const wName = language === 'ru' ? win.nameRu : win.nameUz;
                      const wSub = language === 'ru' ? win.subtitleRu : win.subtitleUz;

                      return (
                        <div
                          key={win.id}
                          onClick={() => handleApplyWindowModel(win)}
                          className={`group cursor-pointer rounded-xl p-2 border transition-all duration-150 flex flex-col gap-1.5 ${
                            isCurrentWin
                              ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-500/65 shadow-md shadow-cyan-500/10 ring-1 ring-cyan-500/30'
                              : 'bg-white dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-800/65 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                          }`}
                        >
                          <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={win.thumbnailUrl}
                              alt={wName}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <span className="absolute top-1.5 left-1.5 text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-slate-900/75 text-white backdrop-blur-xs">
                              {win.profileMaterial === 'thermal_aluminum' ? 'Alyumin' : 'PVX'} · {win.glazingLayers}x
                            </span>
                            {isCurrentWin && (
                              <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-cyan-500 text-white flex items-center justify-center shadow">
                                <Check className="w-3 h-3" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <h4
                              className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight line-clamp-1 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition"
                              title={wName}
                            >
                              {wName}
                            </h4>
                            <p className="text-[9.5px] text-slate-500 dark:text-slate-400 truncate">
                              {wSub}
                            </p>
                            <div className="flex items-center gap-1 pt-0.5">
                              <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">
                                {formatPrice(winPriceUsd, currency, language, usdToUzsRate)}
                              </span>
                              <span className="text-[9px] text-slate-400">/ m²</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeCategory === 'doors' && (
                <div className="space-y-2">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {getTranslation(language, 'doorClickHint')}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {filteredDoors.map((door) => {
                      const isCurrentDoor = activeDoorModel?.id === door.id;
                      const doorPriceUsd = door.priceUzs / Math.max(1, usdToUzsRate);
                      const dName = language === 'ru' ? door.nameRu : door.nameUz;
                      const typeBadge =
                        door.doorType === 'glazed'
                          ? getTranslation(language, 'doorTypeGlazed')
                          : door.doorType === 'hidden'
                          ? getTranslation(language, 'doorTypeHidden')
                          : door.doorType === 'entrance'
                          ? getTranslation(language, 'doorTypeEntrance')
                          : null;

                      return (
                        <div
                          key={door.id}
                          onClick={() => handleApplyDoorModel(door)}
                          className={`group cursor-pointer rounded-xl p-2 border transition-all duration-150 flex flex-col gap-1.5 ${
                            isCurrentDoor
                              ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-500/65 shadow-md shadow-cyan-500/10 ring-1 ring-cyan-500/30'
                              : 'bg-white dark:bg-slate-950/60 hover:bg-slate-50 dark:hover:bg-slate-800/65 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                          }`}
                        >
                          <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={door.thumbnailUrl}
                              alt={dName}
                              loading="lazy"
                              className="w-full h-full object-contain p-1 group-hover:scale-[1.03] transition-transform duration-200"
                            />
                            <span className="absolute top-1.5 left-1.5 text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-slate-900/75 text-white backdrop-blur-xs">
                              {door.brand}
                            </span>
                            {typeBadge && (
                              <span
                                className={`absolute bottom-1.5 left-1.5 text-[8.5px] font-bold px-1.5 py-0.5 rounded backdrop-blur-xs ${
                                  door.doorType === 'hidden'
                                    ? 'bg-violet-600/90 text-white'
                                    : door.doorType === 'glazed'
                                    ? 'bg-sky-600/90 text-white'
                                    : 'bg-amber-600/90 text-white'
                                }`}
                              >
                                {typeBadge}
                              </span>
                            )}
                            {isCurrentDoor && (
                              <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-cyan-500 text-white flex items-center justify-center shadow">
                                <Check className="w-3 h-3" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <h4
                              className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight line-clamp-2 group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition"
                              title={dName}
                            >
                              {dName}
                            </h4>
                            <div className="text-[9.5px] text-slate-500 dark:text-slate-400 font-mono">
                              {formatDoorSizeMm(door)}
                            </div>
                            <div className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400 pt-0.5">
                              {formatPrice(doorPriceUsd, currency, language, usdToUzsRate)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeCategory !== 'doors' &&
                activeCategory !== 'windows' &&
                activeCategory !== 'ceiling' &&
                categoryMaterials.map((item) => {
                const isCurrent = currentActiveMaterialId === item.id;
                const displayName = materialNames[item.id]?.[language] || item.name;
                const thumbUrl = item.previewUrl || item.diffuseUrl;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectMaterial(item)}
                    className={`group cursor-pointer rounded-xl p-3 border transition-all duration-150 space-y-2 ${
                      isCurrent
                        ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-500/60 shadow-md shadow-cyan-500/10'
                        : 'bg-white dark:bg-slate-950/55 hover:bg-slate-50 dark:hover:bg-slate-800/60 border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-13 h-13 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-inner shrink-0 relative overflow-hidden"
                        style={{ backgroundColor: item.color }}
                      >
                        {thumbUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={resolveRenderableTextureUrl(thumbUrl)}
                            alt={displayName}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          item.secondaryColor && (
                            <div
                              className="absolute inset-0 opacity-45"
                              style={{
                                backgroundImage:
                                  item.pattern === 'stripes'
                                    ? `repeating-linear-gradient(90deg, ${item.secondaryColor}, ${item.secondaryColor} 4px, transparent 4px, transparent 8px)`
                                    : item.pattern === 'brick'
                                    ? `repeating-linear-gradient(0deg, ${item.secondaryColor}, ${item.secondaryColor} 2px, transparent 2px, transparent 8px)`
                                    : item.pattern === 'wood_planks'
                                    ? `repeating-linear-gradient(0deg, ${item.secondaryColor}, ${item.secondaryColor} 3px, transparent 3px, transparent 12px)`
                                    : item.pattern === 'herringbone' || item.pattern === 'chevron_wood'
                                    ? `repeating-linear-gradient(45deg, ${item.secondaryColor}, ${item.secondaryColor} 4px, transparent 4px, transparent 10px)`
                                    : `radial-gradient(circle, ${item.secondaryColor} 22%, transparent 22%)`,
                                backgroundSize: '12px 12px',
                              }}
                            />
                          )
                        )}

                        {isCurrent && (
                          <div className="absolute inset-0 bg-cyan-500/25 flex items-center justify-center text-cyan-800 dark:text-white">
                            <Check className="w-5 h-5 drop-shadow" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-600 dark:group-hover:text-cyan-300 transition">
                            {displayName}
                          </h4>
                          {item.isCustom && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeCustomMaterial(item.id);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition shrink-0"
                              title={getTranslation(language, 'deleteItem')}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.description || `${item.pattern || 'solid'} finish`}
                        </p>
                        {item.category === 'flooring' && (item.thicknessMm || item.dimensionsLabel || item.waterproof) && (
                          <div className="flex items-center flex-wrap gap-1 mt-1">
                            {item.thicknessMm && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                                {item.thicknessMm}mm{item.wearClass ? ` · ${item.wearClass}` : ''}
                              </span>
                            )}
                            {item.dimensionsLabel && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                {item.dimensionsLabel}
                              </span>
                            )}
                            {item.waterproof && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30"
                                title={getTranslation(language, 'waterproofBadge')}
                              >
                                <Droplets className="w-2.5 h-2.5" />
                                {getTranslation(language, 'waterproofShort')}
                              </span>
                            )}
                          </div>
                        )}
                        {item.category === 'wallpanel' && (item.brand || item.thicknessMm) && (
                          <div className="flex items-center flex-wrap gap-1 mt-1">
                            {item.brand && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                                {item.brand}
                              </span>
                            )}
                            {item.thicknessMm && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                                {item.thicknessMm} mm
                              </span>
                            )}
                            {item.dimensionsLabel && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                {item.dimensionsLabel}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-bold">
                            {formatPrice(item.pricePerUnit, currency, language, usdToUzsRate)}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            / {item.category === 'wallpanel' ? (language === 'ru' ? 'шт' : 'dona') : item.unit}
                          </span>
                          {item.isCustom && (
                            <span className="ml-auto text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                              PBR
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Inline Tiling Scale Slider for Custom / CC0 PBR Textures */}
                    {item.isCustom && (
                      <div
                        className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-semibold shrink-0">
                          {getTranslation(language, 'customTileScaleLabel')}:
                        </span>
                        <input
                          type="range"
                          min={0.3}
                          max={2.5}
                          step={0.1}
                          value={item.tileSizeMeters}
                          onChange={(e) =>
                            updateCustomMaterialTileSize(item.id, parseFloat(e.target.value))
                          }
                          className="flex-1 accent-cyan-500 h-1.5 cursor-pointer"
                        />
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300 w-9 text-right">
                          {item.tileSizeMeters.toFixed(1)}m
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: USLUB & RANGLAR (Dedicated Color Palettes & Styles)   */}
        {/* ============================================================ */}
        {activeTab === 'themes' && (
          <div className="flex-1 flex flex-col overflow-hidden animate-in fade-in duration-150">
            {/* Clean Sub-Switcher: Ranglar to‘plami | Tayyor uslublar */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 shrink-0 space-y-2.5">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 gap-1">
                <button
                  type="button"
                  onClick={() => setThemesSubTab('palettes')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    themesSubTab === 'palettes'
                      ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{getTranslation(language, 'subTabColorPalettes')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setThemesSubTab('styles')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    themesSubTab === 'styles'
                      ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{getTranslation(language, 'subTabDesignStyles')}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {themesSubTab === 'palettes'
                  ? getTranslation(language, 'recommendedColorsTitle')
                  : getTranslation(language, 'designPresetsSubtitle')}
              </p>

              {/* Room Category Filter Pills (shown only in Tayyor uslublar view) */}
              {themesSubTab === 'styles' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      { id: 'all', label: getTranslation(language, 'filterAll') },
                      { id: 'living', label: getTranslation(language, 'furnitureLiving') },
                      { id: 'bedroom', label: getTranslation(language, 'furnitureBedroom') },
                      { id: 'kitchen', label: getTranslation(language, 'furnitureKitchen') },
                      { id: 'bathroom', label: getTranslation(language, 'filterBathroom') },
                    ] as Array<{ id: RoomFilterCategory; label: string }>
                  ).map((rf) => (
                    <button
                      key={rf.id}
                      type="button"
                      onClick={() => setRoomFilter(rf.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap transition cursor-pointer ${
                        roomFilter === rf.id
                          ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/40'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {rf.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sub-View A: Full-Height Recommended 5-Color Harmonies */}
            {themesSubTab === 'palettes' && (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                {COLOR_PALETTES.map((pal) => {
                  const isActive = !pal.isSurprise && activePaletteId === pal.id;
                  const palName = language === 'ru' ? pal.nameRu : pal.nameUz;
                  const palThumb = getPaletteRoomPreview(pal);

                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => {
                        const applied = applyDesignTheme({ paletteId: pal.id });
                        const resolvedPal = getColorPaletteById(applied.appliedPaletteId);
                        const resolvedName =
                          language === 'ru' ? resolvedPal.nameRu : resolvedPal.nameUz;
                        showFeedback(
                          `${resolvedName} ${
                            language === 'uz' ? 'palitrasi qo‘llandi!' : 'палитра применена!'
                          }`
                        );
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer group ${
                        isActive
                          ? 'border-cyan-500 bg-cyan-500/10 ring-1 ring-cyan-500/40 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-cyan-500/50 hover:bg-slate-50 dark:hover:bg-slate-900'
                      }`}
                    >
                      {/* Crisp Tinted Room Interior Preview Thumbnail */}
                      <div className="relative w-20 h-13 rounded-lg overflow-hidden border border-black/10 dark:border-white/10 shrink-0 bg-slate-100 dark:bg-slate-950">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={palThumb}
                          alt={palName}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {pal.isSurprise && (
                          <span className="absolute inset-0 bg-slate-950/35 flex items-center justify-center">
                            <Shuffle className="w-4 h-4 text-amber-300" />
                          </span>
                        )}
                      </div>

                      {/* Title & 5-Segment Harmonious Color Bar */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-700 dark:group-hover:text-cyan-300 transition">
                            {palName}
                          </span>
                          {isActive && (
                            <span className="w-4.5 h-4.5 rounded-full bg-cyan-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="h-3 w-full rounded-md overflow-hidden flex border border-black/10 dark:border-white/10 shadow-inner">
                          {pal.colors.map((hex, idx) => (
                            <span
                              key={idx}
                              className="flex-1 h-full"
                              style={{ backgroundColor: hex }}
                              title={`${swatchRoles[idx] || ''}: ${hex}`}
                            />
                          ))}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Sub-View B: Full-Height 12 Curated Interior Design Styles */}
            {themesSubTab === 'styles' && (
              <div className="flex-1 overflow-y-auto p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  {DESIGN_STYLES.filter(
                    (st) => roomFilter === 'all' || st.roomTags.includes(roomFilter)
                  ).map((style) => {
                    const isActive = activeStyleId === style.id;
                    const styleName = language === 'ru' ? style.nameRu : style.nameUz;
                    const styleDesc = language === 'ru' ? style.shortDescRu : style.shortDescUz;
                    const previewSrc = getStyleRoomPreview(style);

                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          applyDesignTheme({ styleId: style.id });
                          showFeedback(
                            `${styleName} ${
                              language === 'uz'
                                ? 'butun uyga qo‘llandi!'
                                : 'применен ко всему дому!'
                            }`
                          );
                        }}
                        className={`rounded-xl border text-left transition overflow-hidden flex flex-col group cursor-pointer ${
                          isActive
                            ? 'border-indigo-500 ring-1 ring-indigo-500/50 bg-indigo-500/10 shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-indigo-500/50'
                        }`}
                      >
                        {/* Crisp Interior Room Preview Thumbnail */}
                        <div className="relative w-full aspect-[5/3] bg-slate-100 dark:bg-slate-950 overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewSrc}
                            alt={styleName}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute bottom-1.5 left-1.5 flex items-center -space-x-1 bg-white/90 dark:bg-slate-900/90 px-1.5 py-0.5 rounded-full shadow-xs">
                            {style.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="w-2.5 h-2.5 rounded-full border border-white dark:border-slate-800"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          {isActive && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center shadow">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        <div className="p-2.5 space-y-0.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300 block line-clamp-1">
                            {styleName}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                            {styleDesc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: FURNITURE & CURTAINS STUDIO                           */}
        {/* ============================================================ */}
        {activeTab === 'furniture' && (
          <div className="flex-1 flex flex-col overflow-hidden animate-in fade-in duration-150">
            {/* Custom .GLB Upload + Online CC0 3D Models Browser */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/90 dark:bg-slate-950/60 shrink-0 space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2 px-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-dashed border-amber-500/40 text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer truncate"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{getTranslation(language, 'uploadGlb')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOnlineBrowserMode('models');
                    setIsOnlineBrowserOpen(true);
                  }}
                  className="py-2 px-2.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 text-[11px] font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
                  title={getTranslation(language, 'openOnlineLibraryBtn')}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{getTranslation(language, 'openOnlineModelsShort')}</span>
                </button>
              </div>

              {!selectedFurniture && (
                <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                  {getTranslation(language, 'selectFurnitureSlimHint')}
                </p>
              )}
            </div>

            {/* Selected Furniture Item Inspector */}
            {selectedFurniture && (
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/80 shrink-0 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 truncate">
                    <Armchair className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="font-bold text-slate-900 dark:text-white text-xs truncate">
                      {selectedFurniture.name}
                    </span>
                  </div>
                  <span className="font-mono text-amber-600 dark:text-amber-400 text-xs font-bold shrink-0">
                    {formatPrice(selectedFurniture.price, currency, language, usdToUzsRate)}
                  </span>
                </div>

                {/* Quick Rotate Controls */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {getTranslation(language, 'rotateItem')}
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '-45°', val: -Math.PI / 4 },
                      { label: '+45°', val: Math.PI / 4 },
                      { label: '+90°', val: Math.PI / 2 },
                      { label: '180°', val: Math.PI },
                    ].map((btn, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          updateFurniture(selectedFurniture.id, {
                            rotationY: (selectedFurniture.rotationY + btn.val) % (Math.PI * 2),
                          })
                        }
                        className="py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 flex items-center justify-center gap-1 transition shadow-2xs cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3 text-amber-500" />
                        <span>{btn.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color / Fabric Tint Palette */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {getTranslation(language, 'customTint')}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {fabricColorPresets.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => updateFurniture(selectedFurniture.id, { color: col })}
                        className={`w-6.5 h-6.5 rounded-lg border transition cursor-pointer ${
                          selectedFurniture.color === col
                            ? 'ring-2 ring-amber-500 border-white scale-110'
                            : 'border-slate-300 dark:border-slate-700/80 hover:scale-105'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>
                </div>

                {/* Duplicate & Delete Buttons + Stage 19 Cabinet Open/LED Controls */}
                {(() => {
                  const selCat = getFurnitureCatalogItem(selectedFurniture.catalogId);
                  if (!selCat.cabinetConfig) return null;
                  const isOpenCab = Boolean(selectedFurniture.doorsOpen3D);
                  const isLedCab =
                    selectedFurniture.ledOn3D ?? Boolean(selCat.cabinetConfig.hasLedBacklight);
                  return (
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateFurniture(selectedFurniture.id, { doorsOpen3D: !isOpenCab })
                        }
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                          isOpenCab
                            ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                            : 'bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/35'
                        }`}
                      >
                        {isOpenCab ? (
                          <DoorClosed className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {isOpenCab
                            ? getTranslation(language, 'cabDoorsClose')
                            : getTranslation(language, 'cabDoorsOpen')}
                        </span>
                      </button>
                      {selCat.cabinetConfig.hasLedBacklight && (
                        <button
                          type="button"
                          onClick={() =>
                            updateFurniture(selectedFurniture.id, { ledOn3D: !isLedCab })
                          }
                          className={`py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                            isLedCab
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/45'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {isLedCab
                              ? getTranslation(language, 'cabLedOn')
                              : getTranslation(language, 'cabLedOff')}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })()}

                <div className="flex gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => duplicateFurniture(selectedFurniture.id)}
                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    <span>{getTranslation(language, 'duplicate')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => removeFurniture(selectedFurniture.id)}
                    className="py-1.5 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    title={getTranslation(language, 'deleteItem')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{getTranslation(language, 'deleteItem')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Furniture Category Pills */}
            <div className="flex px-3.5 py-2.5 gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-950/30 shrink-0">
              {furnitureCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFurnitureCategory(cat.id)}
                  className={`px-3 py-1.5 text-[11px] font-bold rounded-xl shrink-0 transition cursor-pointer ${
                    furnitureCategory === cat.id
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 border border-transparent hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Catalog List with "+ Place" Buttons (Real Photo Thumbnails for Shkaflar & Stenkalar) */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {filteredFurniture.map((item) => {
                const displayName =
                  (language === 'ru' ? item.nameRu : item.nameUz) ||
                  furnitureNames[item.id]?.[language] ||
                  item.name;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl p-2.5 bg-white dark:bg-slate-950/55 hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-slate-200 dark:border-slate-800/80 transition-all flex items-center justify-between gap-2.5 group shadow-2xs"
                  >
                    {item.thumbnailUrl && (
                      <div className="w-16 h-13 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.thumbnailUrl}
                          alt={displayName}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-amber-600 dark:group-hover:text-amber-300 transition">
                          {displayName}
                        </h4>
                        {item.mountType === 'ceiling' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                            {language === 'uz' ? 'Shiftga' : 'Потолок'}
                          </span>
                        )}
                        {item.mountType === 'wall' && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 shrink-0">
                            {language === 'uz' ? 'Devorga' : 'Стена'}
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-400 mt-0.5 truncate">
                        {item.brand ? `${item.brand} · ` : ''}
                        {item.dimensionsLabel ||
                          `${item.dimensions.width}m × ${item.dimensions.depth}m (H: ${item.dimensions.height}m)`}
                      </p>
                      <span className="text-xs font-mono text-amber-600 dark:text-amber-400 font-bold block mt-0.5">
                        {formatPrice(item.price, currency, language, usdToUzsRate)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePlaceFurniture(item)}
                      className="py-1.5 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 border border-amber-500/40 text-[11px] font-bold flex items-center gap-1 transition shadow-xs shrink-0 cursor-pointer"
                      title={getTranslation(language, 'placeItem')}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{getTranslation(language, 'placeItem')}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
