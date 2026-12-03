'use client';

import React, { useState } from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTranslation, furnitureNames } from '@/lib/i18n';
import { StudioMenuDrawer } from './StudioMenuDrawer';
import {
  Footprints,
  Box,
  Layers,
  Calculator,
  Compass,
  Sparkles,
  Menu,
  ChevronDown,
  RotateCcw,
  RotateCw,
  Copy,
  Trash2,
  Move,
  X,
} from 'lucide-react';

interface Viewer3DHUDProps {
  onResetCamera: () => void;
  onOpenPhotorealRender: () => void;
  onQuickSnapshotPng: () => Promise<boolean>;
  isCapturingSnapshot?: boolean;
}

export const Viewer3DHUD: React.FC<Viewer3DHUDProps> = ({
  onResetCamera,
  onOpenPhotorealRender,
  onQuickSnapshotPng,
  isCapturingSnapshot = false,
}) => {
  const {
    rooms,
    walls,
    furniture,
    selected3DTarget,
    view3dSettings,
    setCameraMode3D,
    setFocusedRoomId,
    setCurrentMode,
    setSelected3DTarget,
    updateFurniture,
    duplicateFurniture,
    removeFurniture,
  } = useFloorplanStore();

  const { language } = usePreferencesStore();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isOrbit = view3dSettings.cameraMode === 'orbit';
  const selectedFurniture =
    selected3DTarget?.type === 'furniture' && selected3DTarget.id
      ? furniture.find((f) => f.id === selected3DTarget.id) || null
      : null;

  const rotateSelectedBy = (deltaDeg: number) => {
    if (!selectedFurniture) return;
    const step15 = Math.PI / 12;
    const deltaRad = (deltaDeg * Math.PI) / 180;
    let nextRot = Math.round((selectedFurniture.rotationY + deltaRad) / step15) * step15;
    nextRot = ((nextRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    updateFurniture(selectedFurniture.id, { rotationY: Number(nextRot.toFixed(4)) });
  };

  return (
    <>
      {/* Categorized "Menyu va Sozlamalar" Drawer */}
      <StudioMenuDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        onResetCamera={onResetCamera}
        onQuickSnapshotPng={onQuickSnapshotPng}
        isCapturingSnapshot={isCapturingSnapshot}
      />

      {/* Floating Quick-Action Pill for Selected 3D Furniture */}
      {selectedFurniture && !isMenuOpen && (
        <div className="absolute inset-x-0 bottom-20 pointer-events-none z-30 flex justify-center px-3 select-none animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="pointer-events-auto bg-white/95 dark:bg-slate-950/92 backdrop-blur-xl border border-cyan-500/40 px-3 py-1.5 rounded-2xl shadow-2xl flex flex-wrap items-center justify-center gap-2 max-w-[calc(100%-1.5rem)]">
            {/* Item Title + Drag Hint */}
            <div className="flex items-center gap-1.5 pr-1.5 border-r border-slate-200 dark:border-slate-800">
              <Move className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-white max-w-[130px] truncate">
                {furnitureNames[selectedFurniture.catalogId]?.[language] || selectedFurniture.name}
              </span>
            </div>

            {/* 1. Rotate (-45° / +45°) */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => rotateSelectedBy(-45)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                title={getTranslation(language, 'furnActionRotateLeft')}
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-500" />
                <span>-45°</span>
              </button>
              <button
                type="button"
                onClick={() => rotateSelectedBy(45)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                title={getTranslation(language, 'furnActionRotateRight')}
              >
                <RotateCw className="w-3.5 h-3.5 text-cyan-500" />
                <span>+45°</span>
              </button>
            </div>

            {/* 2. Continuous Free Scale Slider (40% – 250%) */}
            <div
              className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-800"
              title={getTranslation(language, 'furnActionScale')}
            >
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                {getTranslation(language, 'furnScaleLabel')}
              </span>
              <input
                type="range"
                min={0.4}
                max={2.5}
                step={0.05}
                value={Math.max(0.4, Math.min(2.5, selectedFurniture.scale))}
                onChange={(e) =>
                  updateFurniture(selectedFurniture.id, {
                    scale: Number(parseFloat(e.target.value).toFixed(2)),
                  })
                }
                className="w-20 sm:w-24 h-1.5 rounded-lg appearance-none cursor-pointer accent-cyan-500 bg-slate-300 dark:bg-slate-700"
              />
              <button
                type="button"
                onClick={() => updateFurniture(selectedFurniture.id, { scale: 1.0 })}
                className="text-[11px] font-mono font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 px-1.5 py-0.5 rounded-md min-w-[42px] text-center transition cursor-pointer"
                title={getTranslation(language, 'furnScaleResetHint')}
              >
                {Math.round(selectedFurniture.scale * 100)}%
              </button>
            </div>

            {/* 3. Duplicate (+0.6m) */}
            <button
              type="button"
              onClick={() => duplicateFurniture(selectedFurniture.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/35 transition cursor-pointer"
              title={getTranslation(language, 'duplicate')}
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{getTranslation(language, 'duplicate')}</span>
            </button>

            {/* 4. Delete */}
            <button
              type="button"
              onClick={() => removeFurniture(selectedFurniture.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/35 transition cursor-pointer"
              title={getTranslation(language, 'deleteItem')}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{getTranslation(language, 'deleteItem')}</span>
            </button>

            {/* Deselect */}
            <button
              type="button"
              onClick={() => setSelected3DTarget(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="ESC"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Single-Row Clean Minimalist Bottom Dock (Strictly scoped inside 3D canvas flex container) */}
      <div className="absolute inset-x-0 bottom-4 pointer-events-none z-30 flex justify-center px-3 select-none">
        <div className="pointer-events-auto bg-white/92 dark:bg-slate-950/88 backdrop-blur-xl border border-slate-200 dark:border-white/12 px-2 py-1.5 rounded-2xl shadow-2xl flex items-center gap-1.5 sm:gap-2 max-w-[calc(100%-1.5rem)] overflow-x-auto">
          {/* 1. Camera Mode Toggle: Orbit vs Walkthrough */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setCameraMode3D('orbit')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                isOrbit
                  ? 'bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title={getTranslation(language, 'orbitView')}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline whitespace-nowrap">
                {getTranslation(language, 'orbitView')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCameraMode3D('walkthrough')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                !isOrbit
                  ? 'bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
              title={getTranslation(language, 'walkthroughView')}
            >
              <Footprints className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline whitespace-nowrap">
                {getTranslation(language, 'walkthroughView')}
              </span>
            </button>
          </div>

          {/* 2. Inline Compact Room Quick-Jump Dropdown */}
          {rooms.length > 0 && (
            <div className="relative flex items-center shrink-0">
              <Compass className="w-3.5 h-3.5 text-cyan-500 absolute left-2.5 pointer-events-none" />
              <select
                value={view3dSettings.focusedRoomId || ''}
                onChange={(e) => setFocusedRoomId(e.target.value || null)}
                aria-label={getTranslation(language, 'roomJumpAll')}
                className="appearance-none bg-slate-100 dark:bg-slate-900 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-7 py-1.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500 transition cursor-pointer max-w-[148px] sm:max-w-[175px] truncate"
              >
                <option value="">{getTranslation(language, 'roomJumpAll')}</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none" />
            </div>
          )}

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

          {/* 3. Primary Hero CTA: Photorealistic AI Interior Render */}
          <button
            type="button"
            onClick={onOpenPhotorealRender}
            disabled={isCapturingSnapshot || walls.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:via-orange-400 hover:to-rose-400 text-white shadow-md shadow-orange-500/25 ring-1 ring-amber-300/40 transition hover:scale-[1.02] cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
            title={getTranslation(language, 'photorealRenderTooltip')}
          >
            <Sparkles
              className={`w-3.5 h-3.5 text-amber-100 shrink-0 ${
                isCapturingSnapshot ? 'animate-spin' : 'animate-pulse'
              }`}
            />
            <span>{getTranslation(language, 'photorealRenderBtn')}</span>
          </button>

          {/* 4. Studio Menu & Settings Button */}
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 whitespace-nowrap ${
              isMenuOpen
                ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/50 shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800'
            }`}
            title={getTranslation(language, 'studioMenuBtn')}
          >
            <Menu className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
            <span className="hidden lg:inline">{getTranslation(language, 'studioMenuBtn')}</span>
            <span className="lg:hidden">{getTranslation(language, 'studioMenuShort')}</span>
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

          {/* 5. Navigation: Back to 2D & Proceed to Estimator */}
          <button
            type="button"
            onClick={() => setCurrentMode('2d')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-slate-200 dark:border-slate-800 transition cursor-pointer shrink-0 whitespace-nowrap"
            title={getTranslation(language, 'backTo2D')}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{getTranslation(language, 'backTo2D')}</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentMode('estimator')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-700/20 transition cursor-pointer shrink-0 whitespace-nowrap"
            title={getTranslation(language, 'proceedToEstimate')}
          >
            <Calculator className="w-3.5 h-3.5 text-white shrink-0" />
            <span className="hidden sm:inline">{getTranslation(language, 'proceedToEstimate')}</span>
          </button>
        </div>
      </div>
    </>
  );
};
