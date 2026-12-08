import { EstimateSummary } from './estimator';
import { RevitSrnTakeoffResult } from './revitSrnEngine';
import { ShnqAuditReport } from './shnqValidator';
import { Currency, Language } from '@/store/usePreferencesStore';
import { formatPrice } from './currency';
import { materialNames, furnitureNames } from './i18n';

/**
 * Generates and downloads a clean, Excel-compatible CSV file with UTF-8 BOM.
 */
export function exportEstimateToCsv(
  summary: EstimateSummary,
  projectName = 'ArchStudio Project',
  currency: Currency = 'UZS',
  language: Language = 'uz',
  rate = 12800
): void {
  const rows: string[][] = [];
  const currLabel = currency === 'USD' ? 'USD ($)' : language === 'uz' ? 'UZS (so‘m)' : 'UZS (сум)';

  // Header & Metadata
  rows.push([
    language === 'uz'
      ? 'ARCHSTUDIO 3D - QURILISH SMETASI VA MATERIALLAR RO‘YXATI (BOM)'
      : 'ARCHSTUDIO 3D - СМЕТА НА РЕМОНТ И ВЕДОМОСТЬ МАТЕРИАЛОВ (BOM)',
  ]);
  rows.push([language === 'uz' ? 'Loyiha Nomi' : 'Название Проекта', projectName]);
  rows.push([language === 'uz' ? 'Sana' : 'Дата', new Date().toLocaleDateString()]);
  rows.push([language === 'uz' ? 'Valyuta' : 'Валюта', currLabel]);
  rows.push([language === 'uz' ? 'Isrof / Zaxira' : 'Запас на обрезку', `${Math.round(summary.wasteFactor * 100)}%`]);
  rows.push([]);

  // Top KPI Summary
  rows.push([language === 'uz' ? 'LOYIHANING ASOSIY KO‘RSATKICHLARI' : 'ОСНОВНЫЕ МЕТРИКИ ПРОЕКТА']);
  rows.push([language === 'uz' ? 'Pol Maydoni' : 'Площадь Пола', `${summary.totalFloorArea.toFixed(1)} m²`]);
  rows.push([language === 'uz' ? 'Yalpi Devor Maydoni' : 'Общая Площадь Стен', `${summary.totalGrossWallArea.toFixed(1)} m²`]);
  rows.push([language === 'uz' ? 'Eshik va Deraza O‘ymalari' : 'Вычет Проемов', `-${summary.totalOpeningsArea.toFixed(1)} m²`]);
  rows.push([language === 'uz' ? 'Sof Pardozlanadigan Yuza' : 'Чистая Площадь Стен', `${summary.totalNetWallArea.toFixed(1)} m²`]);
  rows.push([]);

  // Section 1: Wall Finishes
  rows.push([language === 'uz' ? '1. DEVOR PARDOZLASH (GULQOG‘OZ VA BO‘YOQ)' : '1. ОТДЕЛКА СТЕН (ОБОИ И КРАСКА)']);
  rows.push([
    language === 'uz' ? 'Material Nomi' : 'Материал',
    language === 'uz' ? 'Turi' : 'Тип',
    language === 'uz' ? 'Sof Maydon (m²)' : 'Чистая Площадь (м²)',
    language === 'uz' ? 'Zaxira Bilan (m²)' : 'С Запасом (м²)',
    language === 'uz' ? 'Miqdor' : 'Кол-во',
    language === 'uz' ? 'Birlik' : 'Ед.',
    `${language === 'uz' ? 'Birlik Narxi' : 'Цена за ед.'} (${currLabel})`,
    `${language === 'uz' ? 'Jami Narxi' : 'Сумма'} (${currLabel})`,
  ]);

  summary.wallFinishItems.forEach((item) => {
    const name = materialNames[item.materialId]?.[language] || item.materialName;
    rows.push([
      `"${name}"`,
      item.category.toUpperCase(),
      item.netArea.toFixed(2),
      item.reserveArea.toFixed(2),
      item.requiredUnits.toString(),
      item.unit,
      formatPrice(item.unitPrice, currency, language, rate),
      formatPrice(item.totalPrice, currency, language, rate),
    ]);
  });
  rows.push([]);

  // Section 2: Flooring & Ceiling
  rows.push([language === 'uz' ? '2. POL VA SHIFT QOPLAMALARI' : '2. НАПОЛЬНЫЕ И ПОТОЛОЧНЫЕ ПОКРЫТИЯ']);
  rows.push([
    language === 'uz' ? 'Yuza' : 'Поверхность',
    language === 'uz' ? 'Material Nomi' : 'Материал',
    language === 'uz' ? 'Sof Maydon (m²)' : 'Чистая Площадь (м²)',
    language === 'uz' ? 'Zaxira Bilan (m²)' : 'С Запасом (м²)',
    `${language === 'uz' ? 'Narxi / m²' : 'Цена за м²'} (${currLabel})`,
    `${language === 'uz' ? 'Jami Narxi' : 'Сумма'} (${currLabel})`,
  ]);

  summary.surfaceFinishItems.forEach((item) => {
    const name = materialNames[item.materialId]?.[language] || item.materialName;
    rows.push([
      item.type.toUpperCase(),
      `"${name}"`,
      item.netArea.toFixed(2),
      item.reserveArea.toFixed(2),
      formatPrice(item.unitPrice, currency, language, rate),
      formatPrice(item.totalPrice, currency, language, rate),
    ]);
  });
  rows.push([]);

  // Section 3: Furniture & Curtains
  if (summary.furnitureItems.length > 0) {
    rows.push([language === 'uz' ? '3. MEBEL, YORITGICH VA PARDALAR' : '3. МЕБЕЛЬ, СВЕТ И ШТОРЫ']);
    rows.push([
      language === 'uz' ? 'Jihoz Nomi' : 'Наименование',
      language === 'uz' ? 'Kategoriya' : 'Категория',
      language === 'uz' ? 'O‘lchamlari (K × B × Ch m)' : 'Габариты (Ш × В × Г м)',
      language === 'uz' ? 'Soni' : 'Кол-во',
      `${language === 'uz' ? 'Dona Narxi' : 'Цена за шт.'} (${currLabel})`,
      `${language === 'uz' ? 'Jami Narxi' : 'Сумма'} (${currLabel})`,
    ]);

    summary.furnitureItems.forEach((item) => {
      const name = furnitureNames[item.catalogId]?.[language] || item.name;
      const dim = `${item.dimensions.width}m × ${item.dimensions.height}m × ${item.dimensions.depth}m`;
      rows.push([
        `"${name}"`,
        item.category.toUpperCase(),
        dim,
        item.quantity.toString(),
        formatPrice(item.unitPrice, currency, language, rate),
        formatPrice(item.totalPrice, currency, language, rate),
      ]);
    });
    rows.push([]);
  }

  // Section 4: Room-by-Room Distribution
  if (summary.roomEstimates && summary.roomEstimates.length > 0) {
    rows.push([
      language === 'uz'
        ? '4. XONALAR KESIMIDA TAQSIMOT VA XARAJATLAR'
        : '4. ПОКОМНАТНОЕ РАСПРЕДЕЛЕНИЕ И ЗАТРАТЫ',
    ]);
    rows.push([
      language === 'uz' ? 'Xona Nomi' : 'Комната',
      language === 'uz' ? 'Pol Maydoni (m²)' : 'Площадь (м²)',
      language === 'uz' ? 'Sof Devor (m²)' : 'Стены нетто (м²)',
      `${language === 'uz' ? 'Materiallar' : 'Материалы'} (${currLabel})`,
      `${language === 'uz' ? 'Mebel & Jihoz' : 'Мебель'} (${currLabel})`,
      `${language === 'uz' ? 'Xona Jami' : 'Итого по комнате'} (${currLabel})`,
    ]);

    summary.roomEstimates.forEach((re) => {
      rows.push([
        `"${re.roomName}"`,
        re.floorArea.toFixed(1),
        re.netWallArea.toFixed(1),
        formatPrice(re.materialsSubtotal, currency, language, rate),
        formatPrice(re.furnitureSubtotal, currency, language, rate),
        formatPrice(re.subtotal, currency, language, rate),
      ]);
    });
    rows.push([]);
  }

  // Grand Totals
  rows.push([language === 'uz' ? 'MOLIYAVIY XULOSA' : 'ИТОГОВЫЙ БЮДЖЕТ']);
  rows.push([
    language === 'uz' ? 'Pardozlash Materiallari Jami' : 'Итого Отделка',
    formatPrice(summary.finishingMaterialsSubtotal, currency, language, rate),
  ]);
  rows.push([
    language === 'uz' ? 'Mebel va Bezaklar Jami' : 'Итого Мебель и Свет',
    formatPrice(summary.furnitureSubtotal, currency, language, rate),
  ]);
  rows.push([
    language === 'uz' ? 'UMUMIY SMETA BYUDJETI' : 'ОБЩАЯ СМЕТА РЕМОНТА',
    formatPrice(summary.grandTotal, currency, language, rate),
  ]);

  // Convert to CSV string with \r\n
  const csvContent = '\uFEFF' + rows.map((e) => e.join(',')).join('\r\n');

  // Trigger browser download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `ArchStudio_Smeta_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Triggers clean print mode for print/PDF export
 */
export function printEstimateReport(): void {
  window.print();
}

/**
 * Exports the full Revit BIM + SRN 4.02.xx Material Takeoff Schedule + SHNQ 2.08.01-24 Compliance Report
 * as Smeta_Revit_SRN.csv with UTF-8 BOM so Excel opens Uzbek & Russian Cyrillic cleanly.
 */
export function exportRevitSrnToCsv(
  takeoff: RevitSrnTakeoffResult,
  shnqReport: ShnqAuditReport,
  projectName = 'ArchStudio Project',
  currency: Currency = 'UZS',
  language: Language = 'uz',
  rate = 12800
): void {
  const isRu = language === 'ru';
  const rows: string[][] = [];
  const currLabel = currency === 'USD' ? 'USD ($)' : isRu ? 'UZS (сум)' : 'UZS (so‘m)';
  const csvEsc = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

  rows.push([
    csvEsc(
      isRu
        ? 'ARCHSTUDIO 3D — REVIT BIM ВЕДОМОСТЬ МАТЕРИАЛОВ (SRN 4.02.xx) И ЭКСПЕРТИЗА SHNQ 2.08.01-24'
        : 'ARCHSTUDIO 3D — REVIT BIM MATERIALLAR SMETASI (SRN 4.02.xx) VA SHNQ 2.08.01-24 EKSPERTIZASI'
    ),
  ]);
  rows.push([csvEsc(isRu ? 'Проект' : 'Loyiha'), csvEsc(projectName)]);
  rows.push([csvEsc(isRu ? 'Дата' : 'Sana'), csvEsc(new Date().toLocaleDateString())]);
  rows.push([
    csvEsc(isRu ? 'Система стен' : 'Devor tizimi'),
    csvEsc(
      takeoff.wallSystem === 'brick_380'
        ? isRu
          ? 'Кирпич 380мм / 120мм (SRN 4.02.08)'
          : 'Pishgan g‘isht 380mm / 120mm (SRN 4.02.08)'
        : isRu
        ? 'Газоблок D500 300мм / 150мм (SRN 4.02.08)'
        : 'Gazoblok D500 300mm / 150mm (SRN 4.02.08)'
    ),
  ]);
  rows.push([
    csvEsc(isRu ? 'Объем строительства' : 'Qurilish ko‘lami'),
    csvEsc(
      takeoff.constructionScope === 'full_build'
        ? isRu
          ? 'Полное строительство дома'
          : 'To‘liq uy qurilishi'
        : isRu
        ? 'Только отделка / ремонт'
        : 'Faqat ta’mir (Remont)'
    ),
  ]);
  rows.push([csvEsc(isRu ? 'Валюта' : 'Valyuta'), csvEsc(currLabel)]);
  rows.push([
    csvEsc('SHNQ 2.08.01-24 Ball'),
    csvEsc(
      `${shnqReport.score}% (${shnqReport.passedCount}/${shnqReport.totalCount} ${
        isRu ? 'пройдено' : 'muvofiq'
      })`
    ),
  ]);
  rows.push([]);

  // Table Headers
  rows.push([
    csvEsc(isRu ? 'Код SRN' : 'SRN Kodi'),
    csvEsc(isRu ? 'Сборка Revit / Элемент' : 'Revit Element / Qatlam'),
    csvEsc(isRu ? 'Спецификация слоя' : 'Qatlam tafsiloti'),
    csvEsc(isRu ? 'Чистое кол-во' : 'Sof miqdor'),
    csvEsc(isRu ? 'Запас %' : 'Isrof %'),
    csvEsc(isRu ? 'Итого кол-во' : 'Jami miqdor'),
    csvEsc(isRu ? 'Ед. изм.' : 'Birlik'),
    csvEsc(`${isRu ? 'Цена за ед.' : 'Birlik narxi'} (${currLabel})`),
    csvEsc(`${isRu ? 'Сумма' : 'Jami summa'} (${currLabel})`),
  ]);

  for (const assembly of takeoff.assemblies) {
    if (!assembly.includedInScope && assembly.items.length === 0) continue;
    rows.push([]);
    rows.push([
      csvEsc(assembly.srnRef),
      csvEsc(isRu ? assembly.titleRu : assembly.titleUz),
      csvEsc(isRu ? assembly.subtitleRu : assembly.subtitleUz),
      '',
      '',
      '',
      '',
      csvEsc(isRu ? 'Подытог:' : 'Bo‘lim jami:'),
      csvEsc(formatPrice(assembly.subtotalUsd, currency, language, rate)),
    ]);

    for (const item of assembly.items) {
      rows.push([
        csvEsc(item.srnCode),
        csvEsc(isRu ? item.nameRu : item.nameUz),
        csvEsc(isRu ? item.layerDetailRu : item.layerDetailUz),
        csvEsc(item.netQty),
        csvEsc(`${item.wastePct}%`),
        csvEsc(item.grossQty),
        csvEsc(isRu ? item.unitRu : item.unitUz),
        csvEsc(formatPrice(item.unitPriceUsd, currency, language, rate)),
        csvEsc(formatPrice(item.totalCostUsd, currency, language, rate)),
      ]);
    }
  }

  rows.push([]);
  rows.push([
    csvEsc('TOTAL'),
    csvEsc(isRu ? 'ИТОГОВЫЙ БЮДЖЕТ (REVIT BIM + SRN 4.02)' : 'UMUMIY SMETA (REVIT BIM + SRN 4.02)'),
    '',
    '',
    '',
    '',
    '',
    '',
    csvEsc(formatPrice(takeoff.grandTotalUsd, currency, language, rate)),
  ]);

  // SHNQ Compliance Section
  rows.push([]);
  rows.push([
    csvEsc('SHNQ 2.08.01-24 / 2.01.05-24'),
    csvEsc(isRu ? 'ОТЧЕТ АРХИТЕКТУРНОЙ ЭКСПЕРТИЗЫ' : 'ARXITEKTURA EKSPERTIZASI HISOBOTI'),
  ]);
  for (const ch of shnqReport.checks) {
    rows.push([
      csvEsc(ch.clause),
      csvEsc(isRu ? ch.titleRu : ch.titleUz),
      csvEsc(ch.status.toUpperCase()),
      csvEsc(isRu ? ch.measuredRu : ch.measuredUz),
      csvEsc(isRu ? ch.requiredRu : ch.requiredUz),
      csvEsc((isRu ? ch.recommendationRu : ch.recommendationUz) || 'OK'),
    ]);
  }

  const csvContent = '\uFEFF' + rows.map((r) => r.join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'Smeta_Revit_SRN.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
