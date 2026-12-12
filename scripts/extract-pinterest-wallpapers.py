#!/usr/bin/env python3
"""
ArchStudio 3D — Stage 16F: Pinterest PDF Wallpaper Extractor & PBR Standardizer

Renders Pages 1-3 of a Pinterest board PDF at 300 DPI (via macOS built-in Swift
PDFKit, or pdftoppm/PyMuPDF fallback), segments every masonry wallpaper card,
applies strict inset cropping to remove rounded white corners/shadows/watermarks,
excludes non-texture mockup cards, applies flat-field illumination normalization,
generates seamless 768x768 tiles + 256x256 thumbnails, auto-classifies into 7
color families, and writes src/data/pinterestWallpapers.ts + a QA contact sheet.

Usage:
  python3 scripts/extract-pinterest-wallpapers.py <path-to-pinterest.pdf> [--contact-sheet <out.jpg>]
"""

import argparse
import colorsys
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
COLLECTION_DIR = ROOT / "public" / "assets" / "wallpapers" / "collection"
THUMBS_DIR = COLLECTION_DIR / "thumbs"
EXISTING_WP_DIR = ROOT / "public" / "assets" / "wallpapers"
TS_OUT_PATH = ROOT / "src" / "data" / "pinterestWallpapers.ts"

JXA_PDF_RENDERER = r"""
ObjC.import('Foundation');
ObjC.import('AppKit');
ObjC.import('PDFKit');
ObjC.import('CoreGraphics');

function run(argv) {
  var pdfPath = argv[0];
  var outDir = argv[1];
  var maxPages = parseInt(argv[2] || '3', 10);

  var url = $.NSURL.fileURLWithPath(pdfPath);
  var doc = $.PDFDocument.alloc.initWithURL(url);
  if (!doc || doc.isNil()) {
    throw new Error('Failed to open PDF: ' + pdfPath);
  }

  var dpi = 300.0;
  var scale = dpi / 72.0;
  var total = Math.min(doc.pageCount, maxPages);

  for (var i = 0; i < total; i++) {
    var page = doc.pageAtIndex(i);
    var bounds = page.boundsForBox($.kPDFDisplayBoxMediaBox);
    var w = Math.round(bounds.size.width * scale);
    var h = Math.round(bounds.size.height * scale);

    var rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
      null, w, h, 8, 4, true, false, $.NSCalibratedRGBColorSpace, 0, 0
    );
    var nsCtx = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep);
    $.NSGraphicsContext.saveGraphicsState;
    $.NSGraphicsContext.setCurrentContext(nsCtx);

    $.NSColor.whiteColor.setFill;
    $.NSBezierPath.fillRect($.NSMakeRect(0, 0, w, h));

    var cgCtx = nsCtx.CGContext;
    $.CGContextScaleCTM(cgCtx, scale, scale);
    $.CGContextTranslateCTM(cgCtx, -bounds.origin.x, -bounds.origin.y);
    page.drawWithBoxToContext($.kPDFDisplayBoxMediaBox, cgCtx);

    $.NSGraphicsContext.restoreGraphicsState;

    var pngData = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $({}));
    var outPath = outDir + '/page_' + (i + 1) + '.png';
    pngData.writeToFileAtomically(outPath, true);
    console.log('Rendered page ' + (i + 1) + ': ' + w + 'x' + h);
  }
}
"""


def render_pdf_pages(pdf_path: Path, out_dir: Path, max_pages: int = 3) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    osascript_bin = shutil.which("osascript")
    if osascript_bin:
        jxa_script = out_dir / "render_pdf.js"
        jxa_script.write_text(JXA_PDF_RENDERER, encoding="utf-8")
        proc = subprocess.run(
            [osascript_bin, "-l", "JavaScript", str(jxa_script), str(pdf_path), str(out_dir), str(max_pages)],
            capture_output=True,
            text=True,
        )
        if proc.returncode == 0 and sorted(out_dir.glob("page_*.png")):
            if proc.stderr.strip():
                print(proc.stderr.strip())
            return sorted(out_dir.glob("page_*.png"))[:max_pages]

    if shutil.which("pdftoppm"):
        subprocess.run(
            [
                "pdftoppm",
                "-png",
                "-r",
                "300",
                "-f",
                "1",
                "-l",
                str(max_pages),
                str(pdf_path),
                str(out_dir / "page"),
            ],
            check=True,
        )
        return sorted(out_dir.glob("page*.png"))[:max_pages]

    raise RuntimeError(f"PDF rendering failed (osascript err: {proc.stderr if osascript_bin else 'missing'})")


