'use client';

import React from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTranslation } from '@/lib/i18n';
import { autoFurnishFloorplan } from '@/lib/autoFurnish';
import {
  X,
  Sparkles,
  Footprints,
  Box,
  ArrowRight,
  Check,
} from 'lucide-react';

export const Viewer3DEntryModal: React.FC = () => {
  const {
    is3DEntryModalOpen,
    setIs3DEntryModalOpen,
    rooms,
    walls,
    openings,
    furniture,
    applyDesignTheme,
    setTimeOfDay,
    setCameraMode3D,
    setFocusedRoomId,
    setInteractionMode3D,
    setCurrentMode,
  } = useFloorplanStore();

  const { language, skip3DEntryModal, setSkip3DEntryModal } = usePreferencesStore();

  if (!is3DEntryModalOpen) return null;

  const autoFurnishIfNeeded = () => {
    if (rooms.length === 0) return;
    const res = autoFurnishFloorplan(rooms, walls, furniture, openings);
    if (res.addedCount > 0) {
      useFloorplanStore.setState({ furniture: res.newFurniture });
    }
  };

  const findMainLivingRoomId = (): string | null => {
    if (rooms.length === 0) return null;
    const keywords = ['mehmon', 'zal', 'living', 'studi', 'гостин', 'зал', 'студ'];
    const living = rooms.find((r) =>
      keywords.some((kw) => r.name.toLowerCase().includes(kw))
    );
    return living?.id || rooms[0].id;
  };

  const handleChooseAutoDesign = () => {
    autoFurnishIfNeeded();
    applyDesignTheme({ styleId: 'warm_minimalism' });
    setTimeOfDay(17.75); // Golden sunlight shadows
    setCameraMode3D('orbit');
    setInteractionMode3D('view');
    setFocusedRoomId(null);
    setCurrentMode('3d');
    setIs3DEntryModalOpen(false);
  };

  const handleChooseWalkthrough = () => {
    autoFurnishIfNeeded();
    const mainRoomId = findMainLivingRoomId();
    setFocusedRoomId(mainRoomId);
    setCameraMode3D('walkthrough');
    setInteractionMode3D('view');
    setCurrentMode('3d');
    setIs3DEntryModalOpen(false);
  };

  const handleChooseRawModel = () => {
    setCameraMode3D('orbit');
    setInteractionMode3D('view');
    setCurrentMode('3d');
    setIs3DEntryModalOpen(false);
  };

  const options = [
    {
      id: 'auto_design',
      icon: Sparkles,
      badge: language === 'ru' ? 'Рекомендуем' : 'Tavsiya etiladi',
      title: getTranslation(language, 'entryOptDesignTitle'),
      desc: getTranslation(language, 'entryOptDesignDesc'),
      gradient: 'from-amber-500 via-orange-500 to-rose-500',
      ring: 'hover:border-amber-500/70 hover:bg-amber-500/8',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
      onClick: handleChooseAutoDesign,
    },
    {
      id: 'walkthrough',
      icon: Footprints,
      badge: '360° VR',
      title: getTranslation(language, 'entryOptWalkTitle'),
      desc: getTranslation(language, 'entryOptWalkDesc'),
      gradient: 'from-cyan-500 via-sky-500 to-blue-600',
      ring: 'hover:border-cyan-500/70 hover:bg-cyan-500/8',
      badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/35',
      onClick: handleChooseWalkthrough,
    },
    {
      id: 'raw_model',
      icon: Box,
      badge: 'CAD 3D',
      title: getTranslation(language, 'entryOptRawTitle'),
      desc: getTranslation(language, 'entryOptRawDesc'),
      gradient: 'from-slate-600 via-slate-700 to-slate-800',
      ring: 'hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-500/8',
      badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
      onClick: handleChooseRawModel,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className="relative w-full max-w-2xl rounded-3xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-gradient-to-r from-cyan-500/8 via-indigo-500/8 to-amber-500/8">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 text-[10px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              <span>ArchStudio 3D</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
              {getTranslation(language, 'entryModalTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {getTranslation(language, 'entryModalSubtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIs3DEntryModalOpen(false)}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* 3 Clear Entry Cards */}
        <div className="p-5 sm:p-6 space-y-3">
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={opt.onClick}
                className={`w-full p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-left transition-all duration-150 flex items-center gap-4 group cursor-pointer shadow-xs hover:shadow-md ${opt.ring}`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${opt.gradient} flex items-center justify-center text-white shadow-lg shrink-0 group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-6 h-6" />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {opt.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${opt.badgeClass}`}
                    >
                      {opt.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {opt.desc}
                  </p>
                </div>

                <ArrowRight className="w-4.5 h-4.5 text-slate-400 group-hover:text-cyan-500 group-hover:translate-x-1 transition shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Footer: "Don't ask again" checkbox */}
        <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
            <button
              type="button"
              role="checkbox"
              aria-checked={skip3DEntryModal}
              onClick={() => setSkip3DEntryModal(!skip3DEntryModal)}
              className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center transition cursor-pointer ${
                skip3DEntryModal
                  ? 'bg-cyan-600 border-cyan-600 text-white'
                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600'
              }`}
            >
              {skip3DEntryModal && <Check className="w-3 h-3 stroke-[3]" />}
            </button>
            <span>{getTranslation(language, 'entryDontAskAgain')}</span>
          </label>

          <button
            type="button"
            onClick={() => setIs3DEntryModalOpen(false)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition cursor-pointer"
          >
            {getTranslation(language, 'cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};
