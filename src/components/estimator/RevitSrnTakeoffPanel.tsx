'use client';

import React, { useState } from 'react';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { formatPrice, convertToUsd } from '@/lib/currency';
import { getTranslation } from '@/lib/i18n';
import {
  RevitSrnTakeoffResult,
  BimAssemblyGroupId,
  BimTakeoffLineItem,
} from '@/lib/revitSrnEngine';
import { ShnqAuditReport } from '@/lib/shnqValidator';
import {
  BimWallSystem,
  BimRoofType,
  BimConstructionScope,
} from '@/types/floorplan';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Wrench,
  Layers,
  Home,
  Hammer,
  Building2,
  FileSpreadsheet,
  Sparkles,
  Pencil,
} from 'lucide-react';

export type SmetaAudienceMode = 'homeowner' | 'pro';

interface RevitSrnTakeoffPanelProps {
  viewMode: SmetaAudienceMode;
  takeoff: RevitSrnTakeoffResult;
  shnqReport: ShnqAuditReport;
  onExportRevitCsv: () => void;
  onAutoFixApplied: (summary: string) => void;
  onUpdateUnitPrice: (priceKey: string, usdPrice: number, isFurniture?: boolean) => void;
}

/**
 * Formats numbers cleanly with space thousands separator (e.g. 18500 -> "18 500", 12.5 -> "12.5")
 */