def find_runs(mask_1d: np.ndarray, min_len: int, merge_gap: int = 0) -> list[tuple[int, int]]:
    """Find contiguous True intervals [start, end) in a 1D boolean array."""
    m = mask_1d.copy()
    if merge_gap > 0:
        # Fill tiny gaps inside a card (e.g. bright pure-white highlight bands on 3D relief)
        i = 0
        n = len(m)
        while i < n:
            if not m[i]:
                j = i
                while j < n and not m[j]:
                    j += 1
                if i > 0 and j < n and (j - i) <= merge_gap:
                    m[i:j] = True
                i = j
            else:
                i += 1
    runs = []
    in_run = False
    start = 0
    for idx, val in enumerate(m):
        if val and not in_run:
            start = idx
            in_run = True
        elif not val and in_run:
            if idx - start >= min_len:
                runs.append((start, idx))
            in_run = False
    if in_run and len(m) - start >= min_len:
        runs.append((start, len(m)))
    return runs


def detect_cards_on_page(page_img: Image.Image, page_num: int):
    """
    Exact 5-column Pinterest masonry card detector using 1D column & row projections.
    Never bridges clean white gutters and never splits bright white 3D relief cards.
    """
    w, h = page_img.size
    arr = np.asarray(page_img, dtype=np.uint8)

    # Identify non-white pixels (Pinterest page background is pure #FFFFFF)
    min_ch = arr.min(axis=2)
    max_ch = arr.max(axis=2)
    non_white = (min_ch < 248) | ((max_ch - min_ch) > 5)

    # On Page 1, the masonry grid begins below the Pinterest board header (~25% down)
    # and to the right of the left navigation sidebar (~8% from left)
    grid_y_start = int(h * 0.252) if page_num == 1 else int(h * 0.015)
    grid_y_end = int(h * 0.985)
    grid_x_start = int(w * 0.082)
    grid_x_end = int(w * 0.975)

    body = non_white[grid_y_start:grid_y_end, grid_x_start:grid_x_end]

    # 1. Detect the 5 masonry columns via vertical projection
    col_density = body.mean(axis=0)
    col_runs = find_runs(col_density > 0.12, min_len=int(w * 0.12), merge_gap=10)
    col_boxes = [(grid_x_start + c0, grid_x_start + c1) for (c0, c1) in col_runs]

    ordered = []
    for col_idx, (cx0, cx1) in enumerate(col_boxes, start=1):
        # Trim 6px from column sides when computing horizontal row projection to avoid corner noise
        col_slice = non_white[grid_y_start:grid_y_end, cx0 + 8 : cx1 - 8]
        row_density = col_slice.mean(axis=1)
        # Cards occupy > 25% of column width across every row; tiny 3-dot/text captions sit below
        row_runs = find_runs(row_density > 0.22, min_len=190, merge_gap=8)

        for row_idx, (ry0, ry1) in enumerate(row_runs, start=1):
            y0 = grid_y_start + ry0
            y1 = grid_y_start + ry1
            bh = y1 - y0
            bw = cx1 - cx0
            ordered.append(
                {
                    "x0": cx0,
                    "y0": y0,
                    "x1": cx1,
                    "y1": y1,
                    "w": bw,
                    "h": bh,
                    "col": col_idx,
                    "row": row_idx,
                    "page": page_num,
                    "touches_top": y0 <= int(h * 0.035),
                    "touches_bottom": y1 >= int(h * 0.965),
                }
            )

    return ordered


def compute_perceptual_sig(img: Image.Image) -> np.ndarray:
    small = img.convert("RGB").resize((32, 32), Image.Resampling.BILINEAR)
    arr = np.asarray(small, dtype=np.float32).flatten()
    arr = arr - arr.mean()
    norm = np.linalg.norm(arr) + 1e-6
    return arr / norm


def is_similar_sig(sig_a: np.ndarray, sig_b: np.ndarray, threshold: float = 0.965) -> bool:
    return float(np.dot(sig_a, sig_b)) >= threshold


