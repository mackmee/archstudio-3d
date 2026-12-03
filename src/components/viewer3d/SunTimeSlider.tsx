'use client';

import React, { useState } from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { formatTimeOfDay } from '@/lib/lightingEngine';
import { getTranslation } from '@/lib/i18n';
import {
  Sun,
  Sunset,
  Moon,
  Sunrise,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Footprints,
  X,
} from 'lucide-react';

export const SunTimeSlider: React.FC = () => {
  const { view3dSettings, setTimeOfDay, setCameraMode3D, setBackdropMode } = useFloorplanStore();
  const { language } = usePreferencesStore();
  // Default collapsed so the top 3D viewport stays wide open
  const [isExpanded, setIsExpanded] = useState(false);

  const currentTime = view3dSettings.timeOfDay ?? 13.0;
  const formattedTime = formatTimeOfDay(currentTime);
  const isWalkthrough = view3dSettings.cameraMode === 'walkthrough';
  const activeBackdrop =
    view3dSettings.backdropMode || (view3dSettings.darkStudioMode ? 'dark_studio' : 'light_studio');

  const presets = [
    {
      time: 6.5,
      label: getTranslation(language, 'timeShortMorning'),
      timeLabel: '06:30',
      icon: Sunrise,
      activeColor: 'text-amber-600 dark:text-amber-400 bg-amber-500/15 border-amber-500/40',
    },
    {
      time: 13.0,
      label: getTranslation(language, 'timeShortNoon'),
      timeLabel: '13:00',
      icon: Sun,
      activeColor: 'text-amber-600 dark:text-amber-300 bg-amber-400/15 border-amber-400/40',
    },
    {
      time: 18.75,
      label: getTranslation(language, 'timeShortSunset'),
      timeLabel: '18:45',
      icon: Sunset,
      activeColor: 'text-orange-600 dark:text-orange-400 bg-orange-500/15 border-orange-500/40',
    },
    {
      time: 22.0,
      label: getTranslation(language, 'timeShortNight'),
      timeLabel: '22:00',
      icon: Moon,
      activeColor: 'text-indigo-600 dark:text-indigo-300 bg-indigo-500/15 border-indigo-500/40',
    },
  ];

  // Determine current active mood icon, label & gradient
  let moodIcon = Sun;
  let moodLabel = getTranslation(language, 'timeShortNoon');
  let moodGradient = 'from-sky-400 via-amber-300 to-cyan-500';

  if (currentTime < 7.5) {
    moodIcon = Sunrise;
    moodLabel = getTranslation(language, 'timeShortMorning');
    moodGradient = 'from-rose-500 via-orange-400 to-amber-300';
  } else if (currentTime < 17.0) {
    moodIcon = Sun;
    moodLabel = getTranslation(language, 'timeShortNoon');
    moodGradient = 'from-sky-400 via-amber-300 to-cyan-500';
  } else if (currentTime < 19.8) {
    moodIcon = Sunset;
    moodLabel = getTranslation(language, 'timeShortSunset');
    moodGradient = 'from-amber-500 via-orange-500 to-rose-600';
  } else {
    moodIcon = Moon;
    moodLabel = getTranslation(language, 'timeShortNight');
    moodGradient = 'from-indigo-600 via-purple-600 to-slate-900';
  }

  const MoodIconComponent = moodIcon;

  return (
    <div className="absolute top-3.5 inset-x-0 pointer-events-none z-30 flex flex-col items-center gap-2 px-4 select-none">
      {/* Compact Collapsible Sun & Time-of-Day Floating Pill */}
      <div
        className={`pointer-events-auto bg-white/90 dark:bg-slate-950/85 backdrop-blur-xl border border-slate-200 dark:border-white/10 shadow-xl transition-all duration-200 ${
          isExpanded
            ? 'rounded-2xl p-2.5 max-w-md w-full flex flex-col gap-2'
            : 'rounded-full px-3 py-1.5 w-fit'
        }`}
      >
        {/* Top Compact Header / Toggle Button */}
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center justify-between gap-2.5 w-full text-left cursor-pointer group"
          title={getTranslation(language, 'timeOfDayTooltip')}
        >
          <div className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded-full bg-gradient-to-br ${moodGradient} flex items-center justify-center text-white shadow-xs shrink-0`}
            >
              <MoodIconComponent className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-mono font-extrabold text-slate-900 dark:text-white tracking-wider">
              {formattedTime}
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {moodLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {(currentTime >= 19.8 || view3dSettings.darkStudioMode) && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded-full border border-amber-500/25">
                <Sparkles className="w-2.5 h-2.5" />
                <span>3000K</span>
              </span>
            )}
            <span className="p-0.5 rounded-md text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </div>
        </button>

        {/* Expanded Slider Panel */}
        {isExpanded && (
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800/80 animate-in fade-in duration-150">
            <div className="grid grid-cols-4 gap-1.5">
              {presets.map((p) => {
                const Icon = p.icon;
                const isSelected = Math.abs(currentTime - p.time) < 0.75;
                return (
                  <button
                    key={p.time}
                    type="button"
                    onClick={() => setTimeOfDay(p.time)}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold transition border flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? p.activeColor
                        : 'bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative flex items-center gap-2 pt-1 px-1">
              <Sunrise className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <input
                type="range"
                min="5.5"
                max="23.5"
                step="0.1"
                value={currentTime}
                onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-amber-500 bg-gradient-to-r from-amber-400 via-sky-300 to-indigo-900 shadow-inner"
              />
              <Moon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            </div>

            {/* 3-Way Studio Backdrop Quick Switcher */}
            <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-200 dark:border-slate-800/80">
              {(
                [
                  { id: 'sky', label: getTranslation(language, 'backdropSky') },
                  { id: 'light_studio', label: getTranslation(language, 'backdropLightStudio') },
                  { id: 'dark_studio', label: getTranslation(language, 'backdropDarkStudio') },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBackdropMode(b.id)}
                  className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer truncate ${
                    activeBackdrop === b.id
                      ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/40'
                      : 'bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Compact Non-Overlapping Walkthrough Tip Pill (Only visible in Walkthrough mode) */}
      {isWalkthrough && (
        <div className="pointer-events-auto bg-white/90 dark:bg-slate-950/85 backdrop-blur-md border border-cyan-500/40 text-cyan-800 dark:text-cyan-200 px-3.5 py-1.5 rounded-full shadow-lg flex items-center gap-2.5 text-[11px] font-medium animate-in fade-in slide-in-from-top-1 duration-200">
          <Footprints className="w-3.5 h-3.5 text-cyan-500 shrink-0 animate-pulse" />
          <span className="hidden sm:inline">{getTranslation(language, 'walkthroughHint')}</span>
          <span className="sm:hidden">WASD · Shift · ESC</span>
          <button
            type="button"
            onClick={() => setCameraMode3D('orbit')}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 text-[10px] font-bold transition cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>{getTranslation(language, 'exitWalkthrough')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
