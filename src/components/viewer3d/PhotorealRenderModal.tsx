'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { getTranslation } from '@/lib/i18n';
import {
  DESIGN_STYLES,
  COLOR_PALETTES,
  getColorPaletteById,
  getRandomColorPalette,
} from '@/data/designThemes';
import { captureClean2DSnapshot } from '@/lib/export2DPlan';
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
  LayoutGrid,
  Shuffle,
  Palette,
} from 'lucide-react';

type LightingMoodKey = 'day' | 'sunset' | 'night';
export type RenderModeKey = 'interior-3d' | 'topdown-plan';

interface PhotorealRenderModalProps {
  isOpen: boolean;
  onClose: () => void;
  beforeImage: string | null;
  roomName?: string;
  initialLightingMood: LightingMoodKey;
  initialRenderMode?: RenderModeKey;
}

export const PhotorealRenderModal: React.FC<PhotorealRenderModalProps> = ({
  isOpen,
  onClose,
  beforeImage,
  roomName,
  initialLightingMood,
  initialRenderMode = 'interior-3d',
}) => {
  const { language } = usePreferencesStore();
  const { walls, openings, rooms, furniture, activeStyleId, activePaletteId } =
    useFloorplanStore();

  const initialStyle = activeStyleId || 'warm_minimalism';
  const initialPalette =
    activePaletteId && activePaletteId !== 'surprise_me'
      ? activePaletteId
      : 'warm_minimal';

  const [renderMode, setRenderMode] = useState<RenderModeKey>(initialRenderMode);
  const [stylePreset, setStylePreset] = useState<string>(initialStyle);
  const [paletteId, setPaletteId] = useState<string>(initialPalette);
  const [lightingMood, setLightingMood] = useState<LightingMoodKey>(initialLightingMood);
  const [afterImage, setAfterImage] = useState<string | null>(null);
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [renderEngine, setRenderEngine] = useState<
    'gemini-native' | 'flux-vision-fallback' | null
  >(null);

  // Generate clean 2D CAD snapshot for top-down mode (even when launched from 3D viewport)
  const topdownSnapshot = useMemo(() => {
    if (initialRenderMode === 'topdown-plan' && beforeImage) {
      return beforeImage;
    }
    if (walls.length < 2) return null;
    return captureClean2DSnapshot({ walls, openings, rooms, furniture });
  }, [initialRenderMode, beforeImage, walls, openings, rooms, furniture]);

  const has3DSource = initialRenderMode === 'interior-3d' && Boolean(beforeImage);
  const activeBeforeImage =
    renderMode === 'topdown-plan'
      ? topdownSnapshot || beforeImage
      : beforeImage;

  const [isRendering, setIsRendering] = useState(Boolean(activeBeforeImage));
  const [error, setError] = useState<string | null>(null);
  const [sliderPercent, setSliderPercent] = useState(50);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const compareBoxRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Capture initial mount values in a ref so the mount effect runs once cleanly
  const initialConfigRef = useRef({
    sourceImg: activeBeforeImage,
    style: initialStyle,
    mood: initialLightingMood,
    mode: initialRenderMode,
    palette: initialPalette,
  });

  const fetchPhotorealResult = useCallback(
    async (
      sourceImg: string,
      targetStyle: string,
      targetMood: LightingMoodKey,
      targetMode: RenderModeKey,
      targetPaletteId: string,
      signal: AbortSignal
    ): Promise<{
      imageDataUrl?: string;
      usedModel?: string;
      renderEngine?: 'gemini-native' | 'flux-vision-fallback';
      error?: string;
      aborted?: boolean;
    }> => {
      try {
        const palObj = getColorPaletteById(targetPaletteId);
        const res = await fetch('/api/ai/render-interior', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            imageBase64: sourceImg,
            stylePreset: targetStyle,
            lightingMood: targetMood,
            renderMode: targetMode,
            colorPalette: palObj.colors,
            roomName: targetMode === 'topdown-plan' ? '' : roomName || '',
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
    (
      sourceImg: string,
      targetStyle: string,
      targetMood: LightingMoodKey,
      targetMode: RenderModeKey,
      targetPaletteId: string
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsRendering(true);
      setError(null);
      setElapsedSeconds(0);

      void fetchPhotorealResult(
        sourceImg,
        targetStyle,
        targetMood,
        targetMode,
        targetPaletteId,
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
    },
    [fetchPhotorealResult]
  );

  const handleSwitchMode = (nextMode: RenderModeKey) => {
    if (nextMode === renderMode || isRendering) return;
    const nextSource =
      nextMode === 'topdown-plan' ? topdownSnapshot || beforeImage : beforeImage;
    if (!nextSource) return;

    setRenderMode(nextMode);
    setAfterImage(null);
    handleManualRender(nextSource, stylePreset, lightingMood, nextMode, paletteId);
  };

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
    const init = initialConfigRef.current;
    if (!isOpen || !init.sourceImg) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    void fetchPhotorealResult(
      init.sourceImg,
      init.style,
      init.mood,
      init.mode,
      init.palette,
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
  }, [isOpen, fetchPhotorealResult]);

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

  const handleSelectPalette = useCallback(
    (id: string) => {
      if (id === 'surprise_me') {
        const randomPal = getRandomColorPalette(paletteId);
        setPaletteId(randomPal.id);
      } else {
        setPaletteId(id);
      }
    },
    [paletteId]
  );

  const handleDownload = () => {
    if (!afterImage) return;
    const isPng = afterImage.startsWith('data:image/png');
    const ext = isPng ? 'png' : 'jpg';
    const safeRoom = (roomName || 'home')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_|_$/g, '');
    const prefix =
      renderMode === 'topdown-plan' ? 'ArchStudio_TopDownPlan' : 'ArchStudio_Photoreal';
    const link = document.createElement('a');
    link.href = afterImage;
    link.download = `${prefix}_${safeRoom || 'room'}_${stylePreset}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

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

  const isTopdown = renderMode === 'topdown-plan';
  const beforeBadgeLabel = isTopdown
    ? getTranslation(language, 'topdownBeforeLabel')
    : getTranslation(language, 'photorealBeforeLabel');
  const afterBadgeLabel = isTopdown
    ? getTranslation(language, 'topdownAfterLabel')
    : getTranslation(language, 'photorealAfterLabel');
  const imgFitClass = isTopdown ? 'object-contain bg-white' : 'object-cover';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className="relative w-full max-w-5xl max-h-[95vh] flex flex-col rounded-3xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
              {isTopdown ? (
                <LayoutGrid className="w-4.5 h-4.5" />
              ) : (
                <Sparkles className="w-4.5 h-4.5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {isTopdown
                    ? getTranslation(language, 'topdownRenderBtn')
                    : getTranslation(language, 'photorealModalTitle')}
                </h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  {isTopdown ? (
                    <LayoutGrid className="w-3 h-3" />
                  ) : (
                    <Camera className="w-3 h-3" />
                  )}
                  <span>
                    {isTopdown
                      ? '2D → 3D Plan'
                      : roomName || getTranslation(language, 'photorealWholeHouse')}
                  </span>
                </span>
                {usedModel && (
                  <span
                    className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border hidden md:inline-flex items-center gap-1 ${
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {getTranslation(language, 'photorealModalSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Dual-Mode Toggle: Interior 3D vs 3D Top-Down Plan */}
            {has3DSource && topdownSnapshot && (
              <div className="flex items-center p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700 text-[11px] font-bold">
                <button
                  type="button"
                  disabled={isRendering}
                  onClick={() => handleSwitchMode('interior-3d')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition cursor-pointer disabled:opacity-50 ${
                    !isTopdown
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {getTranslation(language, 'renderModeInterior3D')}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isRendering}
                  onClick={() => handleSwitchMode('topdown-plan')}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition cursor-pointer disabled:opacity-50 ${
                    isTopdown
                      ? 'bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {getTranslation(language, 'renderModeTopdownPlan')}
                  </span>
                </button>
              </div>
            )}

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition shrink-0 cursor-pointer"
              title={getTranslation(language, 'photorealCloseBtn')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Controls Bar: 12 Interior Styles + 3 Lighting Moods + 12 5-Color Palettes */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/50 space-y-2 shrink-0">
          {/* Row 1: 12 Curated Styles (Horizontal Strip) + 3 Lighting Moods */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 min-w-0 flex-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 mr-0.5">
                {getTranslation(language, 'photorealStyleLabel')}
              </span>
              {DESIGN_STYLES.map((st) => {
                const active = stylePreset === st.id;
                const label = language === 'ru' ? st.nameRu : st.nameUz;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={isRendering}
                    onClick={() => setStylePreset(st.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold border whitespace-nowrap transition cursor-pointer shrink-0 disabled:opacity-50 ${
                      active
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/50 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center -space-x-1">
                      {st.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="w-2.5 h-2.5 rounded-full border border-white dark:border-slate-800"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* 3 Lighting Moods */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/80 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0 self-start md:self-auto">
              {moodOptions.map((m) => {
                const Icon = m.icon;
                const active = lightingMood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isRendering}
                    onClick={() => setLightingMood(m.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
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

          {/* Row 2: 12 Visual 5-Color Scheme Palettes */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 flex items-center gap-1 mr-0.5">
              <Palette className="w-3 h-3 text-cyan-500" />
              <span>{getTranslation(language, 'photorealPaletteLabel')}</span>
            </span>
            {COLOR_PALETTES.map((pal) => {
              const active = !pal.isSurprise && paletteId === pal.id;
              const label = language === 'ru' ? pal.nameRu : pal.nameUz;
              return (
                <button
                  key={pal.id}
                  type="button"
                  disabled={isRendering}
                  onClick={() => handleSelectPalette(pal.id)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border whitespace-nowrap transition cursor-pointer shrink-0 disabled:opacity-50 ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-500/50 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                  }`}
                >
                  {pal.isSurprise ? (
                    <Shuffle className="w-3 h-3 text-amber-500 shrink-0" />
                  ) : (
                    <span className="inline-flex w-10 h-2.5 rounded-xs overflow-hidden border border-black/15 dark:border-white/15 shrink-0">
                      {pal.colors.map((hex, i) => (
                        <span
                          key={i}
                          className="flex-1 h-full"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  )}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Interactive Before / After Viewport */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 bg-slate-100 dark:bg-[#080c15] flex flex-col items-center justify-center gap-2.5">
          {error && (
            <div className="w-full p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
              {activeBeforeImage && (
                <button
                  type="button"
                  onClick={() =>
                    handleManualRender(
                      activeBeforeImage,
                      stylePreset,
                      lightingMood,
                      renderMode,
                      paletteId
                    )
                  }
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
            className={`relative w-full ${
              isTopdown ? 'aspect-[4/3] max-h-[54vh]' : 'aspect-[16/10] max-h-[54vh]'
            } rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-800 ${
              isTopdown ? 'bg-white' : 'bg-slate-950'
            } shadow-2xl ${
              afterImage && !isRendering ? 'cursor-ew-resize touch-none' : ''
            }`}
          >
            {/* Base Layer: After (Photoreal AI Render) — or Before when still rendering */}
            {afterImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={afterImage}
                alt="Photorealistic AI Architectural Render"
                draggable={false}
                className={`absolute inset-0 w-full h-full ${imgFitClass} select-none pointer-events-none`}
              />
            ) : activeBeforeImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={activeBeforeImage}
                alt="Source Plan Capture"
                draggable={false}
                className={`absolute inset-0 w-full h-full ${imgFitClass} select-none pointer-events-none`}
              />
            ) : null}

            {/* Top Clipped Layer: Before (Raw 2D/3D) on the Left of the Slider */}
            {afterImage && activeBeforeImage && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  clipPath: `inset(0 ${100 - sliderPercent}% 0 0)`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeBeforeImage}
                  alt="Before Source"
                  draggable={false}
                  className={`w-full h-full ${imgFitClass} select-none`}
                />
              </div>
            )}

            {/* Corner Labels (Oldin / Keyin) */}
            {activeBeforeImage && (
              <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-md border border-white/15 text-white text-[11px] font-bold shadow-md pointer-events-none">
                {beforeBadgeLabel}
              </div>
            )}
            {afterImage && !isRendering && (
              <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500/90 to-orange-600/90 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold shadow-md flex items-center gap-1 pointer-events-none">
                <Sparkles className="w-3 h-3" />
                <span>{afterBadgeLabel}</span>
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
                <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_20px_#fbbf24] animate-scan-laser" />
                <div className="relative z-10 max-w-md space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-500/25 to-orange-500/25 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-xl">
                    <Loader2 className="w-7 h-7 animate-spin" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white">
                      {isTopdown
                        ? getTranslation(language, 'topdownLoadingTitle')
                        : getTranslation(language, 'photorealLoadingTitle')}
                    </p>
                    <p className="text-xs text-amber-200/90">
                      {isTopdown
                        ? getTranslation(language, 'topdownLoadingSub')
                        : getTranslation(language, 'photorealLoadingSub')}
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
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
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
              disabled={isRendering || !activeBeforeImage}
              onClick={() => {
                if (activeBeforeImage) {
                  handleManualRender(
                    activeBeforeImage,
                    stylePreset,
                    lightingMood,
                    renderMode,
                    paletteId
                  );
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