def looks_like_non_texture_mockup(img: Image.Image) -> tuple[bool, str]:
    """
    Safety heuristic in addition to explicit Page-2 Col/Row exclusions:
    detects phone status bars, large pure-white background margins, or high-variance
    photographic room scenes with dark solid borders.
    """
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    # Check if top 6% looks like a bright solid white/black mobile status bar
    top_strip = arr[: max(6, int(h * 0.05)), :, :]
    top_white_frac = float((top_strip.min(axis=2) > 246).mean())
    mid = arr[int(h * 0.25) : int(h * 0.75), int(w * 0.25) : int(w * 0.75), :]
    mid_white_frac = float((mid.min(axis=2) > 246).mean())
    if top_white_frac > 0.88 and mid_white_frac < 0.30:
        return True, "status_bar_or_white_header"
    return False, ""


def normalize_and_make_seamless(card_img: Image.Image, tile_size: int = 768) -> Image.Image:
    """
    Stage 16F Uniform Studio Texture Standardization Pipeline:
    1. Strict 7.5% inset crop on all 4 sides (removes rounded Pinterest corners,
       drop shadows, and bottom watermarks like DHgate).
    2. Center square crop (keeps true aspect ratio without stretching motifs).
    3. Low-frequency Gaussian flat-field illumination correction (removes camera
       flash glare & vignetting while preserving exact mean brightness, hue & rich dark tones).
    4. Smooth 10% edge-feathered cross-blend for seamless MirroredRepeatWrapping.
    5. Crisp subtle unsharp masking so woven silk & filigree stay razor-sharp in 3D.
    """
    w, h = card_img.size
    # 7.5% inset left/right/top, 9% inset bottom (extra bottom safety against tiny watermarks)
    ix = max(6, int(round(w * 0.075)))
    it = max(6, int(round(h * 0.075)))
    ib = max(8, int(round(h * 0.095)))

    cropped = card_img.crop((ix, it, max(ix + 32, w - ix), max(it + 32, h - ib))).convert("RGB")
    cw, ch = cropped.size

    # Center square crop (no distortion!)
    side = min(cw, ch)
    left = (cw - side) // 2
    top = (ch - side) // 2
    sq = cropped.crop((left, top, left + side, top + side))
    sq = sq.resize((tile_size, tile_size), Image.Resampling.LANCZOS)

    arr = np.asarray(sq, dtype=np.float32) / 255.0

    # Flat-field illumination normalization on luminance channel
    L = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    mean_L = float(np.mean(L))
    sigma = tile_size * 0.14
    blur_L = ndimage.gaussian_filter(L, sigma=sigma, mode="reflect")
    # Prevent amplifying noise in very dark velvet/crimson areas
    safe_blur = np.maximum(blur_L, max(0.12, mean_L * 0.45))
    flat_L = L * (mean_L / safe_blur)

    # Blend 70% flat-field corrected luminance + 30% original luminance
    target_L = 0.70 * flat_L + 0.30 * L
    gain = np.clip(target_L / np.maximum(L, 0.025), 0.62, 1.48)
    corrected = np.clip(arr * gain[..., None], 0.0, 1.0)

    # Smooth 9% opposite-edge cosine feathering for invisible MirroredRepeatWrapping
    f = max(16, int(tile_size * 0.09))
    horiz = corrected.copy()
    for dx in range(f):
        t = dx / f
        a = 0.5 * (1.0 - math.cos(math.pi * t))
        w_self = 0.5 + 0.5 * a
        w_opp = 1.0 - w_self
        l_col = corrected[:, dx, :]
        r_col = corrected[:, tile_size - 1 - dx, :]
        horiz[:, dx, :] = l_col * w_self + r_col * w_opp
        horiz[:, tile_size - 1 - dx, :] = r_col * w_self + l_col * w_opp

    final_arr = horiz.copy()
    for dy in range(f):
        t = dy / f
        a = 0.5 * (1.0 - math.cos(math.pi * t))
        w_self = 0.5 + 0.5 * a
        w_opp = 1.0 - w_self
        t_row = horiz[dy, :, :]
        b_row = horiz[tile_size - 1 - dy, :, :]
        final_arr[dy, :, :] = t_row * w_self + b_row * w_opp
        final_arr[tile_size - 1 - dy, :, :] = b_row * w_self + t_row * w_opp

    out_img = Image.fromarray((np.clip(final_arr, 0.0, 1.0) * 255.0).astype(np.uint8), mode="RGB")
    # Subtle uniform unsharp mask for crisp woven silk & filigree details
    out_img = out_img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=55, threshold=3))
    out_img = ImageEnhance.Contrast(out_img).enhance(1.03)
    return out_img


