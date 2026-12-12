'use client';

import React, { useState, useEffect } from 'react';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { getTranslation } from '@/lib/i18n';
import { MaterialCategory, MaterialItem } from '@/data/materials';
import type { LibraryCategoryId, OnlineLibraryItem } from '@/app/api/assets/library/route';
import {
  X,
  Search,
  Globe,
  Loader2,
  Sparkles,
  Download,
  Box,
  Layers,
  AlertCircle,
  Check,
  Terminal,
} from 'lucide-react';

interface OnlineAssetBrowserModalProps {
  isOpen: boolean;
  initialMode: 'textures' | 'models';
  activeMaterialCategory: MaterialCategory;
  onClose: () => void;
  onApplyOnlineMaterial: (mat: MaterialItem) => void;
  onPlaceOnlineModel: (model: { name: string; modelUrl: string; sourceId: string }) => void;
}

export const OnlineAssetBrowserModal: React.FC<OnlineAssetBrowserModalProps> = (props) => {
  if (!props.isOpen) return null;
  return <OnlineAssetBrowserModalInner key={props.initialMode} {...props} />;
};

const OnlineAssetBrowserModalInner: React.FC<OnlineAssetBrowserModalProps> = ({
  initialMode,
  activeMaterialCategory,
  onClose,
  onApplyOnlineMaterial,
  onPlaceOnlineModel,
}) => {
  const { language } = usePreferencesStore();
  const isRu = language === 'ru';

  const [category, setCategory] = useState<LibraryCategoryId>(
    initialMode === 'models' ? 'models_3d' : 'wood_parquet'
  );
  const [source, setSource] = useState<'all' | 'polyhaven' | 'ambientcg'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [catalogState, setCatalogState] = useState<{
    key: string;
    items: OnlineLibraryItem[];
    error: string | null;
  }>({ key: '', items: [], error: null });
  const [actionError, setActionError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  const kind = category === 'models_3d' ? 'models' : 'textures';
  const effectiveSource = category === 'models_3d' ? 'polyhaven' : source;
  const requestKey = `${effectiveSource}|${kind}|${category}|${query}|${reloadTick}`;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      source: effectiveSource,
      kind,
      category,
      q: query,
      limit: '24',
    });

    fetch(`/api/assets/library?${params.toString()}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || 'Could not load CC0 library');
        }
        return (json.items || []) as OnlineLibraryItem[];
      })
      .then((fetchedItems) => {
        if (!cancelled) {
          setCatalogState({ key: requestKey, items: fetchedItems, error: null });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setCatalogState({
            key: requestKey,
            items: [],
            error: (err as Error).message || 'Network error',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveSource, kind, category, query, requestKey]);

  const loading = catalogState.key !== requestKey;
  const items = catalogState.items;
  const errorMsg = actionError || catalogState.error;

  const quickFilters: Array<{ id: LibraryCategoryId; label: string }> = [
    { id: 'wallpaper_fabric', label: getTranslation(language, 'cc0CatWallpaperFabric') },
    { id: 'wood_parquet', label: getTranslation(language, 'cc0CatWoodParquet') },
    { id: 'marble_tile', label: getTranslation(language, 'cc0CatMarbleTile') },
    { id: 'brick_plaster', label: getTranslation(language, 'cc0CatBrickPlaster') },
    { id: 'models_3d', label: getTranslation(language, 'cc0CatModels3D') },
  ];

  const handleImportItem = async (item: OnlineLibraryItem) => {
    setResolvingId(item.id);
    setActionError(null);
    try {
      if (item.kind === 'model') {
        const res = await fetch(
          `/api/assets/library?resolveId=${encodeURIComponent(item.id)}&source=polyhaven&kind=model`
        );
        const json = await res.json();
        const modelUrl = json?.resolved?.modelUrl;
        if (!modelUrl) {
          throw new Error(
            isRu
              ? 'Для этой модели не найден GLTF/GLB файл.'
              : 'Ushbu 3D model uchun GLTF/GLB fayli topilmadi.'
          );
        }
        onPlaceOnlineModel({
          name: item.name,
          modelUrl,
          sourceId: item.id,
        });
        setAppliedId(item.id);
        setTimeout(() => setAppliedId(null), 2000);
        return;
      }

      // Texture resolution
      let diffuseUrl = item.diffuseUrl;
      let normalUrl = item.normalUrl;
      let roughnessUrl = item.roughnessUrl;

      if (item.source === 'polyhaven' || !diffuseUrl) {
        const res = await fetch(
          `/api/assets/library?resolveId=${encodeURIComponent(item.id)}&source=${item.source}&kind=texture`
        );
        const json = await res.json();
        diffuseUrl = json?.resolved?.diffuseUrl || diffuseUrl;
        normalUrl = json?.resolved?.normalUrl || normalUrl;
        roughnessUrl = json?.resolved?.roughnessUrl || roughnessUrl;
      }

      if (!diffuseUrl) {
        throw new Error(
          isRu ? 'Не удалось получить PBR текстуру.' : 'PBR tekstura URL manzili topilmadi.'
        );
      }

      const targetCat: MaterialCategory =
        activeMaterialCategory === 'paint'
          ? item.suggestedMaterialCategory || 'wallpaper'
          : activeMaterialCategory || item.suggestedMaterialCategory || 'wallpaper';

      const newMat: MaterialItem = {
        id: `cc0_${item.source}_${item.id}`,
        name: item.name,
        category: targetCat,
        type: 'pbr',
        color: '#ffffff',
        roughness: 0.65,
        metalness: 0.04,
        tileSizeMeters: targetCat === 'flooring' ? 1.2 : 0.9,
        pricePerUnit: targetCat === 'flooring' ? 46 : 42,
        unit: targetCat === 'flooring' ? 'sqm' : 'roll',
        description: `${item.source === 'polyhaven' ? 'Poly Haven' : 'AmbientCG'} CC0 1K PBR`,
        diffuseUrl,
        normalUrl,
        roughnessUrl,
        previewUrl: item.previewUrl,
        isCustom: true,
        source: item.source,
      };

      onApplyOnlineMaterial(newMat);
      setAppliedId(item.id);
      setTimeout(() => setAppliedId(null), 2000);
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/90 dark:bg-slate-950/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-md shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                {getTranslation(language, 'cc0ModalTitle')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {getTranslation(language, 'cc0ModalSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search, Source Switcher & Interior Quick Filters */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(searchInput);
              }}
              className="flex-1 min-w-[200px] flex items-center gap-2 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={getTranslation(language, 'cc0SearchPlaceholder')}
                className="flex-1 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold transition cursor-pointer"
              >
                {isRu ? 'Найти' : 'Qidirish'}
              </button>
            </form>

            {/* Source Filter (Textures only) */}
            {category !== 'models_3d' && (
              <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px]">
                {(
                  [
                    { id: 'all', label: getTranslation(language, 'filterAll') },
                    { id: 'polyhaven', label: 'Poly Haven' },
                    { id: 'ambientcg', label: 'AmbientCG' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSource(s.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                      source === s.id
                        ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interior Quick-Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {quickFilters.map((qf) => (
              <button
                key={qf.id}
                type="button"
                onClick={() => {
                  setCategory(qf.id);
                  setQuery('');
                  setSearchInput('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer ${
                  category === qf.id
                    ? qf.id === 'models_3d'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                      : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/40'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {qf.id === 'models_3d' ? (
                  <Box className="w-3.5 h-3.5" />
                ) : (
                  <Layers className="w-3.5 h-3.5" />
                )}
                <span>{qf.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Results Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setReloadTick((t) => t + 1);
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 font-bold hover:bg-rose-500/30 transition cursor-pointer"
              >
                {isRu ? 'Повторить' : 'Qayta urinish'}
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
              <span className="text-xs font-semibold">
                {isRu ? 'Загрузка CC0 библиотеки...' : 'CC0 kutubxona yuklanmoqda...'}
              </span>
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500 dark:text-slate-400">
              {isRu
                ? 'Ничего не найдено. Попробуйте другой поисковый запрос.'
                : 'Hech narsa topilmadi. Boshqa so‘z bilan qidirib ko‘ring.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {items.map((item) => {
                const isResolving = resolvingId === item.id;
                const isDone = appliedId === item.id;
                return (
                  <div
                    key={`${item.source}_${item.id}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 overflow-hidden flex flex-col group hover:border-cyan-500/50 transition"
                  >
                    <div className="relative aspect-square bg-slate-200 dark:bg-slate-900 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/assets/library?proxyUrl=${encodeURIComponent(item.previewUrl)}`}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-slate-950/70 text-white backdrop-blur-xs">
                        {item.source === 'polyhaven' ? 'Poly Haven' : 'AmbientCG'}
                      </span>
                    </div>

                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                          {item.name}
                        </h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {item.categories.slice(0, 2).join(' · ') || 'CC0 PBR'}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(resolvingId)}
                        onClick={() => handleImportItem(item)}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 ${
                          isDone
                            ? 'bg-emerald-500 text-white'
                            : item.kind === 'model'
                            ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                            : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 border border-cyan-500/35'
                        }`}
                      >
                        {isResolving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isDone ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : item.kind === 'model' ? (
                          <Download className="w-3.5 h-3.5" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isDone
                            ? isRu
                              ? 'Готово!'
                              : 'Qo‘llandi!'
                            : item.kind === 'model'
                            ? getTranslation(language, 'cc0PlaceModelBtn')
                            : getTranslation(language, 'cc0ApplyTextureBtn')}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Tip for Offline Local Asset Pack */}
        <div className="px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
            <span>
              {isRu
                ? 'Офлайн-пакет PBR и GLB:'
                : 'Lokal oflayn PBR/GLB paketni yuklash:'}{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono">
                node scripts/download-assets.mjs
              </code>
            </span>
          </div>
          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            100% Free CC0 Public Domain
          </span>
        </div>
      </div>
    </div>
  );
};
