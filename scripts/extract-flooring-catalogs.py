#!/usr/bin/env python3
"""
Stage 17: Automated 7-PDF Real Tashkent Flooring Catalog Extractor
& 10-Variant Architectural Kafel/Keramogranit PBR Generator.

Sources:
  - poll 1.pdf : MAFF SPC Flooring (Tashkent)
  - poll2.pdf  : Europol Premium Laminate & Herringbone (Quick-Step, Kaisher Peaks, Alsapan)
  - poll3.pdf  : Europol Engineered Parquet (Avazzo, HARO)
  - poll4.pdf  : Europol Commercial Vinyl / Linoleum (Forbo, Bomeifloor, IVC)
  - poll5.pdf  : Europol Carpet / Kovrolin (Balsan, Cobalt)
  - poll6.pdf  : Corona Flooring Laminate & Archa (Page 1/3)
  - poll7.pdf  : Corona Flooring Laminate & Archa (Page 2/3)
  - Architectural Kafel/Keramogranit (10 high-res 1024x1024 seamless PBR tiles)

Outputs:
  - public/assets/flooring/<category>/<slug>.jpg          (768x768 or 1024x1024 seamless tile)
  - public/assets/flooring/<category>/thumbs/<slug>.jpg   (256x256 fast sidebar thumbnail)
  - src/data/flooringCatalog.ts                           (typed TS catalog + UZ/RU names)
  - <scratch>/flooring_contact_sheet.jpg                  (QA visual inspection sheet)
"""

import json
import math
import os
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy.ndimage import gaussian_filter, label

ROOT = Path("/Users/abrorbeksattarov/uy-3d-dizayn")
SCRATCH = Path(
    "/Users/abrorbeksattarov/.gemini/antigravity/brain/96f2a3b8-4721-4da7-b51e-9908e6a0821b/scratch"
)
RENDERED_DIR = SCRATCH / "flooring_rendered"
OUT_BASE = ROOT / "public" / "assets" / "flooring"
POLYHAVEN_TEX = ROOT / "public" / "assets" / "textures"
TS_OUT = ROOT / "src" / "data" / "flooringCatalog.ts"
CONTACT_SHEET = SCRATCH / "flooring_contact_sheet.jpg"

USD_TO_UZS = 12800.0
TILE_SIZE = 768
KAFEL_SIZE = 1024
THUMB_SIZE = 256


# ---------------------------------------------------------------------------
# Image Processing Helpers (Flat-field equalization, Seamless tile, Dominance)
# ---------------------------------------------------------------------------
def flat_field_equalize(img: Image.Image, strength: float = 0.65, sigma_ratio: float = 0.22) -> Image.Image:
    """Remove camera flash gradients & uneven vignette across edges while preserving real tone."""
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    sigma = max(14.0, min(h, w) * sigma_ratio)
    smooth_lum = gaussian_filter(lum, sigma=sigma, mode="reflect")
    mean_lum = float(np.mean(smooth_lum))
    if mean_lum < 1.0:
        return img

    gain = mean_lum / np.maximum(smooth_lum, 10.0)
    gain = np.clip(gain, 0.78, 1.28)
    blended_gain = 1.0 + strength * (gain - 1.0)
    out = np.clip(arr * blended_gain[:, :, None], 0, 255).astype(np.uint8)
    return Image.fromarray(out, mode="RGB")


def make_seamless_edge_blend(img: Image.Image, border_ratio: float = 0.08) -> Image.Image:
    """Subtle periodic edge cross-fade so MirroredRepeatWrapping or RepeatWrapping has zero bands."""
    arr = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    bw = max(8, int(w * border_ratio))
    bh = max(8, int(h * border_ratio))

    # Equalize opposite edge mean brightness smoothly
    left_mean = arr[:, :bw, :].mean(axis=(0, 1))
    right_mean = arr[:, -bw:, :].mean(axis=(0, 1))
    diff_x = right_mean - left_mean
    ramp_x = np.linspace(-0.5, 0.5, w, dtype=np.float32)[None, :, None]
    arr = arr - ramp_x * diff_x[None, None, :] * 0.55

    top_mean = arr[:bh, :, :].mean(axis=(0, 1))
    bot_mean = arr[-bh:, :, :].mean(axis=(0, 1))
    diff_y = bot_mean - top_mean
    ramp_y = np.linspace(-0.5, 0.5, h, dtype=np.float32)[:, None, None]
    arr = arr - ramp_y * diff_y[None, None, :] * 0.55

    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")


def standardize_tile(img: Image.Image, target_size: int = TILE_SIZE, eq_strength: float = 0.65) -> Image.Image:
    """Square crop (center), flat-field equalize, resize to target_size, crisp unsharp mask."""
    w, h = img.size
    side = min(w, h)
    # Keep natural aspect via center square crop if close to square, else slight stretch <= 1.22
    if max(w, h) / max(1, side) > 1.35:
        # Center crop to 1.15 aspect then square resize so wood planks aren't distorted
        crop_w = min(w, int(h * 1.15))
        crop_h = min(h, int(w * 1.15))
        x0 = (w - crop_w) // 2
        y0 = (h - crop_h) // 2
        img = img.crop((x0, y0, x0 + crop_w, y0 + crop_h))
    else:
        x0 = (w - side) // 2
        y0 = (h - side) // 2
        img = img.crop((x0, y0, x0 + side, y0 + side))

    img = flat_field_equalize(img, strength=eq_strength)
    img = make_seamless_edge_blend(img)
    img = img.resize((target_size, target_size), Image.Resampling.LANCZOS)
    img = img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=65, threshold=2))
    return img


def dominant_hex(img: Image.Image) -> str:
    arr = np.asarray(img.resize((32, 32), Image.Resampling.BILINEAR).convert("RGB"), dtype=np.float32)
    r, g, b = arr.mean(axis=(0, 1))
    return f"#{int(round(r)):02x}{int(round(g)):02x}{int(round(b)):02x}"


def dhash(img: Image.Image, size: int = 8) -> int:
    gray = np.asarray(img.convert("L").resize((size + 1, size), Image.Resampling.BILINEAR), dtype=np.int16)
    diff = gray[:, 1:] > gray[:, :-1]
    bits = 0
    for b in diff.flatten():
        bits = (bits << 1) | int(b)
    return bits


def hamming(a: int, b: int) -> int:
    return bin(a ^ b).count("1")


def save_tile_and_thumb(img: Image.Image, category: str, slug: str, quality: int = 88) -> Tuple[str, str]:
    cat_dir = OUT_BASE / category
    thumb_dir = cat_dir / "thumbs"
    cat_dir.mkdir(parents=True, exist_ok=True)
    thumb_dir.mkdir(parents=True, exist_ok=True)

    full_path = cat_dir / f"{slug}.jpg"
    thumb_path = thumb_dir / f"{slug}.jpg"

    img.save(full_path, "JPEG", quality=quality, optimize=True)
    thumb = img.resize((THUMB_SIZE, THUMB_SIZE), Image.Resampling.LANCZOS)
    thumb.save(thumb_path, "JPEG", quality=84, optimize=True)

    return (
        f"/assets/flooring/{category}/{slug}.jpg",
        f"/assets/flooring/{category}/thumbs/{slug}.jpg",
    )