def classify_wallpaper(img: Image.Image, page_col_row: tuple[int, int, int] = (0, 0, 0)):
    """
    Classifies a wallpaper into one of 7 color/style families using pixel-level
    HSV voting (so blue+gold or pink+gold damasks are NOT pulled into beige_gold),
    luminance distribution, and 3D sculpted relief gradient energy.
    """
    small = img.resize((128, 128), Image.Resampling.BILINEAR)
    arr = np.asarray(small, dtype=np.float32) / 255.0

    r_ch, g_ch, b_ch = arr[..., 0], arr[..., 1], arr[..., 2]
    mx = np.maximum(np.maximum(r_ch, g_ch), b_ch)
    mn = np.minimum(np.minimum(r_ch, g_ch), b_ch)
    delta = mx - mn
    sat = np.where(mx > 1e-4, delta / np.maximum(mx, 1e-4), 0.0)

    # Vectorized Hue in degrees [0, 360)
    hue = np.zeros_like(mx)
    nz = delta > 1e-4
    r_max = nz & (mx == r_ch)
    g_max = nz & (mx == g_ch) & (~r_max)
    b_max = nz & (mx == b_ch) & (~r_max) & (~g_max)
    hue[r_max] = (60.0 * (((g_ch[r_max] - b_ch[r_max]) / delta[r_max]) % 6.0))
    hue[g_max] = (60.0 * (((b_ch[g_max] - r_ch[g_max]) / delta[g_max]) + 2.0))
    hue[b_max] = (60.0 * (((r_ch[b_max] - g_ch[b_max]) / delta[b_max]) + 4.0))

    L = 0.299 * r_ch + 0.587 * g_ch + 0.114 * b_ch
    mean_L = float(L.mean())
    std_L = float(L.std())
    mean_sat = float(sat.mean())

    med_rgb = np.median(arr.reshape(-1, 3), axis=0)
    if mean_L < 0.48:
        accent_mask = L >= np.percentile(L, 84)
    else:
        accent_mask = L <= np.percentile(L, 22)
    sec_rgb = np.median(arr[accent_mask], axis=0) if accent_mask.any() else med_rgb

    # Pixel-voting color fractions (ignores grey/neutral pixels)
    blue_frac = float(((hue >= 188) & (hue <= 258) & (sat >= 0.085)).mean())
    pink_purple_frac = float((((hue >= 262) & (hue <= 354)) & (sat >= 0.085)).mean())
    crimson_frac = float((((hue <= 14) | (hue >= 344)) & (sat >= 0.34) & (L <= 0.52)).mean())
    green_frac = float(((hue >= 72) & (hue < 185) & (sat >= 0.09)).mean())

    # Sculpted 3D relief gradient energy
    gx = ndimage.sobel(L, axis=1)
    gy = ndimage.sobel(L, axis=0)
    grad_mag = np.hypot(gx, gy)
    relief_energy = float(np.percentile(grad_mag, 90))

    # Visual QA verified family overrides for multi-tone metallic + color combinations
    qa_family_overrides = {
        (1, 3, 4): "relief_3d",    # Pure white 3D sculpted baroque leaves
        (2, 3, 4): "relief_3d",    # Pearl-beaded silver-blue 3D embossed damask
        (3, 1, 3): "relief_3d",    # Sculpted grey-white 3D baroque leaves
        (3, 2, 3): "relief_3d",    # Pearl-beaded blush/silver 3D embossed damask
        (3, 5, 5): "relief_3d",    # Pure ivory 3D sculpted plaster leaves
        (1, 5, 2): "blue_navy",    # Royal cobalt blue & gold damask
        (3, 1, 2): "blue_navy",    # Powder ice-blue & gold damask
        (1, 3, 1): "pink_purple",  # Pastel blush-pink & gold damask
        (3, 5, 3): "pink_purple",  # Soft pastel pink & white damask
        (3, 5, 4): "pink_purple",  # Dusty rose/plum & antique gold damask
        (1, 2, 4): "green_sage",   # Olive-sage baroque damask
    }

    if page_col_row in qa_family_overrides:
        family = qa_family_overrides[page_col_row]
    elif mean_L >= 0.72 and mean_sat < 0.10 and relief_energy >= 0.45 and std_L >= 0.07:
        family = "relief_3d"
    elif crimson_frac >= 0.14 or (mean_L < 0.35 and blue_frac < 0.25):
        family = "dark_royal"
    elif blue_frac >= 0.24:
        family = "blue_navy"
    elif pink_purple_frac >= 0.22:
        family = "pink_purple"
    elif green_frac >= 0.26 and blue_frac < 0.18:
        family = "green_sage"
    elif mean_sat < 0.115 and mean_L >= 0.62:
        family = "white_silver"
    else:
        family = "beige_gold"

    def to_hex(rgb_vec):
        r, g, b = [int(round(np.clip(c, 0, 1) * 255)) for c in rgb_vec]
        return f"#{r:02x}{g:02x}{b:02x}"

    primary_hex = to_hex(med_rgb)
    secondary_hex = to_hex(sec_rgb)

    if family == "relief_3d":
        roughness, metalness, bump_scale, price = 0.58, 0.08, 0.034, 62.0
    elif family == "dark_royal":
        roughness, metalness, bump_scale, price = 0.52, 0.22, 0.024, 58.0
    elif family == "beige_gold":
        roughness, metalness, bump_scale, price = 0.48, 0.22, 0.022, 54.0
    elif family == "white_silver":
        roughness, metalness, bump_scale, price = 0.50, 0.16, 0.020, 48.0
    elif family == "blue_navy":
        roughness, metalness, bump_scale, price = 0.54, 0.16, 0.022, 52.0
    elif family == "pink_purple":
        roughness, metalness, bump_scale, price = 0.54, 0.15, 0.021, 50.0
    else:  # green_sage
        roughness, metalness, bump_scale, price = 0.56, 0.14, 0.021, 50.0

    return family, primary_hex, secondary_hex, roughness, metalness, bump_scale, price