function formatCleanQuantity(qty: number): string {
  if (Number.isInteger(qty)) {
    return qty.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  const fixed = Number(qty.toFixed(2));
  const [intPart, decPart] = fixed.toString().split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decPart ? `${formattedInt}.${decPart}` : formattedInt;
}

export const RevitSrnTakeoffPanel: React.FC<RevitSrnTakeoffPanelProps> = ({
  viewMode,
  takeoff,
  shnqReport,
  onExportRevitCsv,
  onAutoFixApplied,
  onUpdateUnitPrice,
}) => {
  const {
    bimWallSystem,
    bimRoofType,
    bimConstructionScope,
    setBimWallSystem,
    setBimRoofType,
    setBimConstructionScope,
    applyShnqAutoFix,
  } = useFloorplanStore();

  const { language, currency, usdToUzsRate } = usePreferencesStore();
  const isRu = language === 'ru';
  const isHomeowner = viewMode === 'homeowner';

  const [isShnqExpanded, setIsShnqExpanded] = useState(true);
  const [openGroups, setOpenGroups] = useState<Record<BimAssemblyGroupId, boolean>>({
    foundation: true,
    masonry: true,
    flooring: true,
    finishes: true,
    openings_roof: true,
    furniture: true,
  });

  // Inline unit price editing state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingInputValue, setEditingInputValue] = useState<string>('');

  const toggleGroup = (id: BimAssemblyGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startPriceEdit = (item: BimTakeoffLineItem) => {
    const displayedVal =
      currency === 'UZS'
        ? Math.round(item.unitPriceUsd * usdToUzsRate)
        : Number(item.unitPriceUsd.toFixed(2));
    setEditingItemId(item.id);
    setEditingInputValue(String(displayedVal));
  };

  const commitPriceEdit = (item: BimTakeoffLineItem) => {
    const cleaned = editingInputValue.replace(/\s+/g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    if (!isNaN(parsed) && parsed >= 0) {
      const usdVal = convertToUsd(parsed, currency, usdToUzsRate);
      onUpdateUnitPrice(item.priceKey, usdVal, Boolean(item.isFurniture));
    }
    setEditingItemId(null);
  };

  const handleAutoFix = () => {
    const res = applyShnqAutoFix();
    const parts: string[] = [];
    if (res.ceilingFixed) {
      parts.push(isRu ? 'потолок → 2.80 м' : 'shift → 2.80 m');
    }
    if (res.wallsUpgraded > 0) {
      const mm = bimWallSystem === 'brick_380' ? 380 : 300;
      parts.push(
        isRu
          ? `${res.wallsUpgraded} наруж. стен → ${mm} мм`
          : `${res.wallsUpgraded} ta tashqi devor → ${mm} mm`
      );
    }
    if (res.windowsWidened > 0) {
      parts.push(
        isRu
          ? `${res.windowsWidened} окон расширены`
          : `${res.windowsWidened} ta deraza kengaytirildi`
      );
    }
    const msg =
      parts.length > 0
        ? `${
            isHomeowner
              ? isRu
                ? 'Авто-улучшение выполнено:'
                : 'Avto-to‘g‘rilash bajarildi:'
              : isRu
              ? 'SHNQ авто-исправление:'
              : 'SHNQ avto-tuzatish:'
          } ${parts.join(', ')}`
        : isRu
        ? 'Автоматически исправляемых пунктов не найдено'
        : 'Avtomatik to‘g‘rilanadigan band topilmadi';
    onAutoFixApplied(msg);
  };

  const scoreColorClass =
    shnqReport.score >= 85
      ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 border-emerald-500/35'
      : shnqReport.score >= 65
      ? 'text-amber-600 dark:text-amber-300 bg-amber-500/15 border-amber-500/35'
      : 'text-rose-600 dark:text-rose-400 bg-rose-500/15 border-rose-500/35';

  const scoreBarClass =
    shnqReport.score >= 85
      ? 'bg-emerald-500'
      : shnqReport.score >= 65
      ? 'bg-amber-500'
      : 'bg-rose-500';

  const renderUnitPriceCell = (item: BimTakeoffLineItem) => {
    const isEditing = editingItemId === item.id;
    if (isEditing) {
      return (
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={editingInputValue}
          onChange={(e) => setEditingInputValue(e.target.value)}
          onBlur={() => commitPriceEdit(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitPriceEdit(item);
            if (e.key === 'Escape') setEditingItemId(null);
          }}
          className="w-28 text-right px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-cyan-500 text-slate-900 dark:text-white font-mono text-xs focus:outline-none shadow-xs"
        />
      );
    }
    return (
      <button
        type="button"
        onClick={() => startPriceEdit(item)}
        title={getTranslation(language, 'editPricePrompt')}
        className="inline-flex items-center gap-1 font-mono text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-400 border-b border-dashed border-slate-300 dark:border-slate-700 hover:border-cyan-500 transition cursor-pointer group"
      >
        <span>{formatPrice(item.unitPriceUsd, currency, language, usdToUzsRate)}</span>
        <Pencil className="w-2.5 h-2.5 opacity-40 group-hover:opacity-100 text-cyan-500 print:hidden" />
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* 1. STRUCTURAL SETTINGS BAR (Homeowner Plain vs Pro SRN)           */}
      {/* ================================================================= */}
      <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-xs">
              {isHomeowner ? <Home className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">
                {isHomeowner
                  ? getTranslation(language, 'homeownerSettingsTitle')
                  : getTranslation(language, 'bimSettingsBarTitle')}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isHomeowner
                  ? getTranslation(language, 'homeownerSettingsSubtitle')
                  : getTranslation(language, 'bimSettingsBarSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onExportRevitCsv}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm shadow-emerald-700/20 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>
              {isHomeowner
                ? getTranslation(language, 'homeownerExportExcelBtn')
                : 'Smeta_Revit_SRN.csv'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          {/* Wall Material Selector */}
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Layers className="w-3 h-3 text-cyan-500" />
              <span>
                {isHomeowner
                  ? getTranslation(language, 'homeownerWallLabel')
                  : getTranslation(language, 'bimWallSystemLabel')}
              </span>
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  {
                    id: 'brick_380',
                    label: isHomeowner
                      ? getTranslation(language, 'homeownerWallBrick')
                      : getTranslation(language, 'bimWallBrick380'),
                  },
                  {
                    id: 'gazoblok_300',
                    label: isHomeowner
                      ? getTranslation(language, 'homeownerWallGazoblok')
                      : getTranslation(language, 'bimWallGazoblok300'),
                  },
                ] as Array<{ id: BimWallSystem; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBimWallSystem(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    bimWallSystem === opt.id
                      ? 'bg-cyan-600 text-white border-cyan-500 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Roof Type Selector */}
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Home className="w-3 h-3 text-amber-500" />
              <span>
                {isHomeowner
                  ? getTranslation(language, 'homeownerRoofLabel')
                  : getTranslation(language, 'bimRoofTypeLabel')}
              </span>
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'metal_tile', label: getTranslation(language, 'bimRoofMetalTile') },
                  { id: 'profnastil', label: getTranslation(language, 'bimRoofProfnastil') },
                  { id: 'flat_roof', label: getTranslation(language, 'bimRoofFlat') },
                ] as Array<{ id: BimRoofType; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={bimConstructionScope === 'renovation_only'}
                  onClick={() => setBimRoofType(opt.id)}
                  className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer truncate disabled:opacity-40 ${
                    bimRoofType === opt.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-amber-500/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Construction Scope Selector */}
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Hammer className="w-3 h-3 text-emerald-500" />
              <span>
                {isHomeowner
                  ? getTranslation(language, 'homeownerScopeLabel')
                  : getTranslation(language, 'bimScopeLabel')}
              </span>
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  {
                    id: 'full_build',
                    label: isHomeowner
                      ? getTranslation(language, 'homeownerScopeFullBuild')
                      : getTranslation(language, 'bimScopeFullBuild'),
                  },
                  {
                    id: 'renovation_only',
                    label: isHomeowner
                      ? getTranslation(language, 'homeownerScopeRenovation')
                      : getTranslation(language, 'bimScopeRenovation'),
                  },
                ] as Array<{ id: BimConstructionScope; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBimConstructionScope(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer truncate ${
                    bimConstructionScope === opt.id
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-500/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 2. VALIDATION PANEL ("Uy qulayligi tekshiruvi" vs "SHNQ Pro")     */}
      {/* ================================================================= */}
      <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsShnqExpanded((prev) => !prev)}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <div
              className={`px-3 py-1.5 rounded-xl border font-mono font-black text-base flex items-center gap-1.5 ${scoreColorClass}`}
            >
              <ShieldCheck className="w-4.5 h-4.5 shrink-0" />
              <span>{shnqReport.score}%</span>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition">
                  {isHomeowner
                    ? getTranslation(language, 'homeownerComfortTitle')
                    : getTranslation(language, 'shnqPanelTitle')}
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  ✓ {shnqReport.passedCount}
                </span>
                {shnqReport.warningCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    ! {shnqReport.warningCount}
                  </span>
                )}
                {shnqReport.failCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                    ✕ {shnqReport.failCount}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isHomeowner
                  ? getTranslation(language, 'homeownerComfortSubtitle')
                  : getTranslation(language, 'shnqPanelSubtitle')}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {shnqReport.canAutoFix && (
              <button
                type="button"
                onClick={handleAutoFix}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white shadow-md shadow-orange-500/20 transition cursor-pointer print:hidden"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>
                  {isHomeowner
                    ? getTranslation(language, 'homeownerAutoFixBtn')
                    : getTranslation(language, 'shnqAutoFixBtn')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsShnqExpanded((prev) => !prev)}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition cursor-pointer print:hidden"
            >
              {isShnqExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Compliance Progress Bar */}
        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-500 ${scoreBarClass}`}
            style={{ width: `${shnqReport.score}%` }}
          />
        </div>

        {isShnqExpanded && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {shnqReport.checks.map((ch) => {
              const isPass = ch.status === 'pass';
              const isWarn = ch.status === 'warning';
              return (
                <div
                  key={ch.id}
                  className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                    isPass
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
                      : isWarn
                      ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60'
                      : 'bg-rose-50/80 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/60'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {isPass ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : isWarn ? (
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500" />
                    )}
                  </div>

                  {isHomeowner ? (
                    <div className="flex-1 min-w-0">
                      <span className="font-semibold text-slate-900 dark:text-white leading-snug block">
                        {isRu ? ch.homeownerMsgRu : ch.homeownerMsgUz}
                      </span>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {isRu ? ch.titleRu : ch.titleUz}
                        </span>
                        <span className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                          {ch.clause}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                        <span className="text-slate-700 dark:text-slate-300">
                          {isRu ? 'Факт:' : 'Amalda:'}{' '}
                          <strong className="font-mono">
                            {isRu ? ch.measuredRu : ch.measuredUz}
                          </strong>
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {isRu ? 'Норма:' : 'Me’yor:'}{' '}
                          <strong className="font-mono">
                            {isRu ? ch.requiredRu : ch.requiredUz}
                          </strong>
                        </span>
                      </div>
                      {(ch.recommendationUz || ch.recommendationRu) && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 pt-0.5">
                          {isRu ? ch.recommendationRu : ch.recommendationUz}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* 3. 6-SECTION COLLAPSIBLE MATERIAL TAKEOFF SCHEDULE                */}
      {/* ================================================================= */}
      <div className="space-y-3">
        {/* Pro-only Technical BIM Geometry Metrics Strip */}
        {!isHomeowner && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                {getTranslation(language, 'bimMetricMasonryVol')}
              </span>
              <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                {takeoff.metrics.totalMasonryVolumeM3} m³
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                {getTranslation(language, 'bimMetricFinishFaces')}
              </span>
              <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                {takeoff.metrics.interiorFinishFacesSqm} m²
              </span>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                {getTranslation(language, 'bimMetricRoofArea')}
              </span>
              <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                {bimConstructionScope === 'full_build'
                  ? `${takeoff.metrics.roofSurfaceAreaSqm} m²`
                  : '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500/15 via-teal-500/10 to-cyan-500/15 border border-emerald-500/40">
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>{getTranslation(language, 'bimMetricGrandTotal')}</span>
              </span>
              <span className="text-base font-black font-mono text-emerald-800 dark:text-emerald-200">
                {formatPrice(takeoff.grandTotalUsd, currency, language, usdToUzsRate)}
              </span>
            </div>
          </div>
        )}

        {/* Helpful inline price hint for homeowners */}
        {isHomeowner && (
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400 print:hidden">
            <span>{getTranslation(language, 'homeownerPriceEditHint')}</span>
          </div>
        )}

        {/* 6 Collapsible Sections */}
        {takeoff.assemblies.map((assembly) => {
          const isOpen = openGroups[assembly.id];
          const isSkipped = !assembly.includedInScope;

          // In Homeowner Renovation-only mode, skip completely hidden structural sections cleanly
          if (isHomeowner && isSkipped) return null;

          const sectionTitle = isHomeowner
            ? isRu
              ? assembly.homeownerTitleRu
              : assembly.homeownerTitleUz
            : isRu
            ? assembly.titleRu
            : assembly.titleUz;
          const sectionSubtitle = isHomeowner
            ? isRu
              ? assembly.homeownerSubtitleRu
              : assembly.homeownerSubtitleUz
            : isRu
            ? assembly.subtitleRu
            : assembly.subtitleUz;

          return (
            <div
              key={assembly.id}
              className={`bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs ${
                isSkipped ? 'opacity-65' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => toggleGroup(assembly.id)}
                className="w-full px-4 sm:px-5 py-3.5 bg-slate-50/90 dark:bg-slate-900/95 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {!isHomeowner && (
                    <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 shrink-0">
                      {assembly.srnRef}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {sectionTitle}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {sectionSubtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {isSkipped ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {getTranslation(language, 'bimExcludedInRenovation')}
                    </span>
                  ) : (
                    <span className="text-xs sm:text-sm font-mono font-black text-slate-900 dark:text-white">
                      {formatPrice(assembly.subtotalUsd, currency, language, usdToUzsRate)}
                    </span>
                  )}
                  <span className="text-slate-400 print:hidden">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </div>
              </button>

              {isOpen && !isSkipped && (
                <div className="overflow-x-auto">
                  {assembly.items.length === 0 ? (
                    <div className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                      {isRu
                        ? 'В этом разделе пока нет элементов.'
                        : 'Ushbu bo‘limda hozircha elementlar mavjud emas.'}
                    </div>
                  ) : isHomeowner ? (
                    /* CLEAN 4-COLUMN HOMEOWNER TABLE */
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider">
                          <th className="py-2.5 px-4 font-semibold">
                            {getTranslation(language, 'homeownerColMaterial')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {getTranslation(language, 'homeownerColQty')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {getTranslation(language, 'homeownerColUnitPrice')}
                          </th>
                          <th className="py-2.5 px-4 font-semibold text-right">
                            {getTranslation(language, 'homeownerColTotal')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {assembly.items.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                          >
                            <td className="py-3 px-4 min-w-[220px]">
                              <span className="font-bold text-slate-900 dark:text-white block text-[13px]">
                                {isRu ? item.homeownerNameRu : item.homeownerNameUz}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                                {isRu ? item.homeownerNoteRu : item.homeownerNoteUz}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap text-[13px]">
                              {formatCleanQuantity(item.grossQty)}{' '}
                              <span className="text-slate-500 dark:text-slate-400 font-sans font-semibold text-xs">
                                {isRu ? item.unitRu : item.unitUz}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              {renderUnitPriceCell(item)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap text-[13px]">
                              {formatPrice(item.totalCostUsd, currency, language, usdToUzsRate)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    /* FULL 7-COLUMN PRO / PRORAB SRN 4.02 TABLE */
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider">
                          <th className="py-2.5 px-4 font-semibold">
                            {getTranslation(language, 'bimColSrnCode')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold">
                            {getTranslation(language, 'bimColElement')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {getTranslation(language, 'bimColNetQty')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {getTranslation(language, 'bimColWaste')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {getTranslation(language, 'bimColGrossQty')}
                          </th>
                          <th className="py-2.5 px-3 font-semibold text-right">
                            {getTranslation(language, 'colUnitPrice')}
                          </th>
                          <th className="py-2.5 px-4 font-semibold text-right">
                            {getTranslation(language, 'colSubtotal')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {assembly.items.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                          >
                            <td className="py-2.5 px-4 font-mono text-[11px] font-semibold text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
                              {item.srnCode}
                            </td>
                            <td className="py-2.5 px-3 min-w-[210px]">
                              <span className="font-semibold text-slate-900 dark:text-white block">
                                {isRu ? item.nameRu : item.nameUz}
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                                {isRu ? item.layerDetailRu : item.layerDetailUz}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {formatCleanQuantity(item.netQty)}{' '}
                              {isRu ? item.unitRu : item.unitUz}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap">
                              {item.wastePct > 0 ? `+${item.wastePct}%` : '0%'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {formatCleanQuantity(item.grossQty)}{' '}
                              {isRu ? item.unitRu : item.unitUz}
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              {renderUnitPriceCell(item)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {formatPrice(item.totalCostUsd, currency, language, usdToUzsRate)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
