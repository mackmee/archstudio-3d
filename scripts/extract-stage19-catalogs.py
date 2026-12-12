#!/usr/bin/env python3
"""
Stage 19 Automated Catalog Extractor:
  1. 40 IMZO Uzbekistan Window Photos (uzbekiston_derazalar_katalogi_40_model.pdf)
     -> public/assets/windows/win_01.jpg .. win_40.jpg
  2. 20 Clean AGT Turkey & Frente 3D Fluted Wall Panels (wallpanels1.pdf)
     -> public/assets/wallpanels/<id>.jpg (768x768 seamless) + thumbs/<id>.jpg (256x256)
     -> src/data/wallPanelsCatalog.ts
  3. 26 Curated Shkaflar + 26 Curated Stenkalar (shkaflar.pdf, stenka1.pdf, stenka2.pdf, stanka4.pdf)
     -> public/assets/furniture/shkaflar/<id>.jpg + stenkalar/<id>.jpg (320x240)
     -> src/data/cabinetsCatalog.ts
  4. QA contact sheets in <scratch>/ for visual inspection.
"""

import json
import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy.ndimage import gaussian_filter

ROOT = Path("/Users/abrorbeksattarov/uy-3d-dizayn")
BRAIN = Path(
    "/Users/abrorbeksattarov/.gemini/antigravity/brain/96f2a3b8-4721-4da7-b51e-9908e6a0821b"
)
SCRATCH = BRAIN / "scratch"
RENDER_DIR = SCRATCH / "stage19_rendered"

WIN_OUT = ROOT / "public" / "assets" / "windows"
WP_OUT = ROOT / "public" / "assets" / "wallpanels"
WP_THUMBS = WP_OUT / "thumbs"
SHKAF_OUT = ROOT / "public" / "assets" / "furniture" / "shkaflar"
STENKA_OUT = ROOT / "public" / "assets" / "furniture" / "stenkalar"

WP_TS = ROOT / "src" / "data" / "wallPanelsCatalog.ts"
CAB_TS = ROOT / "src" / "data" / "cabinetsCatalog.ts"

USD_TO_UZS = 12800.0


def flat_field_vertical(img: Image.Image, strength: float = 0.72) -> Image.Image:
    """Equalize vertical & horizontal glare on fluted slat strips while preserving true color & groove contrast."""
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    # Smooth strongly vertically and moderately horizontally so fine vertical slat grooves are 100% preserved!
    smooth_lum = gaussian_filter(lum, sigma=(max(20.0, h * 0.22), max(24.0, w * 0.28)), mode="reflect")
    mean_lum = float(np.mean(smooth_lum))
    if mean_lum < 2.0:
        return img
    gain = np.clip(mean_lum / np.maximum(smooth_lum, 8.0), 0.78, 1.32)
    blended = 1.0 + strength * (gain - 1.0)
    out = np.clip(arr * blended[:, :, None], 0, 255).astype(np.uint8)
    return Image.fromarray(out, mode="RGB")


def restore_faded_card(img: Image.Image) -> Image.Image:
    """Restores vivid natural contrast for Prom.uz out-of-stock ('Qolmagan') cards that had ~35% white overlay."""
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    # Inverse alpha blend against white (255) with alpha ~ 0.62 -> c_orig = (c - 255*(1-a)) / a
    alpha = 0.62
    restored = (arr - 255.0 * (1.0 - alpha)) / alpha
    restored = np.clip(restored, 0, 255).astype(np.uint8)
    im = Image.fromarray(restored, mode="RGB")
    im = ImageEnhance.Color(im).enhance(1.06)
    im = im.filter(ImageFilter.UnsharpMask(radius=0.9, percent=45, threshold=2))
    return im


def trim_white_margins(img: Image.Image, thresh: int = 247) -> Image.Image:
    arr = np.asarray(img.convert("RGB"))
    mask = np.any(arr < thresh, axis=2)
    rows = np.where(mask.mean(axis=1) > 0.03)[0]
    cols = np.where(mask.mean(axis=0) > 0.03)[0]
    if len(rows) > 20 and len(cols) > 20:
        return img.crop((int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1))
    return img


