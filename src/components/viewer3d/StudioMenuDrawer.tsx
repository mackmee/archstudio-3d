'use client';

import React, { useEffect, useState } from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTranslation } from '@/lib/i18n';
import { autoFurnishFloorplan } from '@/lib/autoFurnish';
import {
  X,
  Camera,
  Sparkles,
  Zap,
  RotateCcw,
  Sun,
  Sunset,
  Sunrise,
  Moon,
  Aperture,
  Scan,
  Scissors,
  Eye,
  Tag,
  Armchair,
  Download,
  Keyboard,
  SlidersHorizontal,
  CheckCircle2,
} from 'lucide-react';

interface StudioMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onResetCamera: () => void;
  onQuickSnapshotPng: () => Promise<boolean>;
  isCapturingSnapshot?: boolean;
}

interface ToggleRowProps {
  icon: React.ReactNode;
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  icon,
  label,
  description,
  checked,
  onChange,
}) => (
  <button
    type="button"
    onClick={onChange}
    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-slate-200/80 dark:border-slate-800 transition text-left cursor-pointer"
  >
    <div className="flex items-center gap-2.5 min-w-0">
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0">
        <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
          {label}
        </span>
        {description && (
          <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
            {description}
          </span>
        )}
      </div>
    </div>
    <span
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

export const StudioMenuDrawer: React.FC<StudioMenuDrawerProps> = ({
  isOpen,
  onClose,
  onResetCamera,
  onQuickSnapshotPng,
  isCapturingSnapshot = false,
}) => {
  const {
    rooms,
    walls,
    openings,
    furniture,
    view3dSettings,
    setCameraFov,
    toggleAutoHideBlockingWalls,
    toggleCutawayMode,
    toggleCeiling3D,
    toggleRoomLabels3D,
    setBackdropMode,
    setView3dSettings,
    setTimeOfDay,
    setIs3DEntryModalOpen,
  } = useFloorplanStore();

  const { language } = usePreferencesStore();
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Close drawer on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentFov = view3dSettings.cameraFov ?? 65;
  const currentTime = view3dSettings.timeOfDay ?? 13.0;

  const showToast = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback(null), 2800);
  };

  const handleAutoFurnish = () => {
    if (rooms.length === 0) return;
    const res = autoFurnishFloorplan(rooms, walls, furniture, openings);
    if (res.addedCount > 0) {
      useFloorplanStore.setState({ furniture: res.newFurniture });
      showToast(
        language === 'ru'
          ? `Добавлено предметов мебели: ${res.addedCount}`
          : `${res.addedCount} ta mebel avtomatik joylashtirildi!`
      );
    } else {
      showToast(
        language === 'ru'
          ? 'Во всех комнатах уже есть мебель'
          : 'Barcha xonalarda mebel mavjud'
      );
    }
  };

  const handleSnapshot = async () => {
    const ok = await onQuickSnapshotPng();
    if (ok) {
      showToast(getTranslation(language, 'menuSnapshotSaved'));
    }
  };

  const timeShortcuts = [
    {
      time: 6.5,
      label: getTranslation(language, 'timeShortMorning'),
      icon: Sunrise,
      activeStyle: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
    },
    {
      time: 13.0,
      label: getTranslation(language, 'timeShortNoon'),
      icon: Sun,
      activeStyle: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40',
    },
    {
      time: 18.75,
      label: getTranslation(language, 'timeShortSunset'),
      icon: Sunset,
      activeStyle: 'bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/40',
    },
    {
      time: 22.0,
      label: getTranslation(language, 'timeShortNight'),
      icon: Moon,
      activeStyle: 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
    },
  ];

  const shortcuts = [
    { key: getTranslation(language, 'ctrlLeftClick'), desc: getTranslation(language, 'ctrlLeftClickDesc') },
    { key: getTranslation(language, 'ctrlRightClick'), desc: getTranslation(language, 'ctrlRightClickDesc') },
    { key: getTranslation(language, 'ctrlWheel'), desc: getTranslation(language, 'ctrlWheelDesc') },
    { key: getTranslation(language, 'ctrlWasd'), desc: getTranslation(language, 'ctrlWasdDesc') },
    { key: getTranslation(language, 'ctrlShift'), desc: getTranslation(language, 'ctrlShiftDesc') },
    { key: getTranslation(language, 'ctrlEsc'), desc: getTranslation(language, 'ctrlEscDesc') },
  ];

  return (
    <>
      {/* Subtle Transparent Click-Outside Backdrop (Scoped to 3D Canvas Container) */}
      <div
        className="absolute inset-0 z-30"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Categorized Glassmorphic Studio Menu Popover */}
      <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-40 w-[min(calc(100%-1.5rem),440px)] max-h-[74vh] flex flex-col rounded-2xl bg-white/95 dark:bg-slate-950/92 backdrop-blur-2xl border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200 select-none">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-sm">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white tracking-wide">
                {getTranslation(language, 'studioMenuBtn')}
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {getTranslation(language, 'studioMenuSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Action Feedback Banner */}
        {actionFeedback && (
          <div className="px-4 py-2 bg-emerald-500/15 border-b border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>{actionFeedback}</span>
          </div>
        )}

        {/* Scrollable Categorized Sections */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* ===================================================== */}
          {/* SECTION 1: VIEW & CAMERA */}
          {/* ===================================================== */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              <Camera className="w-3.5 h-3.5" />
              <span>{getTranslation(language, 'menuSectionCamera')}</span>
            </div>

            {/* FOV Continuous Slider + Presets */}
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {getTranslation(language, 'fovSliderLabel')}
                </span>
                <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">
                  {currentFov}°
                </span>
              </div>
              <input
                type="range"
                min="45"
                max="85"
                step="1"
                value={currentFov}
                onChange={(e) => setCameraFov(parseInt(e.target.value, 10))}
                className="w-full h-1.5 rounded-lg accent-cyan-500 cursor-pointer"
              />
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setCameraFov(55)}
                  className={`py-1 px-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    currentFov === 55
                      ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40'
                      : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {getTranslation(language, 'fovPresetStandard')}
                </button>
                <button
                  type="button"
                  onClick={() => setCameraFov(72)}
                  className={`py-1 px-2 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    currentFov === 72
                      ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40'
                      : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {getTranslation(language, 'fovPresetWide')}
                </button>
              </div>
            </div>

            {/* Camera & Visibility Toggles */}
            <div className="space-y-1.5">
              <ToggleRow
                icon={<Scan className="w-4 h-4 text-teal-500" />}
                label={getTranslation(language, 'autoHideWalls')}
                checked={view3dSettings.autoHideBlockingWalls}
                onChange={toggleAutoHideBlockingWalls}
              />
              <ToggleRow
                icon={<Scissors className="w-4 h-4 text-amber-500" />}
                label={getTranslation(language, 'cutawayToggle')}
                checked={view3dSettings.cutawayMode}
                onChange={toggleCutawayMode}
              />
              <ToggleRow
                icon={<Eye className="w-4 h-4 text-indigo-500" />}
                label={getTranslation(language, 'ceilingToggle')}
                checked={view3dSettings.showCeiling}
                onChange={toggleCeiling3D}
              />
              <ToggleRow
                icon={<Tag className="w-4 h-4 text-emerald-500" />}
                label={getTranslation(language, 'menuRoomLabels3D')}
                checked={view3dSettings.showRoomLabels}
                onChange={toggleRoomLabels3D}
              />
            </div>

            {/* Reset Camera Button */}
            <button
              type="button"
              onClick={() => {
                onResetCamera();
                onClose();
              }}
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
              <span>{getTranslation(language, 'menuResetCameraFull')}</span>
            </button>
          </section>

          <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

          {/* ===================================================== */}
          {/* SECTION 2: GRAPHICS & LIGHTING */}
          {/* ===================================================== */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{getTranslation(language, 'menuSectionGraphics')}</span>
            </div>

            {/* 3-Way Studio Backdrop Switcher (Osmon | Yorug‘ Studiya | Qorong‘u Studiya) */}
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <Aperture className="w-3.5 h-3.5 text-amber-500" />
                <span>{getTranslation(language, 'backdropLabel')}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: 'sky',
                      label: getTranslation(language, 'backdropSky'),
                      activeStyle: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40',
                    },
                    {
                      id: 'light_studio',
                      label: getTranslation(language, 'backdropLightStudio'),
                      activeStyle:
                        'bg-slate-200 text-slate-900 dark:bg-slate-200 dark:text-slate-950 border-slate-400',
                    },
                    {
                      id: 'dark_studio',
                      label: getTranslation(language, 'backdropDarkStudio'),
                      activeStyle:
                        'bg-slate-900 text-amber-300 border-amber-500/50',
                    },
                  ] as const
                ).map((opt) => {
                  const activeMode =
                    view3dSettings.backdropMode ||
                    (view3dSettings.darkStudioMode ? 'dark_studio' : 'sky');
                  const isSelected = activeMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBackdropMode(opt.id)}
                      className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer truncate ${
                        isSelected
                          ? `${opt.activeStyle} shadow-xs`
                          : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Graphics Quality Segmented Toggle (High SSAO+Bloom vs Fast 60 FPS) */}
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                {getTranslation(language, 'menuGraphicsQuality')}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setView3dSettings({ highQualityPostProcessing: true })}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    view3dSettings.highQualityPostProcessing
                      ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40 shadow-xs'
                      : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{getTranslation(language, 'menuQualityHigh')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView3dSettings({ highQualityPostProcessing: false })}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    !view3dSettings.highQualityPostProcessing
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 shadow-xs'
                      : 'bg-white dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{getTranslation(language, 'menuQualityFast')}</span>
                </button>
              </div>
            </div>

            {/* Quick Time-of-Day Shortcuts */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 px-0.5">
                {getTranslation(language, 'menuSunTimeQuick')}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {timeShortcuts.map((t) => {
                  const Icon = t.icon;
                  const active = Math.abs(currentTime - t.time) < 0.75;
                  return (
                    <button
                      key={t.time}
                      type="button"
                      onClick={() => setTimeOfDay(t.time)}
                      className={`py-1.5 px-1.5 rounded-xl text-[11px] font-semibold border transition flex flex-col items-center gap-1 cursor-pointer ${
                        active
                          ? t.activeStyle
                          : 'bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="truncate max-w-full">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="h-px bg-slate-200 dark:bg-slate-800/80" />

          {/* ===================================================== */}
          {/* SECTION 3: QUICK ACTIONS & CONTROLS LEGEND */}
          {/* ===================================================== */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Zap className="w-3.5 h-3.5" />
              <span>{getTranslation(language, 'menuSectionActions')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rooms.length > 0 && (
                <button
                  type="button"
                  onClick={handleAutoFurnish}
                  className="py-2 px-3 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Armchair className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{getTranslation(language, 'menuAutoFurnishEmpty')}</span>
                </button>
              )}

              <button
                type="button"
                disabled={isCapturingSnapshot || walls.length === 0}
                onClick={() => void handleSnapshot()}
                className={`py-2 px-3 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35 flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                  rooms.length === 0 ? 'sm:col-span-2' : ''
                }`}
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{getTranslation(language, 'menuQuickSnapshotPng')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIs3DEntryModalOpen(true);
                }}
                className="sm:col-span-2 py-2 px-3 rounded-xl text-xs font-semibold bg-amber-500/12 hover:bg-amber-500/22 text-amber-700 dark:text-amber-300 border border-amber-500/35 flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{getTranslation(language, 'menuReopenEntryAssistant')}</span>
              </button>
            </div>

            {/* Controls & Shortcuts Mini-Legend */}
            <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                <Keyboard className="w-3.5 h-3.5 text-slate-400" />
                <span>{getTranslation(language, 'menuControlsGuide')}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                {shortcuts.map((sc) => (
                  <div key={sc.key} className="flex items-center justify-between gap-1.5">
                    <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                      {sc.key}
                    </kbd>
                    <span className="text-slate-500 dark:text-slate-400 truncate text-right">
                      {sc.desc}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
};