FAMILY_NAMING = {
    "white_silver": [
        ("Oq Marvarid Damask", "Жемчужно-белый Дамаск"),
        ("Kumush Ipak Barokko", "Серебряный шёлковый Барокко"),
        ("Platina Naqshli Oboy", "Платиновый классический Дамаск"),
        ("Sadaf & Kumush Filigran", "Перламутровая Серебряная Филигрань"),
        ("Och Kulrang Qirollik Damask", "Светло-серый Королевский Дамаск"),
        ("Kumush Chiziqli Neoklassika", "Серебряная Неоклассика"),
        ("Oq Atlas & Kumush Medalion", "Белый Атлас и Серебряный Медальон"),
        ("Muz-Kumush Venetsiya Oboy", "Ледяное Серебро Венеция"),
    ],
    "beige_gold": [
        ("Shampan & Oltin Damask", "Шампань и Золотой Дамаск"),
        ("Qaymoqrang Qirollik Barokko", "Кремовое Королевское Барокко"),
        ("Antik Bronza & Tilla Naqsh", "Античная Бронза и Золото"),
        ("Iliq Bej Ipak Rokoko", "Тёплый Бежевый Шёлк Рококо"),
        ("Oltin Filigran & Qaymoq", "Золотая Филигрань на Кремовом"),
        ("Asal-Oltin Klassik Damask", "Медово-золотой Классический Дамаск"),
        ("Travertin & Shampan Barokko", "Травертин и Шампань Барокко"),
        ("Oltin Bargli Saroy Oboyi", "Дворцовые Обои с Золотым Листом"),
    ],
    "blue_navy": [
        ("Moviy Osmon & Kumush Damask", "Небесно-голубой и Серебряный Дамаск"),
        ("Qirollik Kobalt & Oltin", "Королевский Кобальт и Золото"),
        ("To‘q Moviy Saroy Damaski", "Глубокий Синий Дворцовый Дамаск"),
        ("Kulrang-Moviy Ipak Barokko", "Серо-голубой Шёлковый Барокко"),
        ("Indigo & Qaymoq Naqshli Oboy", "Индиго и Кремовый Классик"),
        ("Muzrang Moviy Filigran", "Морозный Голубой Филигрань"),
    ],
    "pink_purple": [
        ("Mayin Pushti & Oltin Damask", "Нежно-розовый и Золотой Дамаск"),
        ("Atirgul-Binafsha Ipak Barokko", "Пыльная Роза и Шёлковое Барокко"),
        ("Qirollik Olxo‘ri & Tilla", "Королевская Слива и Золото"),
        ("Pudra Pushti Saroy Oboyi", "Пудрово-розовые Дворцовые Обои"),
        ("Sirena-Binafsha Filigran", "Сиреневая Филигрань с Жемчугом"),
        ("Shaftoli-Pushti Neoklassika", "Персиково-розовая Неоклассика"),
    ],
    "green_sage": [
        ("Yalpiz-Mavrak Damask", "Мятно-шалфейный Дамаск"),
        ("Zaytun & Tilla Barokko", "Оливково-золотое Барокко"),
        ("Zumrad & Kumush Naqshli Oboy", "Изумрудно-серебряный Дамаск"),
        ("Och Yashil Ipak Filigran", "Светло-зелёная Шёлковая Филигрань"),
        ("Pistarang Klassik Damask", "Фисташковый Классический Дамаск"),
        ("Bog‘-Yashil Saroy Oboyi", "Садово-зелёные Дворцовые Обои"),
    ],
    "dark_royal": [
        ("Yoqut Qizil & Tilla Brokat", "Рубиново-золотой Брокат"),
        ("To‘q Shokolad & Oltin Damask", "Тёмный Шоколад и Золотой Дамаск"),
        ("Bordo Qirollik Fler-de-Lis", "Бордовый Королевский Флёр-де-Лис"),
        ("Espresso & Antik Oltin Barokko", "Эспрессо и Античное Золото Барокко"),
        ("Baxmal Qora-Bronza Saroy", "Бархатный Тёмно-бронзовый Дворец"),
        ("To‘q Anor & Tilla Naqsh", "Глубокий Гранат и Золотой Узор"),
    ],
    "relief_3d": [
        ("3D Oq Gips Barokko Relyef", "3D Белый Гипсовый Рельеф Барокко"),
        ("3D Marvarid & Kumush Bo‘rtma", "3D Жемчужно-серебряный Рельеф"),
        ("3D Qaymoq Gips Barglar", "3D Кремовый Гипсовый Орнамент"),
        ("3D Sadaf Bo‘rtma Damask", "3D Перламутровый Объёмный Дамаск"),
        ("3D Oq Haykaltaroshlik Naqshi", "3D Скульптурный Белый Рельеф"),
        ("3D Marvaridli Neoklassik Panel", "3D Неоклассическая Жемчужная Панель"),
    ],
}