# ---------------------------------------------------------------------------
# Automatic Card Image Box Detection for Europol & Corona Pages
# ---------------------------------------------------------------------------
def detect_europol_boxes(page_img: Image.Image) -> List[Tuple[int, int, int, int]]:
    """Detect all product image rectangles (3 columns) on a Europol rendered page."""
    arr = np.asarray(page_img.convert("RGB"))
    # Product photo pixels differ from pure white card bg and beige page bg (#ece6da)
    not_white = arr.min(axis=2) < 245
    not_beige = (
        np.abs(arr[:, :, 0].astype(np.int16) - 236)
        + np.abs(arr[:, :, 1].astype(np.int16) - 230)
        + np.abs(arr[:, :, 2].astype(np.int16) - 218)
    ) > 22
    mask = not_white & not_beige

    col_ranges = [(460, 855), (895, 1290), (1330, 1730)]
    boxes: List[Tuple[int, int, int, int]] = []

    for cx0, cx1 in col_ranges:
        strip = mask[:, cx0:cx1]
        row_fill = strip.mean(axis=1)
        active = row_fill > 0.62
        # Find contiguous vertical spans >= 250px (full or mostly-visible image)
        y = 0
        h = len(active)
        while y < h:
            if active[y]:
                y0 = y
                while y < h and active[y]:
                    y += 1
                y1 = y
                if y1 - y0 >= 250:
                    # Find tight x bounds inside [y0+20:y1-20]
                    col_fill = strip[y0 + 15 : y1 - 15, :].mean(axis=0)
                    xs = np.where(col_fill > 0.65)[0]
                    if len(xs) > 260:
                        x0 = cx0 + int(xs[0])
                        x1 = cx0 + int(xs[-1])
                        boxes.append((y0, x0, y1, x1))
            else:
                y += 1

    # Sort row-major (group rows within 80px)
    boxes.sort(key=lambda b: (b[0] // 120, b[1]))
    return boxes


def detect_corona_boxes(page_img: Image.Image) -> List[Tuple[int, int, int, int]]:
    """Detect all product image rectangles (3 columns) on a Corona Flooring rendered page."""
    arr = np.asarray(page_img.convert("RGB"))
    not_white = arr.min(axis=2) < 236
    not_cream = (
        np.abs(arr[:, :, 0].astype(np.int16) - 247)
        + np.abs(arr[:, :, 1].astype(np.int16) - 245)
        + np.abs(arr[:, :, 2].astype(np.int16) - 240)
    ) > 18
    mask = not_white & not_cream

    col_ranges = [(590, 926), (940, 1276), (1290, 1626)]
    boxes: List[Tuple[int, int, int, int]] = []

    for cx0, cx1 in col_ranges:
        strip = mask[:, cx0:cx1]
        row_fill = strip.mean(axis=1)
        active = row_fill > 0.72
        y = 0
        h = len(active)
        while y < h:
            if active[y]:
                y0 = y
                while y < h and active[y]:
                    y += 1
                y1 = y
                if y1 - y0 >= 185:
                    col_fill = strip[y0 + 10 : y1 - 10, :].mean(axis=0)
                    xs = np.where(col_fill > 0.7)[0]
                    if len(xs) > 250:
                        x0 = cx0 + int(xs[0])
                        x1 = cx0 + int(xs[-1])
                        boxes.append((y0, x0, y1, x1))
            else:
                y += 1

    boxes.sort(key=lambda b: (b[0] // 120, b[1]))
    return boxes


def crop_clean(
    page_img: Image.Image,
    box: Tuple[int, int, int, int],
    top_pct: float = 0.16,
    bottom_pct: float = 0.07,
    left_pct: float = 0.08,
    right_pct: float = 0.08,
) -> Image.Image:
    y0, x0, y1, x1 = box
    w = x1 - x0
    h = y1 - y0
    cx0 = int(round(x0 + w * left_pct))
    cx1 = int(round(x1 - w * right_pct))
    cy0 = int(round(y0 + h * top_pct))
    cy1 = int(round(y1 - h * bottom_pct))
    return page_img.crop((cx0, cy0, cx1, cy1))


# ---------------------------------------------------------------------------
# Curated Real Metadata Tables Mapped to Exact (page, row, col) Cards
# ---------------------------------------------------------------------------
# Each entry maps (pdf_key, page_num, box_index_row_major) -> metadata dict.
# Skipped items (lifestyle photos, broken icons, duplicates, black-edged rolled photos) are omitted.

def build_extraction_specs() -> List[Dict]:
    specs: List[Dict] = []

    # -----------------------------------------------------------------------
    # 1. POLL 1 — MAFF SPC Kvars-Vinil (Tashkent)
    # 3x3 fixed grid: cols x=(605..923), (971..1288), (1337..1655),
    #                 rows y=(743..1061), (1301..1619), (1859..2177)
    # Deduplicated: 4 distinct visual decors (Seville Herringbone, Altea Straight,
    # Cartagena Straight, Seville Straight) — skipping the 2 lifestyle photos & 2 dupes.
    # -----------------------------------------------------------------------
    maff_boxes = [
        # (r, c, id, slug, uz, ru, priceUzs, dims, pattern, tileW, tileH)
        (0, 0, "spc_maff_seville_herringbone", "maff_seville_herringbone",
         "MAFF SPC Seville Oak (Archa)", "MAFF SPC Дуб Севилья (Ёлочка)",
         192000, "126×630 mm", "herringbone", 0.90, 0.90),
        (0, 2, "spc_maff_altea_oak", "maff_altea_oak",
         "MAFF SPC Altea Oak", "MAFF SPC Дуб Альтеа",
         179000, "183×1220 mm", "straight", 1.22, 1.22),
        (1, 1, "spc_maff_cartagena_oak", "maff_cartagena_oak",
         "MAFF SPC Cartagena Oak", "MAFF SPC Дуб Картахена",
         179000, "183×1220 mm", "straight", 1.22, 1.22),
    ]
    maff_cols = [(605, 923), (971, 1288), (1337, 1655)]
    maff_rows = [(743, 1061), (1301, 1619), (1859, 2177)]
    for r, c, mid, slug, uz, ru, price, dims, pat, tw, th in maff_boxes:
        x0, x1 = maff_cols[c]
        y0, y1 = maff_rows[r]
        specs.append({
            "source": "poll1",
            "page": 1,
            "fixed_box": (y0, x0, y1, x1),
            # Strict inner wood crop avoiding top white triangle & OUT OF STOCK badge
            "crop": (0.42, 0.06, 0.20, 0.20),
            "id": mid,
            "slug": slug,
            "flooringCategory": "spc",
            "uz": uz,
            "ru": ru,
            "brand": "MAFF",
            "priceUzsPerSqm": price,
            "thicknessMm": 4,
            "dimensionsLabel": dims,
            "wearClass": "33/AC5",
            "waterproof": True,
            "layoutPattern": pat,
            "tileSizeMeters": tw,
            "tileHeightMeters": th,
            "roughness": 0.48,
            "metalness": 0.04,
            "bumpScale": 0.010,
        })

    # -----------------------------------------------------------------------
    # 2. POLL 2 — Europol Premium Laminate & Archa
    # Page 1: 6 boxes (0..5) -> Skip box 0 (IM 4663 8mm duplicate of IMU 4663 12mm box 1!)
    # Page 2: 9 boxes (0..8)
    # Page 3: 9 boxes (0..8)
    # -----------------------------------------------------------------------
    poll2_items = [
        # (page, idx, id, slug, cat, uz, ru, brand, price, thick, dims, wear, pat)
        (1, 1, "lam_qs_imu_4663", "qs_imu_4663", "laminat",
         "Quick-Step Impressive Ultra 4663", "Ламинат Quick-Step IMU 4663",
         "Quick-Step", 304303, 12, "190×1380 mm", "AC5", "straight"),
        (1, 2, "lam_qs_imu_1851", "qs_imu_1851", "laminat",
         "Quick-Step Impressive Ultra 1851", "Ламинат Quick-Step IMU 1851",
         "Quick-Step", 304303, 12, "190×1380 mm", "AC5", "straight"),
        (1, 3, "lam_qs_clh_5798", "qs_clh_5798", "laminat",
         "Quick-Step Classic CLH 5798", "Ламинат Quick-Step CLH 5798",
         "Quick-Step", 182582, 8, "190×1200 mm", "AC4", "straight"),
        (1, 4, "lam_qs_capture_4762", "qs_capture_4762", "laminat",
         "Quick-Step Capture SIU 4762", "Ламинат Quick-Step Capture 4762",
         "Quick-Step", 450368, 12, "232×1380 mm", "AC5", "straight"),
        (1, 5, "lam_qs_per_1491", "qs_per_1491", "laminat",
         "Quick-Step Perspective PER 1491", "Ламинат Quick-Step PER 1491",
         "Quick-Step", 243442, 9.5, "190×1380 mm", "AC4", "straight"),

        (2, 0, "lam_qs_imu_8472", "qs_imu_8472", "laminat",
         "Quick-Step Impressive Ultra 8472", "Ламинат Quick-Step IMU 8472",
         "Quick-Step", 304303, 12, "190×1380 mm", "AC5", "straight"),
        (2, 1, "archa_kaisher_blanche", "kaisher_blanche", "archa",
         "Kaisher Waterfalls Blanche (Archa)", "Kaisher Waterfalls Blanche (Ёлочка)",
         "Kaisher Peaks", 255615, 10, "132×694 mm", "AC5", "herringbone"),
        (2, 2, "archa_kaisher_cheget", "kaisher_cheget", "archa",
         "Kaisher Peaks Cheget (Archa)", "Kaisher Peaks Cheget (Ёлочка)",
         "Kaisher Peaks", 316475, 12, "132×694 mm", "AC5", "herringbone"),
        (2, 3, "lam_kaisher_amazone", "kaisher_amazone", "laminat",
         "Kaisher Rivers Amazone", "Ламинат Kaisher Rivers Amazone",
         "Kaisher Peaks", 255615, 10, "132×1390 mm", "AC5", "straight"),
        (2, 4, "archa_kaisher_elbrus", "kaisher_elbrus", "archa",
         "Kaisher Peaks Elbrus (Archa)", "Kaisher Peaks Elbrus (Ёлочка)",
         "Kaisher Peaks", 316475, 12, "132×694 mm", "AC5", "herringbone"),
        (2, 5, "lam_alsapan_902", "alsapan_902", "laminat",
         "Alsapan Distingo 902", "Ламинат Alsapan Distingo 902",
         "Alsapan", 295000, 10, "172×1286 mm", "AC5", "straight"),
        (2, 6, "lam_qs_eligna_8637", "qs_eligna_8637", "laminat",
         "Quick-Step Eligna Wide 8637", "Ламинат Quick-Step UWH 8637",
         "Quick-Step", 146065, 8, "190×1380 mm", "AC4", "straight"),
        (2, 7, "lam_alsapan_strong_466", "alsapan_strong_466", "laminat",
         "Alsapan Strong 466", "Ламинат Alsapan Strong 466",
         "Alsapan", 401680, 12, "214×1286 mm", "AC5", "straight"),
        (2, 8, "lam_kaisher_tiger", "kaisher_tiger", "laminat",
         "Kaisher Rivers Tiger", "Ламинат Kaisher Rivers Tiger",
         "Kaisher Peaks", 255615, 10, "132×1390 mm", "AC5", "straight"),

        (3, 0, "lam_qs_eligna_8636", "qs_eligna_8636", "laminat",
         "Quick-Step Eligna Wide 8636", "Ламинат Quick-Step UWH 8636",
         "Quick-Step", 146065, 8, "190×1380 mm", "AC4", "straight"),
        (3, 1, "archa_kaisher_tugela", "kaisher_tugela", "archa",
         "Kaisher Waterfalls Tugela (Archa)", "Kaisher Waterfalls Tugela (Ёлочка)",
         "Kaisher Peaks", 255615, 10, "132×694 mm", "AC5", "herringbone"),
        (3, 2, "lam_alsapan_strong_465", "alsapan_strong_465", "laminat",
         "Alsapan Strong 465", "Ламинат Alsapan Strong 465",
         "Alsapan", 401680, 12, "214×1286 mm", "AC5", "straight"),
        (3, 3, "lam_qs_eligna_8635", "qs_eligna_8635", "laminat",
         "Quick-Step Eligna Wide 8635", "Ламинат Quick-Step UWH 8635",
         "Quick-Step", 146065, 8, "190×1380 mm", "AC4", "straight"),
        (3, 4, "archa_kaisher_palouse", "kaisher_palouse", "archa",
         "Kaisher Waterfalls Palouse (Archa)", "Kaisher Waterfalls Palouse (Ёлочка)",
         "Kaisher Peaks", 255615, 10, "132×694 mm", "AC5", "herringbone"),
        (3, 5, "archa_alsapan_liberte_608", "alsapan_liberte_608", "archa",
         "Alsapan Liberte 608 (Archa)", "Alsapan Liberte 608 (Ёлочка)",
         "Alsapan", 401680, 10, "143×640 mm", "AC5", "herringbone"),
        (3, 6, "lam_qs_capture_4766", "qs_capture_4766", "laminat",
         "Quick-Step Capture SIU 4766", "Ламинат Quick-Step Capture 4766",
         "Quick-Step", 450368, 12, "212×1380 mm", "AC5", "straight"),
        (3, 7, "lam_qs_capture_4750", "qs_capture_4750", "laminat",
         "Quick-Step Capture SIU 4750", "Ламинат Quick-Step Capture 4750",
         "Quick-Step", 450368, 12, "212×1380 mm", "AC5", "straight"),
        (3, 8, "lam_alsapan_xl_903", "alsapan_xl_903", "laminat",
         "Alsapan Distingo XL 903", "Ламинат Alsapan Distingo XL 903",
         "Alsapan", 315000, 10, "172×1286 mm", "AC5", "straight"),
    ]
    for pg, idx, mid, slug, cat, uz, ru, brand, price, thick, dims, wear, pat in poll2_items:
        specs.append({
            "source": "poll2",
            "page": pg,
            "box_idx": idx,
            # Top 20% removes blue circle badges, Quick-Step/Alsapan stickers, and heart icon
            # Left/Right 9% removes black handle slots on bottom-left/right
            "crop": (0.25, 0.14, 0.10, 0.14),
            "id": mid,
            "slug": slug,
            "flooringCategory": cat,
            "uz": uz,
            "ru": ru,
            "brand": brand,
            "priceUzsPerSqm": price,
            "thicknessMm": thick,
            "dimensionsLabel": dims,
            "wearClass": wear,
            "waterproof": False,
            "layoutPattern": pat,
            "tileSizeMeters": 0.95 if pat == "herringbone" else 1.38,
            "tileHeightMeters": 0.95 if pat == "herringbone" else 1.38,
            "roughness": 0.56,
            "metalness": 0.03,
            "bumpScale": 0.012,
        })

    # -----------------------------------------------------------------------
    # 3. POLL 3 — Europol Tabiiy Parket (Avazzo & HARO)
    # Page 1: Skip idx 0 & 1 (broken no-image placeholders!). Keep idx 2..5.
    # Page 2: Keep idx 0..8.
    # Page 3: Keep idx 0..8.
    # -----------------------------------------------------------------------
    poll3_items = [
        # Page 1: detector auto-skips the 2 broken placeholder cards -> valid cards are indices 0..3
        (1, 0, "parket_avazzo_oak_classic", "avazzo_oak_classic",
         "Avazzo Tabiiy Eman Parket", "Паркетная доска Avazzo Дуб Классик",
         "Avazzo", 730327, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        (1, 1, "parket_avazzo_walnut_warm", "avazzo_walnut_warm",
         "Avazzo Issiq Yong‘oq Parket", "Паркетная доска Avazzo Тёплый Орех",
         "Avazzo", 730327, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        (1, 2, "parket_avazzo_honey_oak", "avazzo_honey_oak",
         "Avazzo Asal Eman Parket", "Паркетная доска Avazzo Медовый Дуб",
         "Avazzo", 730327, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        # idx 3 has mos-parket.ru bottom watermark -> crop bottom 26%!
        (1, 3, "parket_avazzo_ash_natural", "avazzo_ash_natural",
         "Avazzo Tabiiy Shumtol Parket", "Паркетная доска Avazzo Ясень Натурал",
         "Avazzo", 681639, 14, "188×2266 mm", (0.18, 0.26, 0.08, 0.12)),

        (2, 0, "parket_haro_547518", "haro_547518",
         "HARO 547518 Premium Parket", "Паркетная доска HARO 547518",
         "HARO", 1643236, 13.5, "173×2200 mm", (0.20, 0.08, 0.08, 0.12)),
        (2, 1, "parket_haro_547501", "haro_547501",
         "HARO 547501 Oq Eman Parket", "Паркетная доска HARO 547501",
         "HARO", 1399794, 13.5, "180×2200 mm", (0.20, 0.08, 0.08, 0.12)),
        (2, 2, "parket_haro_547505", "haro_547505",
         "HARO 547505 Tabiiy Eman Parket", "Паркетная доска HARO 547505",
         "HARO", 1399794, 13.5, "180×2200 mm", (0.20, 0.08, 0.08, 0.12)),
        (2, 3, "parket_avazzo_smoked", "avazzo_smoked",
         "Avazzo Tutunli Eman Parket", "Паркетная доска Avazzo Копчёный Дуб",
         "Avazzo", 1083319, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        (2, 4, "parket_avazzo_light_sand", "avazzo_light_sand",
         "Avazzo Qumrang Parket", "Паркетная доска Avazzo Песочный Дуб",
         "Avazzo", 486885, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        (2, 5, "parket_avazzo_golden_oak", "avazzo_golden_oak",
         "Avazzo Oltin Eman Parket", "Паркетная доска Avazzo Золотой Дуб",
         "Avazzo", 925081, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        (2, 7, "parket_avazzo_ivory_ash", "avazzo_ivory_ash",
         "Avazzo Fil Suyagi Parket", "Паркетная доска Avazzo Слоновая Кость",
         "Avazzo", 608606, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),

        (3, 0, "parket_avazzo_white_washed", "avazzo_white_washed",
         "Avazzo Oqartirilgan Eman Parket", "Паркетная доска Avazzo Белёный Дуб",
         "Avazzo", 973770, 14, "138×2000 mm", (0.18, 0.08, 0.08, 0.12)),
        (3, 1, "parket_avazzo_burnt_sienna", "avazzo_burnt_sienna",
         "Avazzo Story Burnt Sienna", "Паркетная доска Avazzo Burnt Sienna",
         "Avazzo", 1120000, 14, "138×1116 mm", (0.18, 0.08, 0.08, 0.12)),
        (3, 2, "parket_avazzo_fawn_brown", "avazzo_fawn_brown",
         "Avazzo Essence To‘q Jigarrang", "Паркетная доска Avazzo Fawn Brown",
         "Avazzo", 1120000, 14, "138×1116 mm", (0.18, 0.08, 0.08, 0.12)),
        (3, 3, "parket_avazzo_polar_white", "avazzo_polar_white",
         "Avazzo Essence Polar White", "Паркетная доска Avazzo Polar White",
         "Avazzo", 973770, 14, "138×1116 mm", (0.18, 0.08, 0.08, 0.12)),
        (3, 4, "parket_avazzo_brushed_antique", "avazzo_brushed_antique",
         "Avazzo Story Brushed Antique", "Паркетная доска Avazzo Brushed Antique",
         "Avazzo", 1484999, 14, "188×2266 mm", (0.18, 0.08, 0.08, 0.12)),
        (3, 5, "parket_avazzo_dawn_hamlet", "avazzo_dawn_hamlet",
         "Avazzo Dawn Hamlet Oq Parket", "Паркетная доска Avazzo Dawn Hamlet",
         "Avazzo", 980000, 14, "188×1800 mm", (0.18, 0.08, 0.08, 0.12)),
        (3, 8, "parket_avazzo_story_tender", "avazzo_story_tender",
         "Avazzo Story Tender Parket", "Паркетная доска Avazzo Story Tender",
         "Avazzo", 890000, 14, "138×1116 mm", (0.18, 0.08, 0.08, 0.12)),
    ]
    for pg, idx, mid, slug, uz, ru, brand, price, thick, dims, crop_cfg in poll3_items:
        specs.append({
            "source": "poll3",
            "page": pg,
            "box_idx": idx,
            "crop": crop_cfg,
            "id": mid,
            "slug": slug,
            "flooringCategory": "parket",
            "uz": uz,
            "ru": ru,
            "brand": brand,
            "priceUzsPerSqm": price,
            "thicknessMm": thick,
            "dimensionsLabel": dims,
            "wearClass": "14mm Parket",
            "waterproof": False,
            "layoutPattern": "straight",
            "tileSizeMeters": 1.60,
            "tileHeightMeters": 1.60,
            "roughness": 0.44,
            "metalness": 0.04,
            "bumpScale": 0.015,
        })

    # -----------------------------------------------------------------------
    # 4. POLL 4 — Europol Linoleum / Vinil (Forbo, Bomeifloor, IVC)
    # Explicitly SKIP glare-distorted rolled photos on black backgrounds:
    #   page 2 idx 4 (Forbo 5508), page 3 idx 4 (Bomeifloor N 6372), page 3 idx 8 (N 6351)
    # -----------------------------------------------------------------------
    poll4_items = [
        (1, 0, "lino_forbo_72421", "forbo_72421", "Forbo Emerald 72421 (Ko‘k)", "Линолеум Forbo Emerald 72421", "Forbo", 146065),
        (1, 1, "lino_bomei_bosco_1001", "bomei_bosco_1001", "Bomeifloor Bosco 1001 (Qaymoq)", "Линолеум Bomeifloor Bosco 1001", "Bomeifloor", 109549),
        (1, 2, "lino_ivc_centra_t92", "ivc_centra_t92", "IVC Centra T92 (Kulrang)", "Линолеум IVC Centra T92", "IVC", 121721),
        (1, 3, "lino_forbo_72406", "forbo_72406", "Forbo Emerald 72406 (Bej)", "Линолеум Forbo Emerald 72406", "Forbo", 146065),
        (1, 4, "lino_bomei_bosco_1004", "bomei_bosco_1004", "Bomeifloor Bosco 1004 (Och kulrang)", "Линолеум Bomeifloor Bosco 1004", "Bomeifloor", 109549),
        (1, 5, "lino_forbo_72422", "forbo_72422", "Forbo Emerald 72422 (Grafit)", "Линолеум Forbo Emerald 72422", "Forbo", 146065),

        (2, 0, "lino_forbo_72417", "forbo_72417", "Forbo Emerald 72417 (Beton)", "Линолеум Forbo Emerald 72417", "Forbo", 146065),
        (2, 1, "lino_forbo_72410", "forbo_72410", "Forbo Emerald 72410 (Qumrang)", "Линолеум Forbo Emerald 72410", "Forbo", 146065),
        (2, 2, "lino_forbo_8073", "forbo_8073", "Forbo 8073 Oq Terrazzo Vinil", "Линолеум Forbo 8073 Терраццо", "Forbo", 146065),
        (2, 3, "lino_forbo_8056", "forbo_8056", "Forbo 8056 Bej Terrazzo Vinil", "Линолеум Forbo 8056 Беж", "Forbo", 146065),
        (2, 5, "lino_forbo_8053", "forbo_8053", "Forbo 8053 Kulrang Terrazzo", "Линолеум Forbo 8053 Серый", "Forbo", 146065),
        (2, 6, "lino_forbo_8063", "forbo_8063", "Forbo 8063 Terrakota Vinil", "Линолеум Forbo 8063 Терракота", "Forbo", 146065),
        (2, 7, "lino_forbo_8057", "forbo_8057", "Forbo 8057 Oltin Qum Vinil", "Линолеум Forbo 8057 Песочный", "Forbo", 146065),
        (2, 8, "lino_forbo_8011", "forbo_8011", "Forbo 8011 Antratsit Vinil", "Линолеум Forbo 8011 Антрацит", "Forbo", 146065),

        (3, 0, "lino_forbo_8059", "forbo_8059", "Forbo 8059 Dengiz Ko‘k Vinil", "Линолеум Forbo 8059 Синий", "Forbo", 146065),
        (3, 1, "lino_bomei_bosco_1005", "bomei_bosco_1005", "Bomeifloor Bosco 1005 (To‘q kulrang)", "Линолеум Bomeifloor Bosco 1005", "Bomeifloor", 109549),
        (3, 2, "lino_bomei_n6378", "bomei_n6378", "Bomeifloor N 6378 (Kumush)", "Линолеум Bomeifloor N 6378", "Bomeifloor", 109549),
        (3, 3, "lino_bomei_n6373", "bomei_n6373", "Bomeifloor N 6373 (Tosh kulrang)", "Линолеум Bomeifloor N 6373", "Bomeifloor", 109549),
        (3, 5, "lino_bomei_n6365", "bomei_n6365", "Bomeifloor N 6365 (Och zaytun)", "Линолеум Bomeifloor N 6365", "Bomeifloor", 109549),
        (3, 6, "lino_bomei_n6363", "bomei_n6363", "Bomeifloor N 6363 (Yashil)", "Линолеум Bomeifloor N 6363", "Bomeifloor", 109549),
        (3, 7, "lino_bomei_n6361", "bomei_n6361", "Bomeifloor N 6361 (Moviy-kulrang)", "Линолеум Bomeifloor N 6361", "Bomeifloor", 109549),
    ]
    for pg, idx, mid, slug, uz, ru, brand, price in poll4_items:
        specs.append({
            "source": "poll4",
            "page": pg,
            "box_idx": idx,
            "crop": (0.16, 0.08, 0.08, 0.14),
            "id": mid,
            "slug": slug,
            "flooringCategory": "linoleum",
            "uz": uz,
            "ru": ru,
            "brand": brand,
            "priceUzsPerSqm": price,
            "thicknessMm": 2.0,
            "dimensionsLabel": "2.0m rulon",
            "wearClass": "34/43",
            "waterproof": True,
            "layoutPattern": "roll",
            "tileSizeMeters": 1.20,
            "tileHeightMeters": 1.20,
            "roughness": 0.42,
            "metalness": 0.03,
            "bumpScale": 0.005,
        })

    # -----------------------------------------------------------------------
    # 5. POLL 5 — Europol Kovrolin / Carpet (Balsan, Cobalt)
    # Note: page 2 idx 8 (Voyager 0120) sits on a white marble frame -> strict inner crop!
    # -----------------------------------------------------------------------
    poll5_items = [
        (1, 0, "carp_balsan_sweet_0905", "balsan_sweet_0905", "Balsan Sweet Dreams 0905 (Bej)", "Ковролин Balsan Sweet Dreams 0905", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (1, 1, "carp_balsan_sweet_0610", "balsan_sweet_0610", "Balsan Sweet Dreams 0610 (Kofe)", "Ковролин Balsan Sweet Dreams 0610", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (1, 2, "carp_balsan_smart_0520", "balsan_smart_0520", "Balsan Smart 0520 (Naqshli)", "Ковролин Balsan Smart 0520", "Balsan", 1351105, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (1, 3, "carp_balsan_voyager_0980", "balsan_voyager_0980", "Balsan Voyager 0980 (Grafit)", "Ковролин Balsan Voyager 0980", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (1, 4, "carp_balsan_tram_0140", "balsan_tram_0140", "Balsan Tramontane 0140 (To‘q ko‘k)", "Ковролин Balsan Tramontane 0140", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (1, 5, "carp_balsan_tram_0610", "balsan_tram_0610", "Balsan Tramontane 0610 (Jigarrang)", "Ковролин Balsan Tramontane 0610", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (1, 6, "carp_balsan_tram_0950", "balsan_tram_0950", "Balsan Tramontane 0950 (Antratsit)", "Ковролин Balsan Tramontane 0950", "Balsan", 596434, "4.0m rulon", "roll", (0.18, 0.08, 0.08, 0.14)),
        (1, 8, "carp_balsan_voyager_0930", "balsan_voyager_0930", "Balsan Voyager 0930 (Kumush)", "Ковролин Balsan Voyager 0930", "Balsan", 486885, "4.0m rulon", "roll", (0.18, 0.08, 0.08, 0.14)),

        (2, 0, "carp_cobalt_sdn_64061", "cobalt_sdn_64061", "Cobalt SDN 64061 (50×50 sm plitka)", "Модульный ковролин Cobalt 64061", "Cobalt", 465000, "50×50 sm", "tile", (0.16, 0.08, 0.08, 0.14)),
        (2, 1, "carp_balsan_groove_0610", "balsan_groove_0610", "Balsan Groove 0610 (50×50 sm)", "Модульный ковролин Balsan Groove", "Balsan", 791188, "50×50 sm", "tile", (0.16, 0.08, 0.08, 0.14)),
        (2, 2, "carp_balsan_palais_0970", "balsan_palais_0970", "Balsan Grand Palais 0970 (Shokolad)", "Ковролин Balsan Grand Palais 0970", "Balsan", 912909, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (2, 3, "carp_balsan_louvre_0605", "balsan_louvre_0605", "Balsan Louvre DD 0605 (Qumrang)", "Ковролин Balsan Louvre 0605", "Balsan", 596434, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (2, 4, "carp_balsan_l480_0970", "balsan_l480_0970", "Balsan L 480-0970 (To‘q kulrang)", "Ковролин Balsan L 480-0970", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (2, 5, "carp_balsan_voyager_0920", "balsan_voyager_0920", "Balsan Voyager 0920 (Oq-kulrang)", "Ковролин Balsan Voyager 0920", "Balsan", 486885, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        # Voyager 0120 sits inside a marble frame -> crop 18% inward on all sides!
        (2, 8, "carp_balsan_voyager_0120", "balsan_voyager_0120", "Balsan Voyager 0120 (Qirollik ko‘k)", "Ковролин Balsan Voyager 0120", "Balsan", 365164, "50×50 sm", "tile", (0.20, 0.18, 0.16, 0.16)),

        (3, 0, "carp_balsan_sky_0940", "balsan_sky_0940", "Balsan Sky 0940 (Kulrang)", "Ковролин Balsan Sky 0940", "Balsan", 304303, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (3, 1, "carp_balsan_ganius_0640", "balsan_ganius_0640", "Balsan Ganius Planks 0640", "Ковролин Balsan Ganius 0640", "Balsan", 608606, "25×100 sm", "tile", (0.16, 0.08, 0.08, 0.14)),
        (3, 2, "carp_balsan_palais_0920", "balsan_palais_0920", "Balsan Grand Palais 0920 (Qaymoq)", "Ковролин Balsan Grand Palais 0920", "Balsan", 912909, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (3, 3, "carp_balsan_ganius_0620", "balsan_ganius_0620", "Balsan Ganius Planks 0620 (Bej)", "Ковролин Balsan Ganius 0620", "Balsan", 608606, "25×100 sm", "tile", (0.16, 0.08, 0.08, 0.14)),
        (3, 4, "carp_balsan_sky_0640", "balsan_sky_0640", "Balsan Sky 0640 (Zaytun)", "Ковролин Balsan Sky 0640", "Balsan", 304303, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
        (3, 5, "carp_balsan_skyscr_0960", "balsan_skyscr_0960", "Balsan Skyscraper 0960 (Qora-kulrang)", "Ковролин Balsan Skyscraper 0960", "Balsan", 365164, "4.0m rulon", "roll", (0.16, 0.08, 0.08, 0.14)),
    ]
    for pg, idx, mid, slug, uz, ru, brand, price, dims, pat, crop_cfg in poll5_items:
        specs.append({
            "source": "poll5",
            "page": pg,
            "box_idx": idx,
            "crop": crop_cfg,
            "id": mid,
            "slug": slug,
            "flooringCategory": "kovrolin",
            "uz": uz,
            "ru": ru,
            "brand": brand,
            "priceUzsPerSqm": price,
            "thicknessMm": 8.0,
            "dimensionsLabel": dims,
            "wearClass": "32/33",
            "waterproof": False,
            "layoutPattern": pat,
            "tileSizeMeters": 0.50 if pat == "tile" else 1.25,
            "tileHeightMeters": 0.50 if pat == "tile" else 1.25,
            "roughness": 0.92,
            "metalness": 0.0,
            "bumpScale": 0.022,
        })

    # -----------------------------------------------------------------------
    # 6. POLL 6 — Corona Flooring Page 1/3 (24 cards: 12 on page 1 + 12 on page 2)
    # Crop top 22% to completely remove YANGI / EKSKLYUZIV / PREMIUM corner ribbons!
    # -----------------------------------------------------------------------
    poll6_items = [
        # Page 1 (12 cards)
        (1, 0, "archa_corona_07", "corona_07", "archa", "Corona 07 Yong‘oq (Archa)", "Corona 07 Орех (Ёлочка)", 128000, 10, "AC5", "herringbone"),
        (1, 1, "archa_corona_06", "corona_06", "archa", "Corona 06 Och Yong‘oq (Archa)", "Corona 06 Светлый Орех (Ёлочка)", 128000, 10, "AC5", "herringbone"),
        (1, 2, "lam_corona_1088", "corona_1088", "laminat", "Corona 1088 Kulrang Yong‘oq", "Ламинат Corona 1088 Орех", 110000, 10, "AC5", "straight"),
        (1, 3, "lam_corona_1077", "corona_1077", "laminat", "Corona 1077 Moviy Eman", "Ламинат Corona 1077 Дуб", 110000, 10, "AC5", "straight"),
        (1, 4, "lam_corona_1076", "corona_1076", "laminat", "Corona 1076 Kumush Eman", "Ламинат Corona 1076 Дуб", 110000, 10, "AC5", "straight"),
        (1, 5, "lam_corona_1045", "corona_1045", "laminat", "Corona 1045 Tabiiy Yong‘oq", "Ламинат Corona 1045 Орех", 110000, 10, "AC5", "straight"),
        (1, 6, "lam_corona_1044", "corona_1044", "laminat", "Corona 1044 Och Yong‘oq", "Ламинат Corona 1044 Светлый Орех", 110000, 10, "AC5", "straight"),
        (1, 7, "lam_corona_v42", "corona_v42", "laminat", "Corona V-42 Kuydirilgan Yong‘oq", "Ламинат Corona V-42 Орех", 85000, 8, "AC5", "straight"),
        (1, 8, "lam_corona_v41", "corona_v41", "laminat", "Corona V-41 Yumshoq Yong‘oq", "Ламинат Corona V-41 Орех", 85000, 8, "AC5", "straight"),
        (1, 9, "lam_corona_v40", "corona_v40", "laminat", "Corona V-40 Oq Eman", "Ламинат Corona V-40 Белый Дуб", 91000, 8, "AC5", "straight"),
        (1, 10, "lam_corona_1059", "corona_1059", "laminat", "Corona 1059 Klassik Yong‘oq", "Ламинат Corona 1059 Орех", 110000, 10, "AC5", "straight"),
        (1, 11, "lam_corona_1058", "corona_1058", "laminat", "Corona 1058 Issiq Yong‘oq", "Ламинат Corona 1058 Тёплый Орех", 110000, 10, "AC5", "straight"),

        # Page 2 (12 cards)
        (2, 0, "archa_corona_04", "corona_04", "archa", "Corona 04 Klassik Yong‘oq (Archa)", "Corona 04 Орех (Ёлочка)", 128000, 10, "AC5", "herringbone"),
        (2, 1, "archa_corona_03", "corona_03", "archa", "Corona 03 Kuydirilgan Yong‘oq (Archa)", "Corona 03 Копчёный Орех (Ёлочка)", 122000, 10, "AC5", "herringbone"),
        (2, 2, "archa_corona_a1051", "corona_a1051", "archa", "Corona A-1051 Yumshoq Yong‘oq (Archa)", "Corona A-1051 Орех (Ёлочка)", 122000, 10, "AC5", "herringbone"),
        (2, 3, "lam_corona_1054", "corona_1054", "laminat", "Corona 1054 To‘q Yong‘oq", "Ламинат Corona 1054 Тёмный Орех", 103000, 10, "AC5", "straight"),
        (2, 4, "lam_corona_1053", "corona_1053", "laminat", "Corona 1053 Tabiiy Yong‘oq", "Ламинат Corona 1053 Орех", 110000, 10, "AC5", "straight"),
        (2, 5, "lam_corona_235", "corona_235", "laminat", "Corona 235 Premium Yong‘oq 12mm", "Ламинат Corona 235 12мм", 132000, 12, "AC5", "straight"),
        (2, 6, "lam_corona_220", "corona_220", "laminat", "Corona 220 Yumshoq Yong‘oq 12mm", "Ламинат Corona 220 12мм", 132000, 12, "AC5", "straight"),
        (2, 7, "lam_corona_231", "corona_231", "laminat", "Corona 231 Qumrang Yong‘oq 12mm", "Ламинат Corona 231 12мм", 132000, 12, "AC5", "straight"),
        (2, 8, "lam_corona_1289", "corona_1289", "laminat", "Corona 1289 Oq Premium 12mm", "Ламинат Corona 1289 Белый 12мм", 120000, 12, "AC5", "straight"),
        (2, 9, "lam_corona_v06", "corona_v06", "laminat", "Corona V-06 Oq Eman", "Ламинат Corona V-06 Белый", 84000, 8, "AC5", "straight"),
        (2, 10, "lam_corona_v22", "corona_v22", "laminat", "Corona V-22 Yumshoq Oq", "Ламинат Corona V-22 Светлый", 84000, 8, "AC5", "straight"),
        (2, 11, "lam_corona_v26", "corona_v26", "laminat", "Corona V-26 Yumshoq Yong‘oq", "Ламинат Corona V-26 Орех", 84000, 8, "AC5", "straight"),
    ]
    for pg, idx, mid, slug, cat, uz, ru, price, thick, wear, pat in poll6_items:
        specs.append({
            "source": "poll6",
            "page": pg,
            "box_idx": idx,
            "crop": (0.24, 0.05, 0.04, 0.04),
            "id": mid,
            "slug": slug,
            "flooringCategory": cat,
            "uz": uz,
            "ru": ru,
            "brand": "Corona Flooring",
            "priceUzsPerSqm": price,
            "thicknessMm": thick,
            "dimensionsLabel": "130×650 mm" if pat == "herringbone" else "195×1215 mm",
            "wearClass": wear,
            "waterproof": False,
            "layoutPattern": pat,
            "tileSizeMeters": 0.92 if pat == "herringbone" else 1.25,
            "tileHeightMeters": 0.92 if pat == "herringbone" else 1.25,
            "roughness": 0.55,
            "metalness": 0.03,
            "bumpScale": 0.012,
        })

    # -----------------------------------------------------------------------
    # 7. POLL 7 — Corona Flooring Page 2/3 (24 cards: 12 on page 1 + 12 on page 2)
    # -----------------------------------------------------------------------
    poll7_items = [
        # Page 1 (12 cards)
        (1, 0, "lam_corona_v29", "corona_v29", "laminat", "Corona V-29 Oltin Yong‘oq", "Ламинат Corona V-29 Орех", 89000, 8, "AC5", "straight"),
        (1, 1, "lam_corona_v01", "corona_v01", "laminat", "Corona V-01 Oq Eman", "Ламинат Corona V-01 Белый", 84000, 8, "AC5", "straight"),
        (1, 2, "lam_corona_v03", "corona_v03", "laminat", "Corona V-03 Qaymoq Rang", "Ламинат Corona V-03 Кремовый", 89000, 8, "AC5", "straight"),
        (1, 3, "lam_corona_v27", "corona_v27", "laminat", "Corona V-27 Tabiiy Yong‘oq", "Ламинат Corona V-27 Орех", 84000, 8, "AC5", "straight"),
        (1, 4, "lam_corona_1055", "corona_1055", "laminat", "Corona 1055 Sutli Rang", "Ламинат Corona 1055 Молочный", 110000, 10, "AC5", "straight"),
        (1, 5, "lam_corona_817", "corona_817", "laminat", "Corona 817 Oq Eman", "Ламинат Corona 817 Белый", 85000, 8, "AC5", "straight"),
        (1, 6, "lam_corona_218", "corona_218", "laminat", "Corona 218 To‘q Shokolad 12mm", "Ламинат Corona 218 Шоколад 12мм", 120000, 12, "AC5", "straight"),
        (1, 7, "lam_corona_823", "corona_823", "laminat", "Corona 823 Oq Kulrang", "Ламинат Corona 823 Светлый", 85000, 8, "AC5", "straight"),
        (1, 8, "lam_corona_v16", "corona_v16", "laminat", "Corona V-16 Asal Yong‘oq", "Ламинат Corona V-16 Орех", 89000, 8, "AC5", "straight"),
        (1, 9, "lam_corona_1277", "corona_1277", "laminat", "Corona 1277 Sutli Premium 12mm", "Ламинат Corona 1277 12мм", 120000, 12, "AC5", "straight"),
        (1, 10, "lam_corona_1254", "corona_1254", "laminat", "Corona 1254 Yumshoq Oq 12mm", "Ламинат Corona 1254 12мм", 120000, 12, "AC5", "straight"),
        (1, 11, "archa_corona_4485", "corona_4485", "archa", "Corona 4485 Premium Yong‘oq (Archa)", "Corona 4485 Премиум (Ёлочка)", 144000, 12, "AC5", "herringbone"),

        # Page 2 (12 cards)
        (2, 0, "lam_corona_80", "corona_80", "laminat", "Corona 80 Oq Tejamkor", "Ламинат Corona 80 Белый", 60000, 8, "AC4", "straight"),
        (2, 1, "lam_corona_84", "corona_84", "laminat", "Corona 84 Oq-Bej", "Ламинат Corona 84 Светлый", 72000, 8, "AC4", "straight"),
        (2, 2, "lam_corona_221", "corona_221", "laminat", "Corona 221 Tabiiy Yong‘oq 12mm", "Ламинат Corona 221 12мм", 132000, 12, "AC5", "straight"),
        (2, 3, "lam_corona_v14", "corona_v14", "laminat", "Corona V-14 Jigarrang Yong‘oq", "Ламинат Corona V-14 Орех", 85000, 8, "AC5", "straight"),
        (2, 4, "lam_corona_v32", "corona_v32", "laminat", "Corona V-32 Oltin Yong‘oq", "Ламинат Corona V-32 Золотой Орех", 85000, 8, "AC5", "straight"),
        (2, 5, "lam_corona_v07", "corona_v07", "laminat", "Corona V-07 Oq Eman", "Ламинат Corona V-07 Белый Дуб", 85000, 8, "AC5", "straight"),
        (2, 6, "lam_corona_v15", "corona_v15", "laminat", "Corona V-15 Kumush Oq Eman", "Ламинат Corona V-15 Белый Дуб", 89000, 8, "AC5", "straight"),
        (2, 7, "lam_corona_v17", "corona_v17", "laminat", "Corona V-17 Qumrang Yong‘oq", "Ламинат Corona V-17 Орех", 85000, 8, "AC5", "straight"),
        (2, 8, "archa_corona_892", "corona_892", "archa", "Corona 892 Yumshoq Yong‘oq (Archa)", "Corona 892 Орех (Ёлочка)", 116000, 8, "AC5", "herringbone"),
        (2, 9, "archa_corona_895", "corona_895", "archa", "Corona 895 Tabiiy Yong‘oq (Archa)", "Corona 895 Орех (Ёлочка)", 116000, 8, "AC5", "herringbone"),
        (2, 10, "archa_corona_896", "corona_896", "archa", "Corona 896 Klassik Yong‘oq (Archa)", "Corona 896 Классик (Ёлочка)", 116000, 8, "AC5", "herringbone"),
        (2, 11, "archa_corona_897", "corona_897", "archa", "Corona 897 To‘q Yong‘oq (Archa)", "Corona 897 Тёмный Орех (Ёлочка)", 116000, 8, "AC5", "herringbone"),
    ]
    for pg, idx, mid, slug, cat, uz, ru, price, thick, wear, pat in poll7_items:
        specs.append({
            "source": "poll7",
            "page": pg,
            "box_idx": idx,
            "crop": (0.24, 0.05, 0.04, 0.04),
            "id": mid,
            "slug": slug,
            "flooringCategory": cat,
            "uz": uz,
            "ru": ru,
            "brand": "Corona Flooring",
            "priceUzsPerSqm": price,
            "thicknessMm": thick,
            "dimensionsLabel": "130×650 mm" if pat == "herringbone" else "195×1215 mm",
            "wearClass": wear,
            "waterproof": False,
            "layoutPattern": pat,
            "tileSizeMeters": 0.92 if pat == "herringbone" else 1.25,
            "tileHeightMeters": 0.92 if pat == "herringbone" else 1.25,
            "roughness": 0.55,
            "metalness": 0.03,
            "bumpScale": 0.012,
        })

    return specs


# ---------------------------------------------------------------------------
# Architectural 10-Variant Kafel & Keramogranit PBR Generator (1024x1024)
# ---------------------------------------------------------------------------
def load_polyhaven(name: str, size: int = KAFEL_SIZE) -> Optional[np.ndarray]:
    p = POLYHAVEN_TEX / name / "diffuse.jpg"
    if not p.exists():
        return None
    im = Image.open(p).convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    return np.asarray(im, dtype=np.float32)


def fbm_noise(size: int, seed: int, octaves: int = 5) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 0.5
    freq = 4
    for _ in range(octaves):
        small = rng.random((freq, freq)).astype(np.float32)
        up = np.asarray(
            Image.fromarray((small * 255).astype(np.uint8)).resize((size, size), Image.Resampling.BICUBIC),
            dtype=np.float32,
        ) / 255.0
        acc += up * amp
        amp *= 0.5
        freq = min(size, freq * 2)
    acc = (acc - acc.min()) / max(1e-6, acc.max() - acc.min())
    return acc


def draw_grout_grid(
    arr: np.ndarray,
    rows: int,
    cols: int,
    grout_px: int,
    grout_rgb: Tuple[int, int, int],
    stagger: bool = False,
) -> np.ndarray:
    h, w, _ = arr.shape
    out = arr.copy()
    row_h = h // rows
    col_w = w // cols
    half_g = max(1, grout_px // 2)

    # Subtle per-tile tonal variation (real kiln ceramic batch realism)
    rng = np.random.default_rng(rows * 97 + cols * 31)
    for r in range(rows):
        y0 = r * row_h
        y1 = h if r == rows - 1 else (r + 1) * row_h
        shift = (col_w // 2) if (stagger and r % 2 == 1) else 0
        for c in range(-1, cols + 1):
            x0 = c * col_w + shift
            x1 = x0 + col_w
            cx0, cx1 = max(0, x0), min(w, x1)
            if cx1 <= cx0:
                continue
            tint = float(rng.uniform(0.975, 1.025))
            out[y0:y1, cx0:cx1] = np.clip(out[y0:y1, cx0:cx1] * tint, 0, 255)

    # Horizontal grout lines + soft bevel
    for r in range(rows):
        yc = r * row_h
        for dy in range(-half_g, half_g + 1):
            yy = (yc + dy) % h
            out[yy, :, :] = grout_rgb
        # Soft bevel highlight/shadow
        out[(yc + half_g + 1) % h, :, :] *= 0.94
        out[(yc - half_g - 1) % h, :, :] *= 0.96

    # Vertical grout lines
    for r in range(rows):
        y0 = r * row_h
        y1 = h if r == rows - 1 else (r + 1) * row_h
        shift = (col_w // 2) if (stagger and r % 2 == 1) else 0
        for c in range(cols):
            xc = (c * col_w + shift) % w
            for dx in range(-half_g, half_g + 1):
                xx = (xc + dx) % w
                out[y0:y1, xx, :] = grout_rgb
            out[y0:y1, (xc + half_g + 1) % w, :] *= 0.94
            out[y0:y1, (xc - half_g - 1) % w, :] *= 0.96

    return np.clip(out, 0, 255)


def generate_kafel_catalog() -> List[Dict]:
    S = KAFEL_SIZE
    marble_base = load_polyhaven("marble_01", S)
    concrete_base = load_polyhaven("concrete_floor_worn_001", S)
    stone_base = load_polyhaven("stone_tiles_02", S)
    wood_base = load_polyhaven("wood_floor", S)
    plaster_base = load_polyhaven("beige_wall_001", S)

    y_grid, x_grid = np.mgrid[0:S, 0:S].astype(np.float32) / S

    def marble_vein_field(seed: int, scale: float = 4.5) -> np.ndarray:
        n1 = fbm_noise(S, seed, 5)
        n2 = fbm_noise(S, seed + 17, 5)
        wave = np.sin((x_grid * scale + y_grid * (scale * 0.7) + n1 * 2.2) * math.pi)
        vein = np.power(1.0 - np.abs(wave), 6.0) * (0.4 + 0.6 * n2)
        return np.clip(vein, 0.0, 1.0)

    kafel_defs: List[Dict] = []

    # 1. Oq Carrara Marmar (60x120) — High-gloss white Italian marble with crisp grey veins
    v1 = marble_vein_field(101, 3.6)
    v1b = marble_vein_field(102, 7.2) * 0.45
    base1 = np.full((S, S, 3), [245.0, 245.0, 243.0], dtype=np.float32)
    if marble_base is not None:
        m_norm = marble_base / max(1.0, marble_base.mean())
        base1 = np.clip(base1 * (0.85 + 0.15 * m_norm), 0, 255)
    vein_col = np.array([152.0, 158.0, 166.0], dtype=np.float32)
    t1 = base1 * (1.0 - 0.55 * v1[:, :, None]) + vein_col * (0.55 * v1[:, :, None])
    t1 = t1 * (1.0 - 0.30 * v1b[:, :, None]) + np.array([185, 190, 196]) * (0.30 * v1b[:, :, None])
    t1 = draw_grout_grid(t1, rows=2, cols=1, grout_px=4, grout_rgb=(208, 210, 212), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t1.astype(np.uint8)),
        "id": "tile_carrara_gloss_60x120",
        "slug": "carrara_gloss_60x120",
        "uz": "Oq Carrara Marmar (60×120)",
        "ru": "Керамогранит Каррара Глянец (60×120)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 245000,
        "thicknessMm": 10,
        "dimensionsLabel": "60×120 sm",
        "wearClass": "PEI 4 · Glans",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.14,
        "metalness": 0.08,
        "bumpScale": 0.004,
    })

    # 2. Calacatta Gold Marmar (60x120) — Luxury warm white with gold & taupe veins
    v2 = marble_vein_field(201, 3.2)
    v2_gold = marble_vein_field(202, 4.1)
    t2 = np.full((S, S, 3), [249.0, 246.0, 239.0], dtype=np.float32)
    t2 = t2 * (1.0 - 0.52 * v2[:, :, None]) + np.array([168.0, 156.0, 140.0]) * (0.52 * v2[:, :, None])
    gold_mask = np.clip((v2_gold - 0.35) * 1.9, 0.0, 1.0)
    t2 = t2 * (1.0 - 0.68 * gold_mask[:, :, None]) + np.array([208.0, 166.0, 92.0]) * (0.68 * gold_mask[:, :, None])
    t2 = draw_grout_grid(t2, rows=2, cols=1, grout_px=4, grout_rgb=(218, 210, 196), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t2.astype(np.uint8)),
        "id": "tile_calacatta_gold_60x120",
        "slug": "calacatta_gold_60x120",
        "uz": "Calacatta Gold Marmar (60×120)",
        "ru": "Керамогранит Калакатта Голд (60×120)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 295000,
        "thicknessMm": 10,
        "dimensionsLabel": "60×120 sm",
        "wearClass": "PEI 4 · Glans",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.13,
        "metalness": 0.10,
        "bumpScale": 0.004,
    })

    # 3. Nero Marquina Qora Marmar (60x120) — Deep obsidian black with crisp white & fine gold veins
    v3 = marble_vein_field(301, 3.8)
    v3_g = marble_vein_field(302, 5.4)
    n3 = fbm_noise(S, 303, 4)
    t3 = np.full((S, S, 3), [28.0, 30.0, 34.0], dtype=np.float32) + (n3[:, :, None] - 0.5) * 14.0
    sharp_w = np.clip((v3 - 0.42) * 2.2, 0.0, 1.0)
    sharp_g = np.clip((v3_g - 0.58) * 2.5, 0.0, 1.0)
    t3 = t3 * (1.0 - 0.85 * sharp_w[:, :, None]) + np.array([236.0, 236.0, 232.0]) * (0.85 * sharp_w[:, :, None])
    t3 = t3 * (1.0 - 0.55 * sharp_g[:, :, None]) + np.array([196.0, 162.0, 96.0]) * (0.55 * sharp_g[:, :, None])
    t3 = draw_grout_grid(np.clip(t3, 0, 255), rows=2, cols=1, grout_px=4, grout_rgb=(18, 20, 24), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t3.astype(np.uint8)),
        "id": "tile_nero_marquina_60x120",
        "slug": "nero_marquina_60x120",
        "uz": "Nero Marquina Qora Marmar (60×120)",
        "ru": "Керамогранит Неро Маркина (60×120)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 310000,
        "thicknessMm": 10,
        "dimensionsLabel": "60×120 sm",
        "wearClass": "PEI 4 · Glans",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.14,
        "metalness": 0.10,
        "bumpScale": 0.004,
    })

    # 4. Issiq Travertin Mat (60x60) — Warm porous sandy beige stone with horizontal sedimentary layers
    n4 = fbm_noise(S, 401, 5)
    bands = 0.5 + 0.5 * np.sin((y_grid * 14.0 + n4 * 1.4) * math.pi)
    t4 = np.zeros((S, S, 3), dtype=np.float32)
    t4[:, :, 0] = 216.0 + bands * 18.0 + (n4 - 0.5) * 16.0
    t4[:, :, 1] = 200.0 + bands * 16.0 + (n4 - 0.5) * 15.0
    t4[:, :, 2] = 174.0 + bands * 14.0 + (n4 - 0.5) * 13.0
    if plaster_base is not None:
        p_norm = plaster_base / max(1.0, plaster_base.mean())
        t4 = t4 * (0.72 + 0.28 * p_norm)
    t4 = draw_grout_grid(np.clip(t4, 0, 255), rows=2, cols=2, grout_px=5, grout_rgb=(176, 162, 142), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t4.astype(np.uint8)),
        "id": "tile_travertine_matte_60x60",
        "slug": "travertine_matte_60x60",
        "uz": "Issiq Travertin Mat (60×60)",
        "ru": "Керамогранит Травертин Матовый (60×60)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 185000,
        "thicknessMm": 9.5,
        "dimensionsLabel": "60×60 sm",
        "wearClass": "PEI 5 · Mat",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.62,
        "metalness": 0.03,
        "bumpScale": 0.012,
    })

    # 5. Zamonaviy Loft Beton (60x60) — Soft architectural concrete porcelain
    n5 = fbm_noise(S, 501, 5)
    if concrete_base is not None:
        c_lum = 0.299 * concrete_base[:, :, 0] + 0.587 * concrete_base[:, :, 1] + 0.114 * concrete_base[:, :, 2]
        c_norm = (c_lum - c_lum.min()) / max(1.0, c_lum.max() - c_lum.min())
        val = 148.0 + c_norm * 46.0 + (n5 - 0.5) * 14.0
    else:
        val = 158.0 + (n5 - 0.5) * 32.0
    t5 = np.stack([val, val * 0.995, val * 0.985], axis=-1)
    t5 = draw_grout_grid(np.clip(t5, 0, 255), rows=2, cols=2, grout_px=5, grout_rgb=(122, 124, 126), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t5.astype(np.uint8)),
        "id": "tile_concrete_loft_60x60",
        "slug": "concrete_loft_60x60",
        "uz": "Zamonaviy Loft Beton (60×60)",
        "ru": "Керамогранит Лофт Бетон (60×60)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 175000,
        "thicknessMm": 9.5,
        "dimensionsLabel": "60×60 sm",
        "wearClass": "PEI 5 · Mat",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.68,
        "metalness": 0.04,
        "bumpScale": 0.014,
    })

    # 6. Venetsiya Terrazzo (60x60) — Warm cream cement with crisp multi-tone marble aggregate chips
    t6_img = Image.new("RGB", (S, S), (236, 232, 224))
    draw6 = ImageDraw.Draw(t6_img)
    rng6 = np.random.default_rng(606)
    chip_colors = [
        (178, 126, 98),   # terracotta
        (92, 102, 114),   # slate grey
        (198, 182, 152),  # warm sand
        (134, 146, 132),  # sage green
        (68, 72, 78),     # charcoal
        (218, 206, 186),  # travertine cream
        (158, 142, 126),  # taupe
    ]
    for _ in range(720):
        cx = int(rng6.integers(0, S))
        cy = int(rng6.integers(0, S))
        rad = float(rng6.uniform(6, 24))
        n_pts = int(rng6.integers(4, 7))
        ang0 = float(rng6.uniform(0, 2 * math.pi))
        pts = []
        for k in range(n_pts):
            a = ang0 + (2 * math.pi * k) / n_pts + float(rng6.uniform(-0.25, 0.25))
            rr = rad * float(rng6.uniform(0.65, 1.15))
            pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
        col = chip_colors[int(rng6.integers(0, len(chip_colors)))]
        # Tile-wrap chips across edges so terrazzo is truly seamless
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                shifted = [(px + ox, py + oy) for px, py in pts]
                if any(-30 <= px <= S + 30 and -30 <= py <= S + 30 for px, py in shifted):
                    draw6.polygon(shifted, fill=col)
    t6 = np.asarray(t6_img, dtype=np.float32)
    t6 = draw_grout_grid(t6, rows=2, cols=2, grout_px=5, grout_rgb=(196, 192, 184), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t6.astype(np.uint8)),
        "id": "tile_terrazzo_venice_60x60",
        "slug": "terrazzo_venice_60x60",
        "uz": "Venetsiya Terrazzo (60×60)",
        "ru": "Керамогранит Венеция Терраццо (60×60)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 220000,
        "thicknessMm": 10,
        "dimensionsLabel": "60×60 sm",
        "wearClass": "PEI 5 · Satin",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.42,
        "metalness": 0.04,
        "bumpScale": 0.008,
    })

    # 7. Geksagon Mozaika Oq-Kulrang — Seamless architectural hexagonal ceramic mosaic
    t7_img = Image.new("RGB", (S, S), (196, 200, 204))  # grout color
    draw7 = ImageDraw.Draw(t7_img)
    rng7 = np.random.default_rng(707)
    hex_cols = 8
    dx = S / hex_cols
    r_hex = dx / math.sqrt(3)
    dy = 1.5 * r_hex
    hex_rows = int(math.ceil(S / dy)) + 2
    hex_palette = [
        (246, 247, 248),
        (240, 242, 244),
        (232, 235, 238),
        (216, 220, 226),
        (194, 200, 208),
        (248, 248, 246),
    ]
    for row in range(-1, hex_rows):
        for col in range(-1, hex_cols + 2):
            cx = col * dx + (dx * 0.5 if row % 2 == 1 else 0.0)
            cy = row * dy
            col_rgb = hex_palette[int(rng7.integers(0, len(hex_palette)))]
            inner_r = r_hex - 3.2
            pts = [
                (cx + inner_r * math.cos(math.radians(60 * k - 30)),
                 cy + inner_r * math.sin(math.radians(60 * k - 30)))
                for k in range(6)
            ]
            draw7.polygon(pts, fill=col_rgb)
    t7 = np.asarray(t7_img, dtype=np.float32)
    n7 = fbm_noise(S, 708, 4)
    t7 = np.clip(t7 + (n7[:, :, None] - 0.5) * 9.0, 0, 255)
    kafel_defs.append({
        "img": Image.fromarray(t7.astype(np.uint8)),
        "id": "tile_hexagon_white_grey",
        "slug": "hexagon_white_grey",
        "uz": "Geksagon Mozaika Oq-Kulrang",
        "ru": "Плитка Гексагон Мозаика (Бело-серая)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 210000,
        "thicknessMm": 9,
        "dimensionsLabel": "20×23 sm",
        "wearClass": "PEI 4 · Mat",
        "tileSizeMeters": 0.90,
        "tileHeightMeters": 0.90,
        "roughness": 0.45,
        "metalness": 0.04,
        "bumpScale": 0.015,
    })

    # 8. Yog'och Effektli Keramogranit (20x120) — Waterproof porcelain wood planks
    if wood_base is not None:
        t8 = wood_base.copy()
        # Warm honey oak porcelain tone
        t8[:, :, 0] = np.clip(t8[:, :, 0] * 1.12 + 12, 0, 255)
        t8[:, :, 1] = np.clip(t8[:, :, 1] * 1.06 + 8, 0, 255)
        t8[:, :, 2] = np.clip(t8[:, :, 2] * 0.94 + 4, 0, 255)
    else:
        n8 = fbm_noise(S, 801, 5)
        grain = 0.5 + 0.5 * np.sin((y_grid * 64.0 + n8 * 3.0) * math.pi)
        t8 = np.stack([182 + grain * 24, 146 + grain * 20, 108 + grain * 14], axis=-1)
    t8 = draw_grout_grid(t8, rows=6, cols=1, grout_px=4, grout_rgb=(126, 106, 86), stagger=True)
    kafel_defs.append({
        "img": Image.fromarray(t8.astype(np.uint8)),
        "id": "tile_wood_porcelain_20x120",
        "slug": "wood_porcelain_20x120",
        "uz": "Yog‘och Effektli Keramogranit (20×120)",
        "ru": "Керамогранит под Дерево (20×120)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 230000,
        "thicknessMm": 10,
        "dimensionsLabel": "20×120 sm",
        "wearClass": "PEI 5 · Mat",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.52,
        "metalness": 0.03,
        "bumpScale": 0.013,
    })

    # 9. Klassik Shaxmat Kafel (45x45) — Timeless cream-white & charcoal marble checkerboard
    v9w = marble_vein_field(901, 5.0)
    v9b = marble_vein_field(902, 5.5)
    light_tile = np.full((S, S, 3), [244.0, 241.0, 234.0], dtype=np.float32) * (1 - 0.28 * v9w[:, :, None]) + np.array([185, 182, 176]) * (0.28 * v9w[:, :, None])
    dark_tile = np.full((S, S, 3), [42.0, 45.0, 50.0], dtype=np.float32) * (1 - 0.32 * v9b[:, :, None]) + np.array([170, 172, 176]) * (0.32 * v9b[:, :, None])
    cell = S // 4
    yy, xx = np.mgrid[0:S, 0:S]
    checker = ((yy // cell) + (xx // cell)) % 2 == 0
    t9 = np.where(checker[:, :, None], light_tile, dark_tile)
    t9 = draw_grout_grid(t9, rows=4, cols=4, grout_px=4, grout_rgb=(156, 156, 154), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t9.astype(np.uint8)),
        "id": "tile_checker_classic_45x45",
        "slug": "checker_classic_45x45",
        "uz": "Klassik Shaxmat Kafel (45×45)",
        "ru": "Плитка Классическая Шахматка (45×45)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 195000,
        "thicknessMm": 9,
        "dimensionsLabel": "45×45 sm",
        "wearClass": "PEI 4 · Satin",
        "tileSizeMeters": 1.80,
        "tileHeightMeters": 1.80,
        "roughness": 0.26,
        "metalness": 0.06,
        "bumpScale": 0.008,
    })

    # 10. Antratsit Bazalt Mat (60x60) — Deep slate basalt volcanic stone porcelain
    n10 = fbm_noise(S, 1001, 5)
    if stone_base is not None:
        s_lum = 0.299 * stone_base[:, :, 0] + 0.587 * stone_base[:, :, 1] + 0.114 * stone_base[:, :, 2]
        s_norm = (s_lum - s_lum.min()) / max(1.0, s_lum.max() - s_lum.min())
        val10 = 54.0 + s_norm * 32.0 + (n10 - 0.5) * 16.0
    else:
        val10 = 64.0 + (n10 - 0.5) * 28.0
    t10 = np.stack([val10 * 0.96, val10 * 0.99, val10 * 1.05], axis=-1)
    t10 = draw_grout_grid(np.clip(t10, 0, 255), rows=2, cols=2, grout_px=5, grout_rgb=(44, 47, 52), stagger=False)
    kafel_defs.append({
        "img": Image.fromarray(t10.astype(np.uint8)),
        "id": "tile_anthracite_basalt_60x60",
        "slug": "anthracite_basalt_60x60",
        "uz": "Antratsit Bazalt Mat (60×60)",
        "ru": "Керамогранит Антрацит Базальт (60×60)",
        "brand": "Kerama Studio",
        "priceUzsPerSqm": 190000,
        "thicknessMm": 10,
        "dimensionsLabel": "60×60 sm",
        "wearClass": "PEI 5 · Mat",
        "tileSizeMeters": 1.20,
        "tileHeightMeters": 1.20,
        "roughness": 0.66,
        "metalness": 0.05,
        "bumpScale": 0.016,
    })

    results: List[Dict] = []
    for k in kafel_defs:
        im = k.pop("img")
        diff_url, thumb_url = save_tile_and_thumb(im, "kafel", k["slug"], quality=90)
        k["diffuseUrl"] = diff_url
        k["previewUrl"] = thumb_url
        k["color"] = dominant_hex(im)
        k["flooringCategory"] = "kafel"
        k["waterproof"] = True
        k["layoutPattern"] = "tile"
        k["seamlessWrap"] = "repeat"
        results.append(k)

    return results


# ---------------------------------------------------------------------------
# Main Pipeline
# ---------------------------------------------------------------------------
def main() -> None:
    print("Stage 17: Extracting real Tashkent flooring catalogs & generating 10 Kafel variants...")
    page_cache: Dict[Tuple[str, int], Image.Image] = {}
    box_cache: Dict[Tuple[str, int], List[Tuple[int, int, int, int]]] = {}

    def get_page(source: str, page: int) -> Image.Image:
        key = (source, page)
        if key not in page_cache:
            p = RENDERED_DIR / source / f"page_{page}.png"
            if not p.exists():
                raise FileNotFoundError(f"Missing rendered page: {p}")
            page_cache[key] = Image.open(p).convert("RGB")
        return page_cache[key]

    def get_boxes(source: str, page: int) -> List[Tuple[int, int, int, int]]:
        key = (source, page)
        if key not in box_cache:
            img = get_page(source, page)
            if source in ("poll2", "poll3", "poll4", "poll5"):
                box_cache[key] = detect_europol_boxes(img)
            elif source in ("poll6", "poll7"):
                box_cache[key] = detect_corona_boxes(img)
            else:
                box_cache[key] = []
            print(f"  Detected {len(box_cache[key]):2d} card boxes on {source}/page_{page}.png")
        return box_cache[key]

    # 1. Generate the 10 architectural Kafel/Keramogranit tiles first (featured at top!)
    catalog_entries: List[Dict] = []
    kafel_entries = generate_kafel_catalog()
    catalog_entries.extend(kafel_entries)
    print(f"  Generated {len(kafel_entries)} high-res 1024x1024 architectural Kafel/Keramogranit tiles.")

    # 2. Extract all verified real PDF flooring products with perceptual dedup
    specs = build_extraction_specs()
    seen_hashes: List[Tuple[int, str, str]] = []
    skipped_dups = 0
    missing_boxes = 0

    for spec in specs:
        src = spec["source"]
        pg = spec["page"]
        page_img = get_page(src, pg)

        if "fixed_box" in spec:
            box = spec["fixed_box"]
        else:
            boxes = get_boxes(src, pg)
            idx = spec["box_idx"]
            if idx >= len(boxes):
                print(f"  [WARN] Missing box idx {idx} on {src}/page_{pg} for {spec['id']} (only {len(boxes)} boxes)")
                missing_boxes += 1
                continue
            box = boxes[idx]

        top_p, bot_p, left_p, right_p = spec["crop"]
        cropped = crop_clean(page_img, box, top_p, bot_p, left_p, right_p)
        eq_strength = 0.55 if spec["flooringCategory"] in ("linoleum", "kovrolin") else 0.70
        tile_img = standardize_tile(cropped, target_size=TILE_SIZE, eq_strength=eq_strength)

        # Cross-PDF perceptual deduplication within same category
        h_val = dhash(tile_img)
        cat = spec["flooringCategory"]
        is_dup = False
        for prev_h, prev_cat, prev_id in seen_hashes:
            if prev_cat == cat and hamming(h_val, prev_h) <= 3:
                print(f"  [DEDUP] Skipping {spec['id']} (near-duplicate of {prev_id}, dist={hamming(h_val, prev_h)})")
                skipped_dups += 1
                is_dup = True
                break
        if is_dup:
            continue

        seen_hashes.append((h_val, cat, spec["id"]))
        diff_url, thumb_url = save_tile_and_thumb(tile_img, cat, spec["slug"], quality=88)

        entry = {
            "id": spec["id"],
            "uz": spec["uz"],
            "ru": spec["ru"],
            "brand": spec["brand"],
            "flooringCategory": cat,
            "priceUzsPerSqm": spec["priceUzsPerSqm"],
            "thicknessMm": spec["thicknessMm"],
            "dimensionsLabel": spec["dimensionsLabel"],
            "wearClass": spec["wearClass"],
            "waterproof": spec["waterproof"],
            "layoutPattern": spec["layoutPattern"],
            "tileSizeMeters": spec["tileSizeMeters"],
            "tileHeightMeters": spec["tileHeightMeters"],
            "roughness": spec["roughness"],
            "metalness": spec["metalness"],
            "bumpScale": spec["bumpScale"],
            "seamlessWrap": "mirrored",
            "color": dominant_hex(tile_img),
            "diffuseUrl": diff_url,
            "previewUrl": thumb_url,
        }
        catalog_entries.append(entry)

    # Category summary
    counts: Dict[str, int] = {}
    for e in catalog_entries:
        counts[e["flooringCategory"]] = counts.get(e["flooringCategory"], 0) + 1
    print(f"\nExtracted & generated {len(catalog_entries)} total unique flooring materials (dups skipped={skipped_dups}, missing={missing_boxes}):")
    for k, v in sorted(counts.items()):
        print(f"  - {k:10s}: {v}")

    # 3. Emit src/data/flooringCatalog.ts
    write_ts_catalog(catalog_entries)
    print(f"Wrote TypeScript catalog: {TS_OUT}")

    # 4. Build QA Contact Sheet so we can visually verify zero badges/watermarks/ribbons
    build_contact_sheet(catalog_entries)
    print(f"Wrote QA contact sheet: {CONTACT_SHEET}")


def write_ts_catalog(entries: List[Dict]) -> None:
    lines: List[str] = [
        "// Auto-generated by scripts/extract-flooring-catalogs.py (Stage 17)",
        "// Real Tashkent Flooring Catalog (MAFF SPC, Europol, Corona Flooring) + 10 Architectural Kafel Variants",
        "",
        "import type { MaterialItem } from './materials';",
        "",
        "export const FLOORING_CATALOG: MaterialItem[] = [",
    ]

    for e in entries:
        price_usd = round(e["priceUzsPerSqm"] / USD_TO_UZS, 2)
        desc_parts = [e["brand"], e["dimensionsLabel"], f"{e['thicknessMm']}mm"]
        if e.get("wearClass"):
            desc_parts.append(e["wearClass"])
        desc = " · ".join(desc_parts)

        lines.append("  {")
        lines.append(f"    id: {json.dumps(e['id'])},")
        lines.append(f"    name: {json.dumps(e['uz'], ensure_ascii=False)},")
        lines.append("    category: 'flooring',")
        lines.append(f"    flooringCategory: {json.dumps(e['flooringCategory'])},")
        lines.append("    type: 'pbr',")
        lines.append(f"    color: {json.dumps(e['color'])},")
        lines.append(f"    roughness: {e['roughness']},")
        lines.append(f"    metalness: {e['metalness']},")
        lines.append(f"    tileSizeMeters: {e['tileSizeMeters']},")
        lines.append(f"    tileHeightMeters: {e['tileHeightMeters']},")
        lines.append(f"    seamlessWrap: {json.dumps(e['seamlessWrap'])},")
        lines.append(f"    bumpScale: {e['bumpScale']},")
        lines.append(f"    pricePerUnit: {price_usd},")
        lines.append(f"    priceUzsPerSqm: {int(e['priceUzsPerSqm'])},")
        lines.append("    unit: 'sqm',")
        lines.append(f"    thicknessMm: {e['thicknessMm']},")
        lines.append(f"    dimensionsLabel: {json.dumps(e['dimensionsLabel'], ensure_ascii=False)},")
        lines.append(f"    wearClass: {json.dumps(e['wearClass'], ensure_ascii=False)},")
        lines.append(f"    waterproof: {'true' if e['waterproof'] else 'false'},")
        lines.append(f"    layoutPattern: {json.dumps(e['layoutPattern'])},")
        lines.append(f"    brand: {json.dumps(e['brand'], ensure_ascii=False)},")
        lines.append(f"    diffuseUrl: {json.dumps(e['diffuseUrl'])},")
        lines.append(f"    previewUrl: {json.dumps(e['previewUrl'])},")
        lines.append("    source: 'builtin',")
        lines.append(f"    description: {json.dumps(desc, ensure_ascii=False)},")
        lines.append("  },")

    lines.append("];")
    lines.append("")
    lines.append("export const FLOORING_CATALOG_NAMES: Record<string, { uz: string; ru: string }> = {")
    for e in entries:
        lines.append(
            f"  {json.dumps(e['id'])}: {{ uz: {json.dumps(e['uz'], ensure_ascii=False)}, ru: {json.dumps(e['ru'], ensure_ascii=False)} }},"
        )
    lines.append("};")
    lines.append("")

    TS_OUT.write_text("\n".join(lines), encoding="utf-8")


def build_contact_sheet(entries: List[Dict]) -> None:
    cols = 10
    cell = 150
    label_h = 24
    rows = math.ceil(len(entries) / cols)
    sheet = Image.new("RGB", (cols * cell, rows * (cell + label_h)), (24, 27, 34))
    draw = ImageDraw.Draw(sheet)

    for i, e in enumerate(entries):
        r = i // cols
        c = i % cols
        x = c * cell
        y = r * (cell + label_h)
        thumb_path = ROOT / "public" / e["previewUrl"].lstrip("/")
        if thumb_path.exists():
            im = Image.open(thumb_path).convert("RGB").resize((cell - 8, cell - 8), Image.Resampling.LANCZOS)
            sheet.paste(im, (x + 4, y + 4))
        lbl = f"{e['flooringCategory'][:3]}:{e['id'].split('_', 1)[-1][:16]}"
        draw.text((x + 6, y + cell), lbl, fill=(220, 226, 236))

    sheet.save(CONTACT_SHEET, "JPEG", quality=86)


if __name__ == "__main__":
    main()