def fit_thumb(img: Image.Image, target_w: int = 320, target_h: int = 240, bg=(248, 250, 252)) -> Image.Image:
    img = trim_white_margins(img)
    canvas = Image.new("RGB", (target_w, target_h), bg)
    w, h = img.size
    pad = 6
    scale = min((target_w - pad * 2) / max(1, w), (target_h - pad * 2) / max(1, h))
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    res = img.resize((nw, nh), Image.Resampling.LANCZOS)
    res = res.filter(ImageFilter.UnsharpMask(radius=0.8, percent=40, threshold=2))
    canvas.paste(res, ((target_w - nw) // 2, (target_h - nh) // 2))
    return canvas


def dominant_hex(img: Image.Image) -> str:
    arr = np.asarray(img.resize((40, 40), Image.Resampling.BILINEAR).convert("RGB"), dtype=np.float32)
    r, g, b = np.median(arr.reshape(-1, 3), axis=0)
    return "#{:02x}{:02x}{:02x}".format(int(r), int(g), int(b))


# ===========================================================================
# PART 1: EXTRACT 40 IMZO WINDOW PHOTOS
# ===========================================================================
def extract_windows() -> None:
    WIN_OUT.mkdir(parents=True, exist_ok=True)
    im = Image.open(RENDER_DIR / "derazalar_p1.jpg").convert("RGB")
    arr = np.asarray(im)

    # Detect exact 5 dark-navy caption bars (r < 45, g < 60, b < 100 across middle 80% of page width)
    is_navy = (arr[:, 60:2320, 0] < 45) & (arr[:, 60:2320, 1] < 60) & (arr[:, 60:2320, 2] < 100)
    navy_row_frac = is_navy.mean(axis=1)
    cap_bars = []
    in_b, sy = False, 0
    for y in range(250, 1495):
        if navy_row_frac[y] > 0.35 and not in_b:
            in_b = True
            sy = y
        elif navy_row_frac[y] <= 0.35 and in_b:
            in_b = False
            if y - sy >= 20:
                cap_bars.append((sy, y))
    if in_b and 1495 - sy >= 20:
        cap_bars.append((sy, 1495))

    row_photo_ys = []
    prev_bottom = 256
    for cy0, cy1 in cap_bars[:5]:
        row_photo_ys.append((prev_bottom + 10, cy0 - 3))
        prev_bottom = cy1

    x0_grid, x1_grid = 58, 2324
    cell_w = (x1_grid - x0_grid) / 8.0

    thumbs = []
    for r, (ry0, ry1) in enumerate(row_photo_ys):
        for c in range(8):
            num = r * 8 + c + 1
            cx0 = int(round(x0_grid + c * cell_w)) + 8
            cx1 = int(round(x0_grid + (c + 1) * cell_w)) - 8
            crop = im.crop((cx0, ry0, cx1, ry1))
            crop = crop.resize((260, 180), Image.Resampling.LANCZOS)
            crop = crop.filter(ImageFilter.UnsharpMask(radius=0.8, percent=45, threshold=2))
            crop.save(WIN_OUT / f"win_{num:02d}.jpg", "JPEG", quality=88, optimize=True)
            thumbs.append((f"{num}", crop))

    # Build QA sheet
    sheet = Image.new("RGB", (8 * 160, 5 * 120), (242, 245, 249))
    draw = ImageDraw.Draw(sheet)
    for idx, (lbl, t) in enumerate(thumbs):
        r, c = divmod(idx, 8)
        sheet.paste(t.resize((150, 100), Image.Resampling.LANCZOS), (c * 160 + 5, r * 120 + 4))
        draw.text((c * 160 + 6, r * 120 + 106), f"IMZO #{lbl}", fill=(30, 41, 59))
    sheet.save(SCRATCH / "stage19_windows_sheet.jpg", "JPEG", quality=86)
    print(f"Extracted 40 IMZO window photos (exact row Ys: {row_photo_ys}) -> {WIN_OUT}")


# ===========================================================================
# PART 2: EXTRACT 20 CLEAN AGT & FRENTE 3D FLUTED WALL PANELS
# ===========================================================================
WP_COL_X = [(680, 1072), (1099, 1490), (1517, 1909)]
WP_ROW_Y = {
    1: [(783, 1148), (1479, 1844), (2147, 2512)],
    2: [(183, 548), (851, 1216), (1519, 1883), (2186, 2551)],
    3: [(222, 588)],
}

# (page, row, col, id, nameUz, nameRu, brand, thicknessMm, widthMm, heightMm, priceUzs, cropMode, ribCount)
# cropMode: 'studio_left' (x 0.21..0.55, y 0.17..0.90) | 'frente_full' (x 0.03..0.97, y 0.19..0.97)
#           | 'room_grey_top' | 'room_teak_top'
WALL_PANEL_SPECS = [
    (1, 0, 0, "wp_panel_agt_soft_white", "AGT Soft Touch White (Oq Reyka)", "AGT Soft Touch White (Белая рейка)", "AGT Turkey", 16, 120, 2800, 203190, "studio_left", 16),
    (1, 0, 1, "wp_panel_agt_glamorous_pacific", "AGT Glamorous Pacific (Zumrad Reyka)", "AGT Glamorous Pacific (Изумрудная рейка)", "AGT Turkey", 14, 120, 2800, 194220, "studio_left", 16),
    (1, 0, 2, "wp_panel_agt_natural_oak", "AGT Natural Touch Oak (Tabiiy Eman)", "AGT Natural Touch Oak (Натуральный дуб)", "AGT Turkey", 12, 120, 2800, 111800, "studio_narrow", 18),
    (1, 1, 0, "wp_panel_agt_teak_12", "AGT Teak 248 (Oltin Tik Reyka)", "AGT Teak 248 (Золотой тик)", "AGT Turkey", 12, 120, 2800, 81900, "studio_narrow", 18),
    (1, 1, 1, "wp_panel_agt_dolphin_grey", "AGT Dolphin Grey (To‘q Antratsit)", "AGT Dolphin Grey (Тёмный антрацит)", "AGT Turkey", 16, 120, 2800, 237640, "studio_left", 16),
    (1, 1, 2, "wp_panel_frente_anthracite", "Frente 3D Geometrik Panel (500×500)", "Frente 3D Геометрическая панель (500×500)", "Frente", 16, 500, 500, 405000, "frente_full", 0),
    (1, 2, 1, "wp_panel_agt_sahara_cream", "AGT Sahara Cream (Qaymoq Reyka)", "AGT Sahara Cream (Кремовая рейка)", "AGT Turkey", 14, 120, 2800, 194220, "studio_left", 16),
    (1, 2, 2, "wp_panel_agt_german_oak", "AGT German Oak (Nemis Emani)", "AGT German Oak (Немецкий дуб)", "AGT Turkey", 13, 120, 2800, 98800, "studio_narrow", 18),
    (2, 0, 0, "wp_panel_agt_pinky_daisy", "AGT Pinky Daisy (Pudra Pushti)", "AGT Pinky Daisy (Пудрово-розовый)", "AGT Turkey", 12, 120, 2800, 128700, "studio_left", 12),
    (2, 0, 1, "wp_panel_agt_pacific_wide", "AGT Glamorous Pacific (Keng Profil)", "AGT Glamorous Pacific (Широкий профиль)", "AGT Turkey", 12, 120, 2800, 128700, "studio_left", 10),
    (2, 0, 2, "wp_panel_agt_sahara_16", "AGT Sahara Cream 16mm (Qalin Profil)", "AGT Sahara Cream 16мм (Глубокий профиль)", "AGT Turkey", 16, 120, 2800, 237640, "studio_left", 14),
    (2, 1, 0, "wp_panel_agt_olive_slate", "AGT Soft Touch Olive Grey (Zaytun Kulrang)", "AGT Soft Touch Olive Grey (Оливково-серый)", "AGT Turkey", 16, 120, 2800, 219700, "room_grey_top", 16),
    (2, 1, 1, "wp_panel_agt_slate_grey_3p", "AGT Slate Grey 3P (Tosh Kulrang)", "AGT Slate Grey 3P (Каменно-серый)", "AGT Turkey", 16, 120, 2800, 262990, "studio_left", 12),
    (2, 1, 2, "wp_panel_agt_slate_coffee_3p", "AGT Slate Coffee 3P (Qahva-Tosh)", "AGT Slate Coffee 3P (Кофейный сланец)", "AGT Turkey", 14, 120, 2800, 228670, "studio_left", 12),
    (2, 2, 0, "wp_panel_agt_warm_teak_14", "AGT Warm Teak 3771 (Issiq Yog‘och)", "AGT Warm Teak 3771 (Тёплый тик)", "AGT Turkey", 14, 120, 2800, 107900, "room_teak_top", 16),
    (2, 2, 1, "wp_panel_agt_stone_grey", "AGT Stone Grey (Och Beton Kulrang)", "AGT Stone Grey (Светлый камень)", "AGT Turkey", 16, 120, 2800, 219700, "studio_left", 14),
    (2, 2, 2, "wp_panel_agt_texas_oak", "AGT Texas Oak (To‘q Yong‘oq Reyka)", "AGT Texas Oak (Тёмный орех)", "AGT Turkey", 14, 120, 2800, 180830, "studio_narrow", 16),
    (2, 3, 1, "wp_panel_agt_bute_white", "AGT Bute White (Ingichka Oq Reyka)", "AGT Bute White (Тонкая белая рейка)", "AGT Turkey", 10, 120, 2800, 78000, "studio_left", 22),
    (2, 3, 2, "wp_panel_agt_soft_black", "AGT Soft Touch Black (Mat Qora Reyka)", "AGT Soft Touch Black (Матовый чёрный)", "AGT Turkey", 16, 120, 2800, 203190, "studio_left", 16),
    (3, 0, 0, "wp_panel_agt_london_blues", "AGT London Blues (To‘q Ko‘k Reyka)", "AGT London Blues (Глубокий синий)", "AGT Turkey", 16, 120, 2800, 213720, "studio_left", 16),
    (3, 0, 1, "wp_panel_agt_relax_green", "AGT Soft Touch Relax Green (Yalpiz Yashil)", "AGT Soft Touch Relax Green (Мятно-зелёный)", "AGT Turkey", 10, 120, 2800, 100100, "studio_left", 10),
    (3, 0, 2, "wp_panel_agt_rustic_red", "AGT Rustic Red (Bordo Qizil Reyka)", "AGT Rustic Red (Бордовая рейка)", "AGT Turkey", 14, 120, 2800, 194220, "studio_left", 16),
]


def extract_wall_panels() -> None:
    WP_OUT.mkdir(parents=True, exist_ok=True)
    WP_THUMBS.mkdir(parents=True, exist_ok=True)
    pages = {p: Image.open(RENDER_DIR / f"wallpanels1_p{p}.jpg").convert("RGB") for p in (1, 2, 3)}

    records = []
    sheet_items = []

    for spec in WALL_PANEL_SPECS:
        pg, r, c, pid, name_uz, name_ru, brand, thick_mm, w_mm, h_mm, price_uzs, mode, ribs = spec
        x0, x1 = WP_COL_X[c]
        y0, y1 = WP_ROW_Y[pg][r]
        card = pages[pg].crop((x0, y0, x1, y1))
        cw, ch = card.size

        if mode == "studio_left":
            # Strictly pure vertical fluted slats — zero console table, zero mirror, zero plant, zero IN STOCK badge!
            crop = card.crop((int(cw * 0.22), int(ch * 0.175), int(cw * 0.545), int(ch * 0.90)))
            strip = flat_field_vertical(crop, strength=0.75)
            s1 = strip.resize((384, 768), Image.Resampling.LANCZOS)
            s2 = s1.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            tile = Image.new("RGB", (768, 768))
            tile.paste(s1, (0, 0))
            tile.paste(s2, (384, 0))
        elif mode == "studio_narrow":
            # Strictly inside pure vertical wood slats (zero left grey strip, zero right plant twigs!)
            crop = card.crop((int(cw * 0.21), int(ch * 0.18), int(cw * 0.405), int(ch * 0.88)))
            strip = flat_field_vertical(crop, strength=0.75)
            s1 = strip.resize((256, 768), Image.Resampling.LANCZOS)
            s2 = s1.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            tile = Image.new("RGB", (768, 768))
            tile.paste(s1, (0, 0))
            tile.paste(s2, (256, 0))
            tile.paste(s1, (512, 0))
        elif mode == "room_grey_top":
            crop = card.crop((int(cw * 0.04), int(ch * 0.18), int(cw * 0.45), int(ch * 0.65)))
            strip = flat_field_vertical(crop, strength=0.72)
            s1 = strip.resize((384, 768), Image.Resampling.LANCZOS)
            s2 = s1.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            tile = Image.new("RGB", (768, 768))
            tile.paste(s1, (0, 0))
            tile.paste(s2, (384, 0))
        elif mode == "room_teak_top":
            # Pure upper wood slat wall strictly above headboard & lamp!
            crop = card.crop((int(cw * 0.44), int(ch * 0.025), int(cw * 0.88), int(ch * 0.215)))
            strip = flat_field_vertical(crop, strength=0.72)
            s1 = strip.resize((384, 384), Image.Resampling.LANCZOS)
            s2 = s1.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            s3 = s1.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            s4 = s2.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            tile = Image.new("RGB", (768, 768))
            tile.paste(s1, (0, 0))
            tile.paste(s2, (384, 0))
            tile.paste(s3, (0, 384))
            tile.paste(s4, (384, 384))
        else:  # frente_full (500x500 geometric 3D panel)
            crop = card.crop((int(cw * 0.03), int(ch * 0.19), int(cw * 0.97), int(ch * 0.97)))
            tile = flat_field_vertical(crop, strength=0.55).resize((768, 768), Image.Resampling.LANCZOS)

        tile = tile.filter(ImageFilter.UnsharpMask(radius=1.0, percent=60, threshold=2))
        thumb = tile.resize((256, 256), Image.Resampling.LANCZOS)
        tile.save(WP_OUT / f"{pid}.jpg", "JPEG", quality=90, optimize=True)
        thumb.save(WP_THUMBS / f"{pid}.jpg", "JPEG", quality=86, optimize=True)

        dom_hex = dominant_hex(tile)
        sheet_items.append((name_uz[:22], thumb))

        # Area per panel in m² (AGT panel: 0.12m x 2.80m = 0.336 m²; Frente: 0.50m x 0.50m = 0.25 m²)
        panel_area_sqm = round((w_mm / 1000.0) * (h_mm / 1000.0), 3)
        price_usd_per_panel = round(price_uzs / USD_TO_UZS, 2)

        records.append(
            {
                "id": pid,
                "name": name_uz,
                "nameUz": name_uz,
                "nameRu": name_ru,
                "category": "wallpanel",
                "type": "pbr",
                "color": dom_hex,
                "roughness": 0.48 if "Soft Touch" in name_uz or "Supramat" in name_uz else 0.42,
                "metalness": 0.04,
                "tileSizeMeters": 0.5 if mode == "frente_full" else 0.72,
                "tileHeightMeters": 0.5 if mode == "frente_full" else 1.4,
                "seamlessWrap": "mirrored",
                "bumpScale": 0.036 if ribs > 0 else 0.028,
                "pricePerUnit": price_usd_per_panel,
                "priceUzsPerPanel": price_uzs,
                "panelAreaSqm": panel_area_sqm,
                "panelWidthMm": w_mm,
                "panelHeightMm": h_mm,
                "thicknessMm": thick_mm,
                "ribCount": ribs,
                "brand": brand,
                "dimensionsLabel": f"{w_mm}×{h_mm} mm" if mode == "frente_full" else f"{thick_mm} mm · 2800 mm",
                "unit": "sqm",
                "diffuseUrl": f"/assets/wallpanels/{pid}.jpg",
                "previewUrl": f"/assets/wallpanels/thumbs/{pid}.jpg",
                "source": "builtin",
                "description": f"{brand} · {thick_mm} mm · {price_uzs:,} so‘m".replace(",", " "),
            }
        )

    # QA Contact Sheet
    cols = 6
    rows = math.ceil(len(sheet_items) / cols)
    sheet = Image.new("RGB", (cols * 190, rows * 210), (242, 245, 249))
    draw = ImageDraw.Draw(sheet)
    for i, (lbl, tim) in enumerate(sheet_items):
        r, c = divmod(i, cols)
        sheet.paste(tim.resize((176, 176), Image.Resampling.LANCZOS), (c * 190 + 7, r * 210 + 5))
        draw.text((c * 190 + 8, r * 210 + 186), f"{i+1}. {lbl}", fill=(30, 41, 59))
    sheet.save(SCRATCH / "stage19_wallpanels_sheet.jpg", "JPEG", quality=86)

    # Write src/data/wallPanelsCatalog.ts
    ts = [
        "// Auto-generated by scripts/extract-stage19-catalogs.py (Stage 19)",
        "// 22 Clean AGT Turkey Fluted Wood/Matte Wall Panels & Frente 3D Panels",
        "import type { MaterialItem } from './materials';",
        "",
        f"export const WALL_PANELS_CATALOG: MaterialItem[] = {json.dumps(records, ensure_ascii=False, indent=2)};",
        "",
        "export const WALL_PANEL_NAMES: Record<string, { uz: string; ru: string }> = {",
    ]
    for r in records:
        ts.append(f"  {json.dumps(r['id'])}: {{ uz: {json.dumps(r['nameUz'], ensure_ascii=False)}, ru: {json.dumps(r['nameRu'], ensure_ascii=False)} }},")
    ts.append("};")
    ts.append("")
    WP_TS.write_text("\n".join(ts), encoding="utf-8")
    print(f"Extracted {len(records)} clean AGT/Frente wall panels -> {WP_TS}")


# ===========================================================================
# PART 3: EXTRACT 26 SHKAFLAR + 26 STENKALAR (ZERO JUNK / PIPES / ADS)
# ===========================================================================
PROM_COLS = [(433, 640), (660, 869), (889, 1097), (1118, 1325)]

# Exact image Y-bands per Prom.uz page (verified from rendered pages)
PROM_ROWS = {
    ("shkaflar", 1): [(525, 728), (985, 1205), (1435, 1650)],
    ("shkaflar", 2): [(46, 222), (455, 672), (892, 1110), (1348, 1564)],
    ("shkaflar", 3): [(345, 558), (766, 976), (1186, 1396), (1606, 1812)],
    ("shkaflar", 4): [(142, 355), (595, 795), (1055, 1255), (1515, 1715)],
    ("stenka1", 1): [(515, 728), (975, 1185), (1435, 1625)],
    ("stenka1", 2): [(46, 176), (442, 655), (898, 1105), (1362, 1565)],
    ("stenka2", 1): [(525, 718), (975, 1178), (1435, 1622)],
    ("stenka2", 2): [(455, 655), (900, 1100), (1355, 1555)],
    ("stanka4", 1): [(515, 728), (968, 1168), (1388, 1602)],
    ("stanka4", 2): [(378, 594), (835, 1025), (1285, 1480)],
    ("stanka4", 3): [(282, 496), (735, 948), (1192, 1395), (1648, 1820)],
    ("stanka4", 4): [(195, 408), (668, 845), (1120, 1295), (1572, 1745)],
}

# Curated 26 Clean Shkaflar (ZERO phone lockers, ZERO metal safes, ZERO potty racks, ZERO hardware rails, ZERO placeholders!)
SHKAFLAR_SPECS = [
    # (pdf, page, row, col, faded, id, nameUz, nameRu, brand, priceUzs, wM, hM, dM, dimLabel, cfg)
    ("shkaflar", 1, 0, 1, False, "shkaf_itm_173", "Kiyim shkafi ITM-173", "Шкаф для одежды ITM-173", "IRON TEHNO MED", 2800000, 0.90, 2.05, 0.52, "90×205×52 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#c8a986", "colorFacade": "#f5f4f0", "colorAccent": "#9c7e5e", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 0, 2, False, "shkaf_zaynab_kupe", "Sharaf Mebel «Zaynab» Shkaf-Kupe", "Шкаф-купе «Зайнаб» с зеркалом", "Prestige Room", 3590000, 1.85, 2.20, 0.55, "185×220×55 sm",
     {"archetype": "wardrobe_sliding", "colorBody": "#5c3d28", "colorFacade": "#8c6244", "colorAccent": "#26282e", "woodGrain": True, "glossy": False, "doorCount": 3, "drawerCount": 0, "hasMirror": True, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 0, 3, False, "shkaf_w307b_bookcase", "Klassik Kitob Shkafi W-307B", "Классический книжный шкаф W-307B", "Qora Bayir Savdo", 8875000, 1.45, 2.15, 0.45, "145×215×45 sm",
     {"archetype": "bookcase_classic_glass", "colorBody": "#73341c", "colorFacade": "#8a4124", "colorAccent": "#d4af37", "woodGrain": True, "glossy": True, "doorCount": 3, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": False}),
    ("shkaflar", 1, 1, 0, False, "shkaf_mebel_expo_antresol", "Keng Antresolli Shkaf (Bej)", "Шкаф с антресолью (Беж)", "Mebel Expo", 4600000, 2.10, 2.50, 0.58, "210×250×58 sm",
     {"archetype": "wardrobe_antresol", "colorBody": "#c8bba9", "colorFacade": "#dfd5c7", "colorAccent": "#23252a", "woodGrain": False, "glossy": False, "doorCount": 4, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 1, 1, False, "shkaf_03_antresol_mirror", "SHkaf 03 Oynali Antresolli", "Шкаф 03 с зеркалом и антресолью", "Bedroom Makon", 2500000, 1.60, 2.40, 0.55, "160×240×55 sm",
     {"archetype": "wardrobe_antresol", "colorBody": "#d9d4cc", "colorFacade": "#ece8e1", "colorAccent": "#1f242d", "woodGrain": False, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasMirror": True, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 1, 2, False, "shkaf_ldsp_white_200", "Oq Minimalist Shkaf 200×90", "Белый минималистичный шкаф 200×90", "Kids Ravon", 1450000, 0.90, 2.00, 0.50, "90×200×50 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#f1f3f5", "colorFacade": "#ffffff", "colorAccent": "#1e293b", "woodGrain": False, "glossy": True, "doorCount": 2, "drawerCount": 2, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 1, 3, False, "shkaf_sleep_interior_taupe", "Korpusli Shkaf (Grafit & Bej)", "Корпусный шкаф (Графит и Беж)", "Sleep Interior", 3850000, 1.80, 2.45, 0.56, "180×245×56 sm",
     {"archetype": "wardrobe_antresol", "colorBody": "#6b6863", "colorFacade": "#e4dfd7", "colorAccent": "#27272a", "woodGrain": False, "glossy": False, "doorCount": 3, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 2, 0, False, "shkaf_universal_196", "Universal Shkaf 196×75×37", "Универсальный шкаф 196×75×37", "Proxima Uy", 1609617, 0.75, 1.96, 0.37, "75×196×37 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#d8dce0", "colorFacade": "#f8fafc", "colorAccent": "#1e293b", "woodGrain": False, "glossy": False, "doorCount": 2, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 2, 1, False, "shkaf_xon_tall_237", "Sharaf Mebel «Xon» Shkafi", "Шкаф «Хон» 85×237×50", "Prestige Room", 1790000, 0.85, 2.37, 0.50, "85×237×50 sm",
     {"archetype": "wardrobe_antresol", "colorBody": "#c89b6e", "colorFacade": "#f5f4f0", "colorAccent": "#3b2f26", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 2, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 1, 2, 3, False, "shkaf_suriladigan_stol", "Suriladigan Stolli Bolalar Shkafi", "Шкаф с выдвижным письменным столом", "Baraka Junior", 3150000, 1.75, 2.10, 0.55, "175×210×55 sm",
     {"archetype": "wardrobe_desk_combo", "colorBody": "#f4f5f7", "colorFacade": "#ffffff", "colorAccent": "#c9a87c", "woodGrain": False, "glossy": False, "doorCount": 2, "drawerCount": 3, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 0, 0, False, "shkaf_stellaj_loft", "Zamonaviy Shkaf-Stellaj (Loft)", "Шкаф-стеллаж в стиле Лофт", "Tech Box Partner", 1250000, 1.00, 2.00, 0.38, "100×200×38 sm",
     {"archetype": "loft_rack", "colorBody": "#1f2229", "colorFacade": "#ece9e2", "colorAccent": "#18181b", "woodGrain": False, "glossy": False, "doorCount": 2, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 0, 2, False, "shkaf_bon_art_180", "Bon Art Kiyim va Hujjat Shkafi", "Шкаф Bon Art 180×120×40", "Comp Digital", 1620000, 1.20, 1.80, 0.40, "120×180×40 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#333840", "colorFacade": "#f3f4f6", "colorAccent": "#18181b", "woodGrain": False, "glossy": False, "doorCount": 3, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 1, 2, False, "shkaf_mira_iii", "Kompakt Shkaf MIRA III (Sonoma)", "Компактный шкаф MIRA III", "Proxima Interior", 590000, 0.60, 1.90, 0.38, "60×190×38 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#c8a982", "colorFacade": "#d8be9a", "colorAccent": "#8d6d48", "woodGrain": True, "glossy": False, "doorCount": 1, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 1, 3, False, "shkaf_humo_corner", "«Humo» Burchak Shkafi (Oynali)", "Угловой шкаф «Хумо» с зеркалом", "Shkaf Mebel Line", 5000000, 1.80, 2.40, 1.50, "180×240×150 sm",
     {"archetype": "wardrobe_corner", "colorBody": "#d8d3cb", "colorFacade": "#eae6df", "colorAccent": "#27272a", "woodGrain": False, "glossy": False, "doorCount": 4, "drawerCount": 0, "hasMirror": True, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 2, 0, False, "shkaf_ldsp_mirror_8", "Oynali 4-Eshikli Shkaf №8", "Четырёхдверный шкаф №8 с зеркалом", "Yotoq Home", 990000, 1.60, 2.00, 0.45, "160×200×45 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#b7a695", "colorFacade": "#d4c7b8", "colorAccent": "#524940", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasMirror": True, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 2, 2, False, "shkaf_loft_itm_231", "Loft 3-Eshikli Shkaf ITM-231", "Шкаф Лофт трёхдверный ITM-231", "IRON TEHNO MED", 3500000, 1.35, 2.05, 0.52, "135×205×52 sm",
     {"archetype": "wardrobe_hinged", "colorBody": "#3e2f26", "colorFacade": "#544135", "colorAccent": "#18181b", "woodGrain": True, "glossy": False, "doorCount": 3, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 2, 3, False, "shkaf_antresol_kupe_03", "Yong‘oq Kupe-Antresol Shkaf 03", "Шкаф-купе Орех с антресолью 03", "Bedroom Makon", 2400000, 1.75, 2.35, 0.56, "175×235×56 sm",
     {"archetype": "wardrobe_sliding", "colorBody": "#5c3b28", "colorFacade": "#754c34", "colorAccent": "#e5e7eb", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 0, "hasMirror": True, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 3, 2, False, "shkaf_antresol_black_glass", "Antresol Shkaf (Qora Shisha & Yog‘och)", "Шкаф с антресолью (Тонированное стекло)", "Bedroom Makon", 3000000, 2.00, 2.50, 0.58, "200×250×58 sm",
     {"archetype": "wardrobe_antresol", "colorBody": "#8d6847", "colorFacade": "#22252b", "colorAccent": "#c7a17a", "woodGrain": True, "glossy": True, "doorCount": 4, "drawerCount": 0, "hasMirror": True, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 2, 3, 3, False, "shkaf_loft_itm_214", "Loft Ochiladigan Stellaj ITM-214", "Стеллаж-шкаф Лофт ITM-214", "IRON TEHNO MED", 4500000, 2.20, 2.05, 0.42, "220×205×42 sm",
     {"archetype": "loft_rack", "colorBody": "#1c1f24", "colorFacade": "#a67549", "colorAccent": "#18181b", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": False}),
    ("shkaflar", 3, 0, 2, False, "shkaf_w208b_classic", "Klassik Vitrin Shkaf W-208B", "Классический шкаф-витрина W-208B", "Qora Bayir Savdo", 4480000, 0.95, 2.15, 0.44, "95×215×44 sm",
     {"archetype": "bookcase_classic_glass", "colorBody": "#7a3b20", "colorFacade": "#8c4527", "colorAccent": "#d4af37", "woodGrain": True, "glossy": True, "doorCount": 2, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": False}),
    ("shkaflar", 3, 0, 3, False, "shkaf_emf_02s32_led", "Lyuks LED Modulli Shkaf EMF-02S32", "Люкс модульный шкаф EMF-02S32 с LED", "Qora Bayir Savdo", 41110000, 3.00, 2.25, 0.46, "300×225×46 sm",
     {"archetype": "cabinet_luxury_led", "colorBody": "#5c4a3c", "colorFacade": "#d8cfc2", "colorAccent": "#382c24", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": True}),
    ("shkaflar", 3, 1, 2, False, "shkaf_bll_s0124_grey", "Zamonaviy Ofis/Zal Shkafi BLL-S0124", "Современный шкаф BLL-S0124 (Серый)", "Qora Bayir Savdo", 14740000, 2.40, 2.15, 0.44, "240×215×44 sm",
     {"archetype": "cabinet_luxury_led", "colorBody": "#5d626a", "colorFacade": "#8d929b", "colorAccent": "#e2e8f0", "woodGrain": False, "glossy": False, "doorCount": 3, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": True}),
    ("shkaflar", 3, 2, 2, False, "shkaf_bdl_01s30_led", "Lyuks LED Vitrin Shkaf BDL-01S30", "Люкс шкаф-витрина BDL-01S30 с LED", "Qora Bayir Savdo", 42450000, 2.80, 2.20, 0.45, "280×220×45 sm",
     {"archetype": "cabinet_luxury_led", "colorBody": "#3a3532", "colorFacade": "#a69278", "colorAccent": "#24211f", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": True}),
    ("shkaflar", 3, 3, 2, False, "shkaf_bbp_s0130_led", "Lyuks Gorizontal LED Shkaf BBP-S0130", "Люкс модульный шкаф BBP-S0130 с LED", "Qora Bayir Savdo", 24850000, 2.60, 2.15, 0.45, "260×215×45 sm",
     {"archetype": "cabinet_luxury_led", "colorBody": "#807972", "colorFacade": "#e6e2da", "colorAccent": "#4a4642", "woodGrain": False, "glossy": False, "doorCount": 4, "drawerCount": 0, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": True}),
    ("shkaflar", 4, 0, 2, False, "shkaf_kaidiya_mini_bufet", "Mehmonxona Mini-Bufeti (Oq Shishali)", "Мини-буфет со стеклом (Белый)", "KAIDIYA GROUP", 1350000, 1.40, 0.95, 0.40, "140×95×40 sm",
     {"archetype": "mini_bufet", "colorBody": "#f5f4f0", "colorFacade": "#ffffff", "colorAccent": "#c69e6d", "woodGrain": False, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasMirror": False, "hasGlassVitrine": True, "hasLedBacklight": False}),
    ("shkaflar", 4, 2, 2, True, "shkaf_garderobnaya_1", "Ochiq Garderobnaya Tizimi №1", "Открытая гардеробная система №1", "Mebel Master", 1050000, 2.40, 2.30, 0.55, "240×230×55 sm",
     {"archetype": "garderob_open", "colorBody": "#f1eee9", "colorFacade": "#ffffff", "colorAccent": "#94a3b8", "woodGrain": False, "glossy": False, "doorCount": 0, "drawerCount": 4, "hasMirror": False, "hasGlassVitrine": False, "hasLedBacklight": True}),
]

# Curated 26 Clean Stenkalar (ZERO steel pipes 'Tunka 07', ZERO sofas, ZERO duplicates!)
STENKALAR_SPECS = [
    # Bestmebel Classic & Two-Tone TV Wall Units (stenka1 & stenka2)
    ("stenka1", 1, 0, 2, False, "stenka_best_76", "Bestmebel Stenka №76 (Venge & Sutrang)", "Стенка Bestmebel №76 (Венге/Молочный дуб)", "Bestmebel", 5450000, 2.80, 2.10, 0.48, "280×210×48 sm",
     {"archetype": "stenka_classic_vitrine", "colorBody": "#423027", "colorFacade": "#dfd6c7", "colorAccent": "#261c17", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 1, 0, 3, False, "stenka_best_26", "Bestmebel Stenka №26 (Qaymoq & Venge)", "Стенка Bestmebel №26 (Крем/Венге)", "Bestmebel", 5000000, 2.75, 2.08, 0.46, "275×208×46 sm",
     {"archetype": "stenka_modern_tv", "colorBody": "#47352b", "colorFacade": "#ece4d8", "colorAccent": "#2c211b", "woodGrain": True, "glossy": False, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 1, 1, 0, False, "stenka_best_102", "Bestmebel Stenka №102 (Keng Shkaf bilan)", "Стенка Bestmebel №102 с платяным шкафом", "Bestmebel", 9600000, 3.10, 2.15, 0.50, "310×215×50 sm",
     {"archetype": "stenka_modern_tv", "colorBody": "#3b2c25", "colorFacade": "#efe9df", "colorAccent": "#1e1b18", "woodGrain": False, "glossy": True, "doorCount": 4, "drawerCount": 3, "hasGlassVitrine": False, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 1, 1, 1, False, "stenka_best_7", "Bestmebel Stenka №7 (Yong‘oq & Krem)", "Стенка Bestmebel №7 (Орех/Крем)", "Bestmebel", 4050000, 2.60, 2.05, 0.45, "260×205×45 sm",
     {"archetype": "stenka_asymmetric", "colorBody": "#7c4728", "colorFacade": "#e6d8c5", "colorAccent": "#4f2c18", "woodGrain": True, "glossy": False, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": False, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 1, 1, 3, False, "stenka_best_6", "Bestmebel Stenka №6 (Klassik Venge)", "Стенка Bestmebel №6 (Классик Венге)", "Bestmebel", 4450000, 2.65, 2.08, 0.46, "265×208×46 sm",
     {"archetype": "stenka_classic_vitrine", "colorBody": "#453128", "colorFacade": "#634638", "colorAccent": "#d4c8b8", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 1, 2, 1, False, "stenka_best_4", "Bestmebel Stenka №4 (Ikki Vitrinli)", "Стенка Bestmebel №4 с двумя витринами", "Bestmebel", 4500000, 2.70, 2.05, 0.45, "270×205×45 sm",
     {"archetype": "stenka_classic_vitrine", "colorBody": "#3a2921", "colorFacade": "#dfd6c7", "colorAccent": "#241914", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stenka1", 2, 1, 1, False, "stenka_best_107", "Bestmebel Stenka №107 (Zamonaviy Asimmetrik)", "Стенка Bestmebel №107 (Асимметричная)", "Bestmebel", 3600000, 2.40, 2.00, 0.44, "240×200×44 sm",
     {"archetype": "stenka_asymmetric", "colorBody": "#3e2e26", "colorFacade": "#e5dccd", "colorAccent": "#1f1a17", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 3, "hasGlassVitrine": False, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 2, 2, 0, False, "stenka_best_84", "Bestmebel Stenka №84 (Shkaf-Kupe & TV)", "Стенка Bestmebel №84 с шкафом-купе", "Bestmebel", 7650000, 3.00, 2.15, 0.50, "300×215×50 sm",
     {"archetype": "stenka_classic_vitrine", "colorBody": "#483329", "colorFacade": "#f0ece5", "colorAccent": "#1e2024", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka1", 2, 3, 1, False, "stenka_best_53", "Bestmebel Stenka №53 (Oq Glyans & Qora)", "Стенка Bestmebel №53 (Белый глянец)", "Bestmebel", 9600000, 3.05, 2.15, 0.48, "305×215×48 sm",
     {"archetype": "stenka_modern_tv", "colorBody": "#23262c", "colorFacade": "#f8fafc", "colorAccent": "#18181b", "woodGrain": False, "glossy": True, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stenka1", 2, 3, 3, False, "stenka_best_49", "Bestmebel Stenka №49 (Sonoma & Oq)", "Стенка Bestmebel №49 (Сонома/Белый)", "Bestmebel", 6700000, 2.90, 2.12, 0.46, "290×212×46 sm",
     {"archetype": "stenka_classic_vitrine", "colorBody": "#c4b29c", "colorFacade": "#eee9e0", "colorAccent": "#453a31", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka2", 1, 0, 1, False, "stenka_best_33", "Bestmebel Stenka №33 (Kulrang-Bej)", "Стенка Bestmebel №33 (Серо-бежевая)", "Bestmebel", 5000000, 2.75, 2.08, 0.46, "275×208×46 sm",
     {"archetype": "stenka_modern_tv", "colorBody": "#9b9389", "colorFacade": "#c7bfb4", "colorAccent": "#3f3b37", "woodGrain": False, "glossy": False, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stenka2", 1, 1, 0, False, "stenka_best_30", "Bestmebel Kompakt Stenka №30", "Компактная стенка Bestmebel №30", "Bestmebel", 3200000, 2.10, 1.95, 0.42, "210×195×42 sm",
     {"archetype": "stenka_asymmetric", "colorBody": "#c8b39a", "colorFacade": "#e6dbcc", "colorAccent": "#4c3b2f", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 2, "hasGlassVitrine": False, "hasLedBacklight": False, "hasTvScreen": True}),
    # Ls mebel Modern Gloss / Matte TV Gorkalar (stanka4 p1 & p2)
    ("stanka4", 1, 0, 0, False, "stenka_ls_gorka_13", "Ls Mebel Mehmonxona Gorkasi №13", "Горка для гостиной Ls Mebel №13", "Ls mebel", 3999000, 2.55, 2.02, 0.44, "255×202×44 sm",
     {"archetype": "stenka_modern_tv", "colorBody": "#4e392d", "colorFacade": "#ede6db", "colorAccent": "#2c211b", "woodGrain": True, "glossy": False, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": False, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stanka4", 1, 0, 1, False, "stenka_ls_gorka_19", "Ls Mebel Qora Glyans LED Gorka №19", "Горка Ls Mebel №19 (Чёрный глянец LED)", "Ls mebel", 8000000, 2.85, 2.10, 0.46, "285×210×46 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#1c1f26", "colorFacade": "#282c34", "colorAccent": "#e2e8f0", "woodGrain": False, "glossy": True, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 1, 0, 2, False, "stenka_ls_gorka_14", "Ls Mebel Oq & Eman Gorka №14", "Горка Ls Mebel №14 (Белый/Дуб)", "Ls mebel", 5300000, 2.75, 2.08, 0.46, "275×208×46 sm",
     {"archetype": "stenka_modern_tv", "colorBody": "#c8b397", "colorFacade": "#f5f5f4", "colorAccent": "#3b342e", "woodGrain": True, "glossy": True, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": False, "hasTvScreen": True}),
    ("stanka4", 1, 0, 3, False, "stenka_ls_gorka_18", "Ls Mebel Shokolad Glyans Gorka №18", "Горка Ls Mebel №18 (Шоколад глянец)", "Ls mebel", 8500000, 2.80, 2.05, 0.45, "280×205×45 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#3a2820", "colorFacade": "#523a2f", "colorAccent": "#f1ede7", "woodGrain": False, "glossy": True, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 1, 1, 0, False, "stenka_ls_gorka_16", "Ls Mebel Oq & Qora LED Gorka №16", "Горка Ls Mebel №16 (Белый/Чёрный LED)", "Ls mebel", 6700000, 2.80, 2.05, 0.45, "280×205×45 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#20232a", "colorFacade": "#ffffff", "colorAccent": "#18181b", "woodGrain": False, "glossy": True, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 1, 1, 2, False, "stenka_ls_gorka_5", "Ls Mebel Osma Modulli Gorka №5 (LED)", "Подвесная модульная горка Ls Mebel №5", "Ls mebel", 6700000, 2.70, 2.00, 0.42, "270×200×42 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#b9946d", "colorFacade": "#f5f4f0", "colorAccent": "#8c6948", "woodGrain": True, "glossy": True, "doorCount": 2, "drawerCount": 3, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 1, 2, 0, False, "stenka_ls_gorka_4", "Ls Mebel Minimalist TV Gorka №4", "Минималистичная ТВ-горка Ls Mebel №4", "Ls mebel", 6700000, 2.75, 1.98, 0.44, "275×198×44 sm",
     {"archetype": "stenka_asymmetric", "colorBody": "#b99875", "colorFacade": "#f7f5f0", "colorAccent": "#3f3833", "woodGrain": True, "glossy": False, "doorCount": 2, "drawerCount": 3, "hasGlassVitrine": False, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 1, 2, 2, False, "stenka_ls_gorka_3", "Ls Mebel Kompakt TV Stenka №3", "Компактная ТВ-стенка Ls Mebel №3", "Ls mebel", 5200000, 2.35, 1.92, 0.42, "235×192×42 sm",
     {"archetype": "stenka_asymmetric", "colorBody": "#3f2e25", "colorFacade": "#f3f1ec", "colorAccent": "#241b16", "woodGrain": False, "glossy": True, "doorCount": 2, "drawerCount": 2, "hasGlassVitrine": False, "hasLedBacklight": False, "hasTvScreen": True}),
    # Rich House Luxury Modular Living Room Systems (stanka4 p2, p3, p4)
    ("stanka4", 2, 1, 3, True, "stenka_rich_fiji", "Rich House FIJI (Oltin Eman / Kashmir)", "Модульная гостиная Rich House FIJI", "Rich House", 10987200, 2.85, 2.12, 0.46, "285×212×46 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#c89f72", "colorFacade": "#f2efe9", "colorAccent": "#d4af37", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 3, 0, 3, True, "stenka_rich_vilena", "Rich House VILENA (Oniks / Monte Oq)", "Модульная гостиная Rich House VILENA", "Rich House", 19268800, 3.10, 2.18, 0.48, "310×218×48 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#5c5e63", "colorFacade": "#f4f5f7", "colorAccent": "#b88d64", "woodGrain": True, "glossy": True, "doorCount": 4, "drawerCount": 3, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 3, 2, 1, True, "stenka_rich_eliot", "Rich House ELIOT (Oniks & Yong‘oq)", "Модульная гостиная Rich House ELIOT", "Rich House", 15048000, 2.95, 2.12, 0.46, "295×212×46 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#62656c", "colorFacade": "#b6885d", "colorAccent": "#27272a", "woodGrain": True, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 3, 3, 3, True, "stenka_rich_amelie", "Rich House AMELIE (Onyx Grey)", "Модульная гостиная Rich House AMELIE", "Rich House", 14529900, 2.90, 2.15, 0.46, "290×215×46 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#6e7178", "colorFacade": "#969aa3", "colorAccent": "#c69c72", "woodGrain": False, "glossy": False, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 4, 1, 0, True, "stenka_rich_royben", "Rich House ROYBEN (Oltin Eman / Oq)", "Модульная гостиная Rich House ROYBEN", "Rich House", 14528500, 2.90, 2.12, 0.46, "290×212×46 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#c8a378", "colorFacade": "#f8fafc", "colorAccent": "#475569", "woodGrain": True, "glossy": True, "doorCount": 4, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
    ("stanka4", 4, 1, 3, True, "stenka_rich_techno", "Rich House TECHNO (Oq Eman & Grafit)", "Модульная гостиная Rich House TECHNO", "Rich House", 11389000, 2.75, 2.10, 0.45, "275×210×45 sm",
     {"archetype": "stenka_modular_luxury", "colorBody": "#474b54", "colorFacade": "#f3f4f6", "colorAccent": "#1e293b", "woodGrain": False, "glossy": True, "doorCount": 3, "drawerCount": 2, "hasGlassVitrine": True, "hasLedBacklight": True, "hasTvScreen": True}),
]


def extract_cabinets() -> None:
    SHKAF_OUT.mkdir(parents=True, exist_ok=True)
    STENKA_OUT.mkdir(parents=True, exist_ok=True)
    page_cache: Dict[Tuple[str, int], Image.Image] = {}

    def load_page(pdf_key: str, pg: int) -> Image.Image:
        k = (pdf_key, pg)
        if k not in page_cache:
            page_cache[k] = Image.open(RENDER_DIR / f"{pdf_key}_p{pg}.jpg").convert("RGB")
        return page_cache[k]

    def process_group(specs, category: str, out_dir: Path, url_prefix: str, sheet_path: Path):
        items = []
        thumbs = []
        for sp in specs:
            pdf_key, pg, r, c, is_faded, cid, name_uz, name_ru, brand, price_uzs, w_m, h_m, d_m, dim_lbl, cfg = sp
            page_im = load_page(pdf_key, pg)
            x0, x1 = PROM_COLS[c]
            y0, y1 = PROM_ROWS[(pdf_key, pg)][r]
            crop = page_im.crop((x0, y0, x1, y1))
            if is_faded:
                crop = restore_faded_card(crop)
            thumb = fit_thumb(crop, 320, 240)
            thumb.save(out_dir / f"{cid}.jpg", "JPEG", quality=88, optimize=True)
            thumbs.append((name_uz[:22], thumb))

            price_usd = round(price_uzs / USD_TO_UZS, 2)
            items.append(
                {
                    "id": cid,
                    "name": name_uz,
                    "nameUz": name_uz,
                    "nameRu": name_ru,
                    "brand": brand,
                    "category": category,
                    "mountType": "floor",
                    "dimensions": {"width": w_m, "height": h_m, "depth": d_m},
                    "dimensionsLabel": dim_lbl,
                    "price": price_usd,
                    "priceUzs": price_uzs,
                    "defaultColor": cfg["colorFacade"],
                    "modelType": "wardrobe" if category == "shkaflar" else "tv_console",
                    "thumbnailUrl": f"{url_prefix}/{cid}.jpg",
                    "description": f"{brand} · {dim_lbl}",
                    "cabinetConfig": cfg,
                }
            )

        # Build QA sheet
        cols = 6
        rows = math.ceil(len(thumbs) / cols)
        sheet = Image.new("RGB", (cols * 200, rows * 175), (242, 245, 249))
        draw = ImageDraw.Draw(sheet)
        for i, (lbl, tim) in enumerate(thumbs):
            rr, cc = divmod(i, cols)
            sheet.paste(tim.resize((188, 141), Image.Resampling.LANCZOS), (cc * 200 + 6, rr * 175 + 5))
            draw.text((cc * 200 + 6, rr * 175 + 152), f"{i+1}. {lbl}", fill=(30, 41, 59))
        sheet.save(sheet_path, "JPEG", quality=86)
        return items

    shkaflar = process_group(
        SHKAFLAR_SPECS,
        "shkaflar",
        SHKAF_OUT,
        "/assets/furniture/shkaflar",
        SCRATCH / "stage19_shkaflar_sheet.jpg",
    )
    stenkalar = process_group(
        STENKALAR_SPECS,
        "stenkalar",
        STENKA_OUT,
        "/assets/furniture/stenkalar",
        SCRATCH / "stage19_stenkalar_sheet.jpg",
    )

    all_cabs = shkaflar + stenkalar
    ts_lines = [
        "// Auto-generated by scripts/extract-stage19-catalogs.py (Stage 19)",
        "// 26 Curated Shkaflar + 26 Curated Stenkalar from real Tashkent catalogs",
        "import type { FurnitureCatalogItem } from './furniture';",
        "",
        "export type CabinetArchetype =",
        "  | 'wardrobe_sliding'",
        "  | 'wardrobe_hinged'",
        "  | 'wardrobe_antresol'",
        "  | 'wardrobe_corner'",
        "  | 'wardrobe_desk_combo'",
        "  | 'bookcase_classic_glass'",
        "  | 'cabinet_luxury_led'",
        "  | 'garderob_open'",
        "  | 'loft_rack'",
        "  | 'mini_bufet'",
        "  | 'stenka_modern_tv'",
        "  | 'stenka_asymmetric'",
        "  | 'stenka_classic_vitrine'",
        "  | 'stenka_modular_luxury';",
        "",
        "export interface CabinetConfig {",
        "  archetype: CabinetArchetype;",
        "  colorBody: string;",
        "  colorFacade: string;",
        "  colorAccent: string;",
        "  woodGrain: boolean;",
        "  glossy: boolean;",
        "  doorCount: number;",
        "  drawerCount: number;",
        "  hasMirror?: boolean;",
        "  hasGlassVitrine?: boolean;",
        "  hasLedBacklight?: boolean;",
        "  hasTvScreen?: boolean;",
        "}",
        "",
        f"export const CABINETS_CATALOG: FurnitureCatalogItem[] = {json.dumps(all_cabs, ensure_ascii=False, indent=2)};",
        "",
        "export const CABINET_NAMES: Record<string, { uz: string; ru: string }> = {",
    ]
    for c in all_cabs:
        ts_lines.append(
            f"  {json.dumps(c['id'])}: {{ uz: {json.dumps(c['nameUz'], ensure_ascii=False)}, ru: {json.dumps(c['nameRu'], ensure_ascii=False)} }},"
        )
    ts_lines.append("};")
    ts_lines.append("")
    CAB_TS.write_text("\n".join(ts_lines), encoding="utf-8")
    print(f"Extracted {len(shkaflar)} Shkaflar + {len(stenkalar)} Stenkalar -> {CAB_TS}")


if __name__ == "__main__":
    extract_windows()
    extract_wall_panels()
    extract_cabinets()