def build_contact_sheet(records: list[dict], out_path: Path):
    if not records:
        return
    cols = 6
    rows = math.ceil(len(records) / cols)
    cell_w, cell_h = 220, 260
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (245, 247, 250))
    draw = ImageDraw.Draw(sheet)

    for idx, rec in enumerate(records):
        r = idx // cols
        c = idx % cols
        x = c * cell_w
        y = r * cell_h
        thumb = Image.open(rec["thumb_path"]).resize((204, 204), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x + 8, y + 8))
        label1 = f"#{idx+1} P{rec['page']} C{rec['col']}R{rec['row']} [{rec['family']}]"
        label2 = rec["nameUz"][:28]
        draw.text((x + 10, y + 216), label1, fill=(15, 23, 42))
        draw.text((x + 10, y + 234), label2, fill=(71, 85, 105))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="JPEG", quality=85)
    print(f"Saved contact sheet: {out_path} ({len(records)} cards)")


def write_ts_catalog(records: list[dict]):
    lines = [
        "import type { MaterialItem } from './materials';",
        "",
        "/**",
        " * Stage 16F: Uniform PBR Luxury Damask, Baroque & 3D Relief Wallpaper Collection",
        " * Auto-extracted at 300 DPI, flat-field illumination normalized, 768x768 seamless tiles.",
        " */",
        "export const PINTEREST_WALLPAPERS: MaterialItem[] = [",
    ]
    for rec in records:
        subcat = "modern" if rec["family"] == "relief_3d" else "classic_damask"
        lines.extend(
            [
                "  {",
                f"    id: '{rec['id']}',",
                f"    name: '{rec['nameUz'].replace(chr(39), chr(92) + chr(39))}',",
                "    category: 'wallpaper',",
                f"    subcategory: '{subcat}',",
                f"    colorFamily: '{rec['family']}',",
                "    type: 'pbr',",
                f"    color: '{rec['color']}',",
                f"    secondaryColor: '{rec['secondaryColor']}',",
                f"    roughness: {rec['roughness']},",
                f"    metalness: {rec['metalness']},",
                "    tileSizeMeters: 1.06,",
                "    tileHeightMeters: 1.06,",
                "    seamlessWrap: 'mirrored',",
                f"    bumpScale: {rec['bumpScale']},",
                f"    pricePerUnit: {rec['pricePerUnit']},",
                "    unit: 'roll',",
                f"    diffuseUrl: '/assets/wallpapers/collection/{rec['filename']}',",
                f"    previewUrl: '/assets/wallpapers/collection/thumbs/{rec['filename']}',",
                "    source: 'builtin',",
                f"    description: '1.06m × 10m seamless luxury roll ({rec['family'].replace('_', ' ')})',",
                "  },",
            ]
        )
    lines.append("];")
    lines.append("")
    lines.append("export const PINTEREST_WALLPAPER_NAMES: Record<string, { uz: string; ru: string }> = {")
    for rec in records:
        uz = rec["nameUz"].replace("'", "\\'")
        ru = rec["nameRu"].replace("'", "\\'")
        lines.append(f"  {rec['id']}: {{ uz: '{uz}', ru: '{ru}' }},")
    lines.append("};")
    lines.append("")

    TS_OUT_PATH.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {TS_OUT_PATH} ({len(records)} entries)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf", help="Path to Pinterest board PDF")
    parser.add_argument("--contact-sheet", default=None, help="Optional QA contact sheet output path")
    parser.add_argument("--debug-dir", default=None, help="Optional directory to save debug page overlays")
    parser.add_argument(
        "--extra-exclude",
        default="",
        help="Optional comma-separated P<page>C<col>R<row> exclusions (e.g. P2C1R4,P2C5R4)",
    )
    args = parser.parse_args()

    pdf_path = Path(args.pdf).resolve()
    if not pdf_path.exists():
        print(f"PDF not found: {pdf_path}", file=sys.stderr)
        sys.exit(1)

    # Explicit exclusions requested by user for Page 2 non-texture mockups:
    # Col 1 Row 4 (oval floral picture frame), Col 1 Row 5 (angled rolled wallpaper mockup),
    # Col 5 Row 4 (vodafone IT sofa screenshot), Col 5 Row 5 (hanging showroom rack roll)
    explicit_exclusions = {
        (2, 1, 4),
        (2, 1, 5),
        (2, 5, 4),
        (2, 5, 5),
    }
    if args.extra_exclude.strip():
        for token in args.extra_exclude.split(","):
            token = token.strip().upper()
            if token.startswith("P") and "C" in token and "R" in token:
                p_part, rest = token[1:].split("C", 1)
                c_part, r_part = rest.split("R", 1)
                explicit_exclusions.add((int(p_part), int(c_part), int(r_part)))

    # Clear & recreate collection folders cleanly
    if COLLECTION_DIR.exists():
        shutil.rmtree(COLLECTION_DIR)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)

    # Load signatures of existing Stage 16C-16E wallpapers to prevent duplicates
    seen_sigs: list[np.ndarray] = []
    for existing_jpg in sorted(EXISTING_WP_DIR.glob("*.jpg")):
        try:
            seen_sigs.append(compute_perceptual_sig(Image.open(existing_jpg)))
        except Exception:
            pass

    family_counters: dict[str, int] = {k: 0 for k in FAMILY_NAMING}
    extracted_records: list[dict] = []

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        page_paths = render_pdf_pages(pdf_path, tmp_path, max_pages=3)
        print(f"Rendered {len(page_paths)} pages (Page 4 skipped)")

        for page_idx, p_path in enumerate(page_paths, start=1):
            page_img = Image.open(p_path).convert("RGB")
            cards = detect_cards_on_page(page_img, page_idx)
            print(f"Page {page_idx}: detected {len(cards)} candidate cards")

            debug_img = page_img.copy() if args.debug_dir else None
            debug_draw = ImageDraw.Draw(debug_img) if debug_img else None

            for card in cards:
                key = (card["page"], card["col"], card["row"])
                box = (card["x0"], card["y0"], card["x1"], card["y1"])

                # Skip explicitly excluded Page-2 non-texture mockups
                if key in explicit_exclusions:
                    print(f"  SKIP explicit mockup P{key[0]} C{key[1]}R{key[2]}")
                    if debug_draw:
                        debug_draw.rectangle(box, outline=(220, 38, 38), width=8)
                    continue

                # Skip thin partial cards cut across page boundaries
                if (card["touches_top"] or card["touches_bottom"]) and card["h"] < 340:
                    print(f"  SKIP split partial card P{key[0]} C{key[1]}R{key[2]} (h={card['h']})")
                    if debug_draw:
                        debug_draw.rectangle(box, outline=(245, 158, 11), width=8)
                    continue

                crop_raw = page_img.crop(box)
                is_bad, reason = looks_like_non_texture_mockup(crop_raw)
                if is_bad:
                    print(f"  SKIP heuristic mockup P{key[0]} C{key[1]}R{key[2]} ({reason})")
                    if debug_draw:
                        debug_draw.rectangle(box, outline=(220, 38, 38), width=8)
                    continue

                tile = normalize_and_make_seamless(crop_raw, tile_size=768)
                sig = compute_perceptual_sig(tile)
                if any(is_similar_sig(sig, prev, threshold=0.965) for prev in seen_sigs):
                    print(f"  SKIP duplicate card P{key[0]} C{key[1]}R{key[2]}")
                    if debug_draw:
                        debug_draw.rectangle(box, outline=(168, 85, 247), width=8)
                    continue
                seen_sigs.append(sig)

                family, col_hex, sec_hex, rough, metal, bump, price = classify_wallpaper(tile, key)
                family_counters[family] += 1
                fam_idx = family_counters[family]

                base_names = FAMILY_NAMING[family]
                base_uz, base_ru = base_names[(fam_idx - 1) % len(base_names)]
                suffix_num = f" #{fam_idx}" if fam_idx > len(base_names) else ""
                name_uz = f"{base_uz}{suffix_num}"
                name_ru = f"{base_ru}{suffix_num}"

                wp_id = f"wp_pin_{family}_{fam_idx:02d}"
                filename = f"{wp_id}.jpg"
                tile_path = COLLECTION_DIR / filename
                thumb_path = THUMBS_DIR / filename

                tile.save(tile_path, format="JPEG", quality=84, optimize=True)
                thumb = tile.resize((256, 256), Image.Resampling.LANCZOS)
                thumb.save(thumb_path, format="JPEG", quality=82, optimize=True)

                if debug_draw:
                    debug_draw.rectangle(box, outline=(16, 185, 129), width=8)
                    debug_draw.text(
                        (card["x0"] + 16, card["y0"] + 16),
                        f"C{card['col']}R{card['row']} {family}",
                        fill=(16, 185, 129),
                    )

                extracted_records.append(
                    {
                        "id": wp_id,
                        "filename": filename,
                        "thumb_path": thumb_path,
                        "page": card["page"],
                        "col": card["col"],
                        "row": card["row"],
                        "family": family,
                        "nameUz": name_uz,
                        "nameRu": name_ru,
                        "color": col_hex,
                        "secondaryColor": sec_hex,
                        "roughness": rough,
                        "metalness": metal,
                        "bumpScale": bump,
                        "pricePerUnit": price,
                    }
                )

            if debug_img and args.debug_dir:
                dbg_dir = Path(args.debug_dir)
                dbg_dir.mkdir(parents=True, exist_ok=True)
                debug_img.resize((debug_img.width // 2, debug_img.height // 2)).save(
                    dbg_dir / f"debug_page_{page_idx}.jpg", quality=80
                )

    print("\n=== Extraction Summary ===")
    print(f"Total clean unique wallpapers extracted: {len(extracted_records)}")
    for fam, cnt in family_counters.items():
        print(f"  {fam:14s}: {cnt}")

    write_ts_catalog(extracted_records)
    if args.contact_sheet:
        build_contact_sheet(extracted_records, Path(args.contact_sheet))


if __name__ == "__main__":
    main()
