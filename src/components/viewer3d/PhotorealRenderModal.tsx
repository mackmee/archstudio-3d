'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTranslation } from '@/lib/i18n';
import { InteriorPresetKey } from '@/types/floorplan';
import {
  X,
  Sparkles,
  Download,
  RefreshCw,
  Sun,
  Sunset,
  Moon,
  AlertCircle,
  Loader2,
  MoveHorizontal,
  Camera,
  CheckCircle2,
} from 'lucide-react';

type LightingMoodKey = 'day' | 'sunset' | 'night';

interface PhotorealRenderModalProps {
  isOpen: boolean;
  onClose: () => void;
  beforeImage: string | null;
  roomName?: string;
  initialLightingMood: LightingMoodKey;
}

export const PhotorealRenderModal: React.FC<PhotorealRenderModalProps> = ({
  isOpen,
  onClose,
  beforeImage,
  roomName,
  initialLightingMood,
}) => {
  const { language } = usePreferencesStore();

  const [stylePreset, setStylePreset] = useState<InteriorPresetKey>('warm_minimalism');
  const [lightingMood, setLightingMood] = useState<LightingMoodKey>(initialLightingMood);
  const [afterImage, setAfterImage] = useState<string | null>(null);
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [renderEngine, setRenderEngine] = useState<'gemini-native' | 'flux-vision-fallback' | null>(null);
  const [isRendering, setIsRendering] = useState(Boolean(beforeImage));
  const [error, setError] = useState<string | null>(null);
  const [sliderPercent, setSliderPercent] = useState(50);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const compareBoxRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchPhotorealResult = useCallback(
    async (
      sourceImg: string,
      targetStyle: InteriorPresetKey,
      targetMood: LightingMoodKey,
      signal: AbortSignal
    ): Promise<{
      imageDataUrl?: string;
      usedModel?: string;
      renderEngine?: 'gemini-native' | 'flux-vision-fallback';
      error?: string;
      aborted?: boolean;
    }> => {
      try {
        const res = await fetch('/api/ai/render-interior', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            imageBase64: sourceImg,
            stylePreset: targetStyle,
            lightingMood: targetMood,
            roomName: roomName || '',
            language,
          }),
        });

        let json: {
          success?: boolean;
          imageDataUrl?: string;
          usedModel?: string;
          renderEngine?: 'gemini-native' | 'flux-vision-fallback';
          error?: string;
        };
        try {
          json = await res.json();
        } catch {
          json = {
            error:
              language === 'ru'
                ? 'Не удалось обработать ответ сервера.'
                : 'Serverdan javobni o‘qishda xatolik yuz berdi.',
          };
        }

        if (signal.aborted) return { aborted: true };

        if (!res.ok || !json.success || !json.imageDataUrl) {
          return {
            error:
              json.error ||
              (language === 'ru'
                ? 'Не удалось создать фото-рендер. Попробуйте снова.'
                : 'Foto-render yaratib bo‘lmadi. Qayta urinib ko‘ring.'),
          };
        }

        return {
          imageDataUrl: json.imageDataUrl,
          usedModel: json.usedModel || 'gemini-2.5-flash-image',
          renderEngine: json.renderEngine || 'gemini-native',
        };
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError' || signal.aborted) {
          return { aborted: true };
        }
        const msg =
          err instanceof Error
            ? err.message
            : language === 'ru'
            ? 'Ошибка сети при генерации рендера.'
            : 'Render yaratishda tarmoq xatoligi yuz berdi.';
        return { error: msg };
      }
    },
    [language, roomName]
  );

  const handleManualRender = useCallback(
    (sourceImg: string, targetStyle: InteriorPresetKey, targetMood: LightingMoodKey) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsRendering(true);
      setError(null);
      setElapsedSeconds(0);

      void fetchPhotorealResult(sourceImg, targetStyle, targetMood, controller.signal).then(
        (result) => {
          if (result.aborted) return;
          if (result.error || !result.imageDataUrl) {
            setError(result.error || 'Render error');
          } else {
            setAfterImage(result.imageDataUrl);
            setUsedModel(result.usedModel || 'gemini-2.5-flash-image');
            setRenderEngine(result.renderEngine || 'gemini-native');
            setSliderPercent(50);
          }
          setIsRendering(false);
        }
      );
    },
    [fetchPhotorealResult]
  );

  // Elapsed timer while rendering
  useEffect(() => {
    if (!isRendering) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRendering]);

  // Initial render automatically starts when this modal instance mounts with a snapshot
  useEffect(() => {
    if (!isOpen || !beforeImage) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    void fetchPhotorealResult(
      beforeImage,
      'warm_minimalism',
      initialLightingMood,
      controller.signal
    ).then((result) => {
      if (result.aborted) return;
      if (result.error || !result.imageDataUrl) {
        setError(result.error || 'Render error');
      } else {
        setAfterImage(result.imageDataUrl);
        setUsedModel(result.usedModel || 'gemini-2.5-flash-image');
        setRenderEngine(result.renderEngine || 'gemini-native');
        setSliderPercent(50);
      }
      setIsRendering(false);
    });

    return () => {
      controller.abort();
    };
  }, [isOpen, beforeImage, initialLightingMood, fetchPhotorealResult]);

  // Pointer drag logic for Before / After slider
  const updateSliderFromClientX = useCallback((clientX: number) => {
    const el = compareBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPercent(Math.max(2, Math.min(98, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!afterImage || isRendering) return;
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const handleDownload = () => {
    if (!afterImage) return;
    const isPng = afterImage.startsWith('data:image/png');
    const ext = isPng ? 'png' : 'jpg';
    const safeRoom = (roomName || 'interior')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_|_$/g, '');
    const link = document.createElement('a');
    link.href = afterImage;
    link.download = `ArchStudio_Photoreal_${safeRoom || 'room'}_${stylePreset}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  const styleOptions: Array<{
    id: InteriorPresetKey;
    label: string;
    wallSwatch: string;
    floorSwatch: string;
  }> = [
    {
      id: 'warm_minimalism',
      label: getTranslation(language, 'presetWarmMinimalism'),
      wallSwatch: '#e2dcd5',
      floorSwatch: '#d4b996',
    },
    {
      id: 'dubai_luxury',
      label: getTranslation(language, 'presetDubaiLuxury'),
      wallSwatch: '#cbd5e1',
      floorSwatch: '#e6ded1',
    },
    {
      id: 'scandi_bright',
      label: getTranslation(language, 'presetScandiBright'),
      wallSwatch: '#f8fafc',
      floorSwatch: '#d4b996',
    },
    {
      id: 'modern_loft',
      label: getTranslation(language, 'presetModernLoft'),
      wallSwatch: '#9a3412',
      floorSwatch: '#5c4033',
    },
  ];

  const moodOptions: Array<{
    id: LightingMoodKey;
    label: string;
    icon: React.FC<{ className?: string }>;
    accent: string;
  }> = [
    {
      id: 'day',
      label: getTranslation(language, 'photorealMoodDay'),
      icon: Sun,
      accent: 'text-amber-500',
    },
    {
      id: 'sunset',
      label: getTranslation(language, 'photorealMoodSunset'),
      icon: Sunset,
      accent: 'text-orange-500',
    },
    {
      id: 'night',
      label: getTranslation(language, 'photorealMoodNight'),
      icon: Moon,
      accent: 'text-indigo-400',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className="relative w-full max-w-5xl max-h-[94vh] flex flex-col rounded-3xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/80 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  {getTranslation(language, 'photorealModalTitle')}
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  <Camera className="w-3 h-3" />
                  <span>{roomName || getTranslation(language, 'photorealWholeHouse')}</span>
                </span>
                {usedModel && (
                  <span
                    className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border hidden sm:inline-flex items-center gap-1 ${
                      renderEngine === 'flux-vision-fallback'
                        ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>
                      {renderEngine === 'flux-vision-fallback'
                        ? `Flux Vision · ${usedModel}`
                        : `Gemini Native · ${usedModel}`}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {getTranslation(language, 'photorealModalSubtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition shrink-0 cursor-pointer"
            title={getTranslation(language, 'photorealCloseBtn')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Style Preset & Lighting Mood Selector Bar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* 4 Luxury Styles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
              {getTranslation(language, 'photorealStyleLabel')}
            </span>
            {styleOptions.map((opt) => {
              const active = stylePreset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isRendering}
                  onClick={() => setStylePreset(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/50 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span className="flex items-center -space-x-1">
                    <span
                      className="w-3 h-3 rounded-full border border-white dark:border-slate-800"
                      style={{ backgroundColor: opt.wallSwatch }}
                    />
                    <span
                      className="w-3 h-3 rounded-full border border-white dark:border-slate-800"
                      style={{ backgroundColor: opt.floorSwatch }}
                    />
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* 3 Lighting Moods */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            {moodOptions.map((m) => {
              const Icon = m.icon;
              const active = lightingMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={isRendering}
                  onClick={() => setLightingMood(m.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${m.accent}`} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Interactive Before / After Viewport */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-100 dark:bg-[#080c15] flex flex-col items-center justify-center gap-3">
          {error && (
            <div className="w-full p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
              {beforeImage && (
                <button
                  type="button"
                  onClick={() => handleManualRender(beforeImage, stylePreset, lightingMood)}
                  className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-semibold text-xs shrink-0 transition cursor-pointer"
                >
                  {getTranslation(language, 'photorealRetryBtn')}
                </button>
              )}
            </div>
          )}

          {/* Before / After Comparison Canvas */}
          <div
            ref={compareBoxRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`relative w-full aspect-[16/10] max-h-[58vh] rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-800 bg-slate-950 shadow-2xl ${
              afterImage && !isRendering ? 'cursor-ew-resize touch-none' : ''
            }`}
          >
            {/* Base Layer: After (Photoreal AI Render) — or Before when still rendering */}
            {afterImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={afterImage}
                alt="Photorealistic AI Interior Render"
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
              />
            ) : beforeImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={beforeImage}
                alt="3D Viewport Capture"
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
              />
            ) : null}

            {/* Top Clipped Layer: Before (Raw 3D Model) on the Left of the Slider */}
            {afterImage && beforeImage && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  clipPath: `inset(0 ${100 - sliderPercent}% 0 0)`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={beforeImage}
                  alt="Raw 3D Model Before"
                  draggable={false}
                  className="w-full h-full object-cover select-none"
                />
              </div>
            )}

            {/* Corner Labels (Oldin / Keyin) */}
            {beforeImage && (
              <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold shadow-md pointer-events-none">
                {getTranslation(language, 'photorealBeforeLabel')}
              </div>
            )}
            {afterImage && !isRendering && (
              <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500/90 to-orange-600/90 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold shadow-md flex items-center gap-1 pointer-events-none">
                <Sparkles className="w-3 h-3" />
                <span>{getTranslation(language, 'photorealAfterLabel')}</span>
              </div>
            )}

            {/* Interactive Vertical Divider Handle */}
            {afterImage && !isRendering && (
              <div
                className="absolute top-0 bottom-0 z-20 pointer-events-none"
                style={{ left: `${sliderPercent}%` }}
              >
                <div className="absolute inset-y-0 -left-px w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]" />
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white text-slate-900 shadow-2xl border-2 border-amber-500 flex items-center justify-center">
                  <MoveHorizontal className="w-5 h-5" />
                </div>
              </div>
            )}

            {/* Animated Rendering Progress Overlay */}
            {isRendering && (
              <div className="absolute inset-0 z-30 bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                {/* Scanning Light Sweep */}
                <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_20px_#fbbf24] animate-scan-laser" />
                <div className="relative z-10 max-w-md space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-500/25 to-orange-500/25 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-xl">
                    <Loader2 className="w-7 h-7 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white">
                      {getTranslation(language, 'photorealLoadingTitle')}
                    </p>
                    <p className="text-xs text-amber-200/90">
                      {getTranslation(language, 'photorealLoadingSub')}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-mono text-white">
                    <Sparkles className="w-3 h-3 text-amber-400 animate-pulse" />
                    <span>{elapsedSeconds}s · Gemini ArchViz Engine</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {afterImage && !isRendering && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <MoveHorizontal className="w-3.5 h-3.5 text-amber-500" />
              <span>{getTranslation(language, 'photorealSliderHint')}</span>
            </p>
          )}
        </div>

        {/* Action Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
          >
            {getTranslation(language, 'photorealCloseBtn')}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isRendering || !beforeImage}
              onClick={() => {
                if (beforeImage) {
                  handleManualRender(beforeImage, stylePreset, lightingMood);
                }
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRendering ? 'animate-spin' : ''}`} />
              <span>{getTranslation(language, 'photorealRerenderBtn')}</span>
            </button>

            <button
              type="button"
              disabled={!afterImage || isRendering}
              onClick={handleDownload}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-white shadow-lg shadow-orange-500/25 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{getTranslation(language, 'photorealDownloadBtn')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
