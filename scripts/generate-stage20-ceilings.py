#!/usr/bin/env python3
"""
Stage 20: Clean Watermark-Free Overhead Ceiling Texture & 36-Model Showroom Thumbnail Generator.
Generates:
  - public/assets/ceilings/textures/*.jpg  (9 crisp 1024x1024 flat overhead textures for 3D ceilings)
  - public/assets/ceilings/thumbs/*.jpg    (36 crisp 280x200 showroom preview cards for DesignSidebar)
  - <scratch>/stage20_ceilings_sheet.jpg   (QA contact sheet for visual verification)
"""

import math
from pathlib import Path
from typing import Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path("/Users/abrorbeksattarov/uy-3d-dizayn")
BRAIN = Path(
    "/Users/abrorbeksattarov/.gemini/antigravity/brain/96f2a3b8-4721-4da7-b51e-9908e6a0821b"
)
SCRATCH = BRAIN / "scratch"
TEX_DIR = ROOT / "public" / "assets" / "ceilings" / "textures"
THUMB_DIR = ROOT / "public" / "assets" / "ceilings" / "thumbs"


def _radial_grad(size: int, c_inner: Tuple[int, int, int], c_outer: Tuple[int, int, int]) -> np.ndarray:
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    cx = cy = size / 2.0
    r = np.sqrt(((x - cx) / (size * 0.65)) ** 2 + ((y - cy) / (size * 0.65)) ** 2)
    r = np.clip(r, 0.0, 1.0)[:, :, None]
    ci = np.array(c_inner, dtype=np.float32)
    co = np.array(c_outer, dtype=np.float32)
    return np.clip(ci * (1.0 - r) + co * r, 0, 255).astype(np.uint8)


def _draw_glow_rect(draw: ImageDraw.ImageDraw, box, glow_col, core_col, width=4):
    x0, y0, x1, y1 = box
    for w, alpha in [(width + 8, 55), (width + 4, 120), (width, 255)]:
        col = core_col if w == width else glow_col
        draw.rectangle([x0, y0, x1, y1], outline=(*col, alpha) if len(col) == 3 else col, width=w)


# ===========================================================================
# 1. GENERATE 9 HIGH-RES 1024x1024 WATERMARK-FREE OVERHEAD CEILING TEXTURES
# ===========================================================================
def generate_overhead_textures() -> None:
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    S = 1024

    # 1. Starry Galaxy (Yulduzli Osmon & Galaktika)
    rng = np.random.default_rng(2026)
    base = _radial_grad(S, (18, 28, 68), (5, 8, 22)).astype(np.float32)
    # Soft diagonal Milky Way nebula clouds
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    band = np.exp(-((yy - (0.85 - 0.7 * xx)) ** 2) / 0.045)
    neb1 = np.sin(xx * 9.0 + yy * 7.0) * 0.5 + 0.5
    neb2 = np.cos(xx * 13.0 - yy * 11.0) * 0.5 + 0.5
    base[:, :, 0] += band * (38 * neb1 + 25 * neb2)
    base[:, :, 1] += band * (24 * neb1 + 32 * neb2)
    base[:, :, 2] += band * (78 * neb1 + 55 * neb2)
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), "RGB")
    im = im.filter(ImageFilter.GaussianBlur(radius=6))
    draw = ImageDraw.Draw(im)
    # Twinkling fiber-optic stars
    for _ in range(950):
        sx, sy = int(rng.integers(12, S - 12)), int(rng.integers(12, S - 12))
        rad = float(rng.choice([1, 1, 1, 2, 2, 3]))
        col = rng.choice([(255, 255, 255), (210, 235, 255), (255, 238, 195), (180, 215, 255)])
        col_t = (int(col[0]), int(col[1]), int(col[2]))
        draw.ellipse([sx - rad, sy - rad, sx + rad, sy + rad], fill=col_t)
        if rad >= 3:
            draw.line([sx - 8, sy, sx + 8, sy], fill=col_t, width=1)
            draw.line([sx, sy - 8, sx, sy + 8], fill=col_t, width=1)
    im.save(TEX_DIR / "starry_galaxy.jpg", "JPEG", quality=92, optimize=True)

    # 2. Oriental Starry Dome & Golden Lattice (Sharqona Tungi Gumbaz & Oltin Panjara)
    dom = im.copy()
    dd = ImageDraw.Draw(dom)
    cx = cy = S // 2
    # Warm golden backlit outer border frame + scalloped octagonal lattice
    dd.rectangle([0, 0, S - 1, S - 1], outline=(218, 178, 92), width=36)
    dd.rectangle([42, 42, S - 43, S - 43], outline=(245, 214, 130), width=6)
    # Golden oriental lattice corners & 8-pointed star geometry
    for ang_deg in range(0, 360, 15):
        a = math.radians(ang_deg)
        x1 = cx + math.cos(a) * 370
        y1 = cy + math.sin(a) * 370
        x2 = cx + math.cos(a) * 465
        y2 = cy + math.sin(a) * 465
        dd.line([x1, y1, x2, y2], fill=(224, 184, 96), width=4)
    for r_ring, w_ring, col in [(465, 16, (212, 168, 78)), (372, 14, (242, 206, 118)), (348, 5, (186, 142, 58))]:
        dd.ellipse([cx - r_ring, cy - r_ring, cx + r_ring, cy + r_ring], outline=col, width=w_ring)
    # 16 scalloped petal arcs around dome ring
    for k in range(16):
        a = math.radians(k * 22.5)
        px = cx + math.cos(a) * 418
        py = cy + math.sin(a) * 418
        dd.ellipse([px - 24, py - 24, px + 24, py + 24], outline=(250, 224, 148), width=4)
    # Center chandelier gold rosette
    dd.ellipse([cx - 56, cy - 56, cx + 56, cy + 56], fill=(214, 174, 86), outline=(255, 232, 168), width=5)
    dd.ellipse([cx - 28, cy - 28, cx + 28, cy + 28], fill=(252, 238, 192))
    dom.save(TEX_DIR / "oriental_star_dome.jpg", "JPEG", quality=92, optimize=True)

    # 3. Blue Sky & Palm Fronds (Moviy Osmon & Palma Barglari)
    sky = _radial_grad(S, (195, 234, 255), (78, 164, 232)).astype(np.float32)
    # Soft sunlit white clouds
    for _ in range(32):
        cx_c = rng.uniform(0.15, 0.85) * S
        cy_c = rng.uniform(0.15, 0.85) * S
        rx = rng.uniform(80, 210)
        ry = rng.uniform(55, 140)
        cloud = np.exp(-(((xx * S - cx_c) / rx) ** 2 + ((yy * S - cy_c) / ry) ** 2))
        sky = sky * (1.0 - cloud[:, :, None] * 0.42) + 255.0 * (cloud[:, :, None] * 0.42)
    sky_im = Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8), "RGB")
    sd = ImageDraw.Draw(sky_im)
    # Sunlit green palm fronds curving inward from all 4 corners
    corners = [(0, 0, 0.78), (S, 0, 2.35), (0, S, -0.78), (S, S, -2.35)]
    for (ox, oy, base_ang) in corners:
        for f_off in (-0.32, 0.0, 0.32):
            ang = base_ang + f_off
            stem_len = 340
            pts = []
            for t in np.linspace(0, 1, 22):
                px = ox + math.cos(ang) * stem_len * t
                py = oy + math.sin(ang) * stem_len * t
                pts.append((px, py))
                if t > 0.15:
                    leaf_len = 85 * math.sin(t * math.pi)
                    for side in (-1, 1):
                        la = ang + side * 1.05
                        lx = px + math.cos(la) * leaf_len
                        ly = py + math.sin(la) * leaf_len
                        sd.line([px, py, lx, ly], fill=(54, 138, 62) if side == 1 else (76, 168, 78), width=7)
            sd.line(pts, fill=(44, 114, 48), width=6)
    sky_im = sky_im.filter(ImageFilter.GaussianBlur(radius=0.6))
    sky_im.save(TEX_DIR / "sky_palms.jpg", "JPEG", quality=92, optimize=True)

    # 4. Kids Fairytale Forest & Balloons (Bolalar Ertak O'rmoni)
    kids = _radial_grad(S, (238, 249, 255), (168, 218, 248)).astype(np.float32)
    for _ in range(26):
        cx_c = rng.uniform(0.1, 0.9) * S
        cy_c = rng.uniform(0.1, 0.9) * S
        rx, ry = rng.uniform(70, 180), rng.uniform(55, 130)
        cl = np.exp(-(((xx * S - cx_c) / rx) ** 2 + ((yy * S - cy_c) / ry) ** 2))
        kids = kids * (1.0 - cl[:, :, None] * 0.5) + 255.0 * (cl[:, :, None] * 0.5)
    kids_im = Image.fromarray(np.clip(kids, 0, 255).astype(np.uint8), "RGB")
    kd = ImageDraw.Draw(kids_im)
    # Pastel hot-air balloons & whimsical golden stars
    balloons = [
        (260, 280, 62, (252, 165, 165), (254, 243, 199)),
        (740, 260, 54, (147, 197, 253), (255, 255, 255)),
        (720, 740, 68, (253, 224, 71), (252, 211, 77)),
        (290, 720, 52, (167, 243, 208), (236, 253, 245)),
        (520, 480, 74, (196, 181, 253), (254, 240, 138)),
    ]
    for (bx, by, br, c1, c2) in balloons:
        kd.ellipse([bx - br, by - br, bx + br, by + br], fill=c1, outline=(255, 255, 255), width=4)
        kd.ellipse([bx - br * 0.45, by - br * 0.92, bx + br * 0.45, by + br * 0.92], fill=c2)
        kd.rectangle([bx - 12, by + br + 16, bx + 12, by + br + 32], fill=(180, 132, 84))
        kd.line([bx - 16, by + br - 2, bx - 10, by + br + 16], fill=(140, 108, 76), width=2)
        kd.line([bx + 16, by + br - 2, bx + 10, by + br + 16], fill=(140, 108, 76), width=2)
    for _ in range(45):
        sx, sy = int(rng.integers(60, S - 60)), int(rng.integers(60, S - 60))
        kd.ellipse([sx - 4, sy - 4, sx + 4, sy + 4], fill=(254, 240, 138))
    kids_im.save(TEX_DIR / "kids_fairytale_forest.jpg", "JPEG", quality=92, optimize=True)

    # 5. Blue Floral Ornament (Nafis Moviy Gullar & Naqsh)
    fl = Image.fromarray(_radial_grad(S, (252, 253, 255), (235, 243, 250)), "RGB")
    fd = ImageDraw.Draw(fl)
    fd.rectangle([48, 48, S - 49, S - 49], outline=(147, 197, 253), width=6)
    fd.rectangle([68, 68, S - 69, S - 69], outline=(191, 219, 254), width=3)
    # Corner blue & silver floral rosettes
    for (fx, fy) in [(175, 175), (S - 175, 175), (175, S - 175), (S - 175, S - 175), (cx, cy)]:
        r_pet = 66 if (fx, fy) == (cx, cy) else 48
        for k in range(8):
            a = math.radians(k * 45)
            px, py = fx + math.cos(a) * r_pet * 0.72, fy + math.sin(a) * r_pet * 0.72
            fd.ellipse([px - r_pet * 0.48, py - r_pet * 0.48, px + r_pet * 0.48, py + r_pet * 0.48], fill=(147, 197, 253), outline=(96, 165, 250), width=3)
        fd.ellipse([fx - 20, fy - 20, fx + 20, fy + 20], fill=(254, 243, 199), outline=(217, 175, 86), width=3)
    fl.save(TEX_DIR / "blue_floral_ornament.jpg", "JPEG", quality=92, optimize=True)

    # 6. 3D Pink Lotus (3D Pushti Lotus Gullari)
    lo = Image.fromarray(_radial_grad(S, (255, 246, 249), (244, 224, 232)), "RGB")
    ld = ImageDraw.Draw(lo)
    for ring_r, pet_r, fill_c, out_c, count in [
        (290, 125, (249, 198, 216), (236, 148, 180), 12),
        (195, 95, (252, 218, 230), (244, 168, 196), 10),
        (108, 64, (255, 236, 242), (244, 182, 204), 8),
    ]:
        for k in range(count):
            a = math.radians(k * (360 / count) + ring_r * 0.1)
            px, py = cx + math.cos(a) * ring_r, cy + math.sin(a) * ring_r
            ld.ellipse([px - pet_r, py - pet_r, px + pet_r, py + pet_r], fill=fill_c, outline=out_c, width=4)
    ld.ellipse([cx - 46, cy - 46, cx + 46, cy + 46], fill=(253, 230, 138), outline=(245, 158, 11), width=4)
    lo = lo.filter(ImageFilter.GaussianBlur(radius=0.8))
    lo.save(TEX_DIR / "pink_lotus_3d.jpg", "JPEG", quality=92, optimize=True)

    # 7. 3D Perforated Double Vision (Perforatsiya)
    pf = Image.fromarray(_radial_grad(S, (248, 250, 252), (232, 237, 242)), "RGB")
    pd = ImageDraw.Draw(pf)
    for ring_r, hole_r, count in [(380, 22, 32), (310, 18, 28), (240, 15, 22), (170, 12, 16)]:
        for k in range(count):
            a = math.radians(k * (360 / count))
            px, py = cx + math.cos(a) * ring_r, cy + math.sin(a) * ring_r
            # Backlit golden-warm aperture with subtle drop rim
            pd.ellipse([px - hole_r - 3, py - hole_r - 3, px + hole_r + 3, py + hole_r + 3], fill=(180, 186, 194))
            pd.ellipse([px - hole_r, py - hole_r, px + hole_r, py + hole_r], fill=(255, 238, 192))
    pf.save(TEX_DIR / "perforated_double_vision.jpg", "JPEG", quality=92, optimize=True)

    # 8. Baroque Gold Stucco Relief (Oltin Barokko 3D Lepka)
    bg = Image.fromarray(_radial_grad(S, (252, 249, 242), (238, 232, 218)), "RGB")
    bd = ImageDraw.Draw(bg)
    bd.rectangle([28, 28, S - 29, S - 29], outline=(198, 162, 78), width=18)
    bd.rectangle([62, 62, S - 63, S - 63], outline=(218, 186, 108), width=8)
    bd.rectangle([86, 86, S - 87, S - 87], outline=(182, 148, 68), width=4)
    # Gilded baroque corner medallions & central ornate rosette
    for (bx, by) in [(136, 136), (S - 136, 136), (136, S - 136), (S - 136, S - 136)]:
        bd.ellipse([bx - 48, by - 48, bx + 48, by + 48], fill=(244, 236, 216), outline=(202, 164, 74), width=8)
        bd.ellipse([bx - 24, by - 24, bx + 24, by + 24], fill=(218, 182, 92))
    for r_r, w_r, c_r in [(185, 14, (206, 168, 76)), (148, 8, (232, 200, 118)), (110, 6, (192, 152, 62))]:
        bd.ellipse([cx - r_r, cy - r_r, cx + r_r, cy + r_r], outline=c_r, width=w_r)
    for k in range(16):
        a = math.radians(k * 22.5)
        px, py = cx + math.cos(a) * 145, cy + math.sin(a) * 145
        bd.ellipse([px - 18, py - 18, px + 18, py + 18], fill=(238, 212, 138), outline=(186, 146, 58), width=3)
    bg.save(TEX_DIR / "baroque_gold_relief.jpg", "JPEG", quality=92, optimize=True)

    # 9. Black-Gold Royal Baroque Frame (Qora-Oltin Qirollik Ramka)
    bk = Image.fromarray(_radial_grad(S, (250, 245, 232), (235, 224, 198)), "RGB")
    bkd = ImageDraw.Draw(bk)
    bkd.rectangle([0, 0, S - 1, S - 1], outline=(28, 24, 22), width=110)
    bkd.rectangle([42, 42, S - 43, S - 43], outline=(214, 174, 82), width=12)
    bkd.rectangle([96, 96, S - 97, S - 97], outline=(232, 196, 108), width=8)
    bkd.ellipse([cx - 175, cy - 175, cx + 175, cy + 175], fill=(32, 28, 26), outline=(224, 184, 92), width=14)
    bkd.ellipse([cx - 125, cy - 125, cx + 125, cy + 125], fill=(246, 236, 210), outline=(212, 172, 78), width=8)
    bk.save(TEX_DIR / "black_gold_royal_frame.jpg", "JPEG", quality=92, optimize=True)
    print(f"Generated 9 watermark-free 1024x1024 overhead textures -> {TEX_DIR}")


# ===========================================================================
# 2. GENERATE 36 CRISP 280x200 SHOWROOM PREVIEW THUMBNAILS
# ===========================================================================
def render_ceiling_thumb(cid: str, kind: str) -> Image.Image:
    W, H = 280, 200
    cx, cy = W // 2, H // 2

    # Texture-backed previews pull directly from our clean 1024x1024 overhead graphics!
    tex_map = {
        "ceil_photo_starry_galaxy": "starry_galaxy.jpg",
        "ceil_photo_oriental_dome": "oriental_star_dome.jpg",
        "ceil_photo_sky_palms": "sky_palms.jpg",
        "ceil_photo_kids_forest": "kids_fairytale_forest.jpg",
        "ceil_photo_blue_floral": "blue_floral_ornament.jpg",
        "ceil_photo_pink_lotus": "pink_lotus_3d.jpg",
        "ceil_stretch_perforated": "perforated_double_vision.jpg",
        "ceil_classic_baroque_gold": "baroque_gold_relief.jpg",
        "ceil_classic_black_gold_frame": "black_gold_royal_frame.jpg",
    }
    if cid in tex_map:
        im = Image.open(TEX_DIR / tex_map[cid]).convert("RGB").resize((W, H), Image.Resampling.LANCZOS)
        d = ImageDraw.Draw(im)
        # Subtle recessed architectural ceiling border shadow
        d.rectangle([0, 0, W - 1, H - 1], outline=(55, 62, 74), width=5)
        return im

    # Studio architectural overhead lighting thumbnails for all sculpted 3D models
    bg_dark = kind in ("stretch_anthracite", "magnetic_track_u", "magnetic_track_parallel", "slat_aluminum")
    bg_col = (44, 48, 56) if bg_dark else (238, 240, 244)
    im = Image.new("RGB", (W, H), bg_col)
    d = ImageDraw.Draw(im)

    # Outer wall frame shadow
    d.rectangle([0, 0, W - 1, H - 1], outline=(110, 118, 130) if not bg_dark else (20, 24, 30), width=6)

    warm_glow = (255, 212, 128)
    warm_core = (255, 246, 214)
    cool_glow = (125, 211, 252)
    white_core = (255, 255, 255)

    def spots(pts, col=(255, 244, 212)):
        for (sx, sy) in pts:
            d.ellipse([sx - 5, sy - 5, sx + 5, sy + 5], fill=(180, 185, 195))
            d.ellipse([sx - 3, sy - 3, sx + 3, sy + 3], fill=col)

    if kind == "gyp_cascade_2level":
        d.rectangle([16, 16, W - 16, H - 16], fill=(246, 246, 244), outline=(196, 198, 204), width=3)
        d.rectangle([42, 36, W - 42, H - 36], fill=(226, 228, 232), outline=warm_glow, width=6)
        d.rectangle([46, 40, W - 46, H - 40], fill=(248, 248, 246), outline=warm_core, width=2)
        d.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], outline=(212, 175, 55), width=3)
        spots([(28, 28), (W - 28, 28), (28, H - 28), (W - 28, H - 28), (cx, 26), (cx, H - 26)])
    elif kind == "gyp_geo_4zone":
        d.rectangle([14, 14, W - 14, H - 14], fill=(240, 244, 248), outline=cool_glow, width=5)
        for (x0, y0, x1, y1) in [(26, 24, cx - 10, cy - 10), (cx + 10, 24, W - 26, cy - 10), (26, cy + 10, cx - 10, H - 24), (cx + 10, cy + 10, W - 26, H - 24)]:
            d.rectangle([x0, y0, x1, y1], fill=(214, 226, 238), outline=cool_glow, width=4)
            d.rectangle([x0 + 4, y0 + 4, x1 - 4, y1 - 4], fill=(246, 250, 255))
        d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], fill=(250, 252, 255), outline=(148, 163, 184), width=3)
        spots([(36, 34), (W - 36, 34), (36, H - 34), (W - 36, H - 34)])
    elif kind == "gyp_circle_cascade":
        d.rectangle([16, 16, W - 16, H - 16], fill=(244, 242, 238))
        d.ellipse([cx - 82, cy - 76, cx + 82, cy + 76], fill=(224, 220, 214), outline=warm_glow, width=6)
        d.ellipse([cx - 54, cy - 50, cx + 54, cy + 50], fill=(248, 246, 242), outline=warm_glow, width=5)
        d.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=(255, 244, 208), outline=(212, 175, 55), width=3)
        spots([(34, 34), (W - 34, 34), (34, H - 34), (W - 34, H - 34)])
    elif kind == "gyp_coffered_grid":
        d.rectangle([12, 12, W - 12, H - 12], fill=(232, 228, 222))
        for gx in range(3):
            for gy in range(2):
                x0, y0 = 24 + gx * 80, 26 + gy * 78
                d.rectangle([x0, y0, x0 + 68, y0 + 66], fill=(248, 246, 242), outline=warm_glow, width=4)
                d.rectangle([x0 + 4, y0 + 4, x0 + 64, y0 + 62], outline=(196, 190, 182), width=2)
    elif kind == "gyp_wave_curve":
        d.rectangle([14, 14, W - 14, H - 14], fill=(244, 242, 238))
        d.pieslice([-60, -40, 210, 220], -20, 110, fill=(224, 220, 212), outline=warm_glow, width=5)
        d.pieslice([80, -20, 340, 240], 150, 290, fill=(234, 230, 222), outline=warm_glow, width=5)
        spots([(44, 44), (90, 86), (190, 115), (235, 155)])
    elif kind == "gyp_floating_perimeter":
        d.rectangle([12, 12, W - 12, H - 12], fill=(248, 248, 246), outline=warm_glow, width=8)
        d.rectangle([18, 18, W - 18, H - 18], fill=(248, 248, 246), outline=warm_core, width=3)
        spots([(62, 54), (W - 62, 54), (62, H - 54), (W - 62, H - 54), (cx, cy)])
    elif kind == "gyp_spiral_3d":
        d.rectangle([14, 14, W - 14, H - 14], fill=(242, 240, 236))
        for r, start_a in [(76, 0), (54, 120), (34, 240)]:
            d.arc([cx - r, cy - r, cx + r, cy + r], start_a, start_a + 275, fill=warm_glow, width=7)
            d.arc([cx - r + 4, cy - r + 4, cx + r - 4, cy + r - 4], start_a, start_a + 275, fill=warm_core, width=2)
    elif kind == "gyp_labyrinth_rhombus":
        d.rectangle([14, 14, W - 14, H - 14], fill=(242, 240, 238))
        for s in (78, 52, 28):
            pts = [(cx, cy - s), (cx + s * 1.25, cy), (cx, cy + s), (cx - s * 1.25, cy)]
            d.polygon(pts, fill=(236 + (78 - s) // 5, 234 + (78 - s) // 5, 230 + (78 - s) // 5), outline=warm_glow)
            d.line(pts + [pts[0]], fill=warm_glow, width=4)
    elif kind == "fig_3d_square":
        d.rectangle([14, 14, W - 14, H - 14], fill=(244, 242, 238))
        for pad in (32, 56, 78):
            d.rectangle([pad, pad * 0.72, W - pad, H - pad * 0.72], outline=warm_glow, width=5)
            d.rectangle([pad + 4, pad * 0.72 + 4, W - pad - 4, H - pad * 0.72 - 4], outline=warm_core, width=2)
    elif kind == "fig_3d_flower":
        d.rectangle([14, 14, W - 14, H - 14], fill=(244, 241, 236))
        for k in range(6):
            a = math.radians(k * 60)
            px, py = cx + math.cos(a) * 42, cy + math.sin(a) * 34
            d.ellipse([px - 36, py - 30, px + 36, py + 30], fill=(234, 230, 224), outline=warm_glow, width=4)
        d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], fill=(252, 244, 220), outline=warm_glow, width=4)
    elif kind == "fig_3d_star":
        d.rectangle([14, 14, W - 14, H - 14], fill=(244, 241, 236))
        pts = []
        for k in range(10):
            a = math.radians(k * 36 - 90)
            rr = 74 if k % 2 == 0 else 32
            pts.append((cx + math.cos(a) * rr * 1.12, cy + math.sin(a) * rr))
        d.polygon(pts, fill=(224, 220, 214), outline=warm_glow)
        d.line(pts + [pts[0]], fill=warm_glow, width=6)
        d.line(pts + [pts[0]], fill=warm_core, width=2)
    elif kind == "fig_3d_dome":
        d.rectangle([14, 14, W - 14, H - 14], fill=(244, 242, 238))
        for r, c in [(78, (218, 214, 208)), (62, (230, 226, 220)), (44, (242, 238, 232)), (26, (254, 248, 232))]:
            d.ellipse([cx - r * 1.1, cy - r, cx + r * 1.1, cy + r], fill=c, outline=warm_glow, width=3)
    elif kind == "classic_neoclassic_baget":
        d.rectangle([12, 12, W - 12, H - 12], fill=(250, 248, 244), outline=(198, 192, 182), width=10)
        d.rectangle([38, 32, W - 38, H - 32], outline=(208, 200, 186), width=4)
        d.ellipse([cx - 32, cy - 32, cx + 32, cy + 32], fill=(242, 238, 228), outline=(196, 182, 152), width=5)
        d.ellipse([cx - 12, cy - 12, cx + 12, cy + 12], fill=(214, 180, 96))
    elif kind == "eurokraab_shadow":
        d.rectangle([10, 10, W - 10, H - 10], fill=(250, 250, 250), outline=(22, 25, 30), width=8)
        spots([(66, 56), (W - 66, 56), (66, H - 56), (W - 66, H - 56)])
    elif kind == "magnetic_track_u":
        d.rectangle([12, 12, W - 12, H - 12], fill=(244, 245, 248), outline=(30, 34, 42), width=5)
        # Matte-black U-shape track rail + cylindrical spotlights
        d.line([(46, 36), (46, H - 36), (W - 46, H - 36), (W - 46, 36)], fill=(18, 20, 24), width=10)
        for (tx, ty) in [(46, 68), (46, 132), (105, H - 36), (175, H - 36), (W - 46, 68), (W - 46, 132)]:
            d.ellipse([tx - 6, ty - 6, tx + 6, ty + 6], fill=(32, 36, 44), outline=warm_glow, width=2)
    elif kind == "magnetic_track_parallel":
        d.rectangle([12, 12, W - 12, H - 12], fill=(244, 245, 248), outline=(30, 34, 42), width=5)
        d.line([(36, 62), (W - 36, 62)], fill=(18, 20, 24), width=10)
        d.line([(36, H - 62), (W - 36, H - 62)], fill=(18, 20, 24), width=10)
        for ty in (62, H - 62):
            for tx in (76, 140, 204):
                d.rectangle([tx - 14, ty - 4, tx + 14, ty + 4], fill=warm_core)
    elif kind == "linear_intersect":
        d.rectangle([12, 12, W - 12, H - 12], fill=(238, 240, 244), outline=(32, 36, 44), width=5)
        d.line([(26, 42), (W - 26, H - 48)], fill=warm_glow, width=10)
        d.line([(26, 42), (W - 26, H - 48)], fill=white_core, width=4)
        d.line([(55, H - 24), (W - 55, 24)], fill=warm_glow, width=10)
        d.line([(55, H - 24), (W - 55, 24)], fill=white_core, width=4)
    elif kind == "linear_double_square":
        d.rectangle([12, 12, W - 12, H - 12], fill=(240, 241, 244), outline=(32, 36, 44), width=5)
        d.rectangle([42, 32, 185, 138], outline=warm_glow, width=8)
        d.rectangle([42, 32, 185, 138], outline=white_core, width=3)
        d.rectangle([110, 74, 238, 168], outline=warm_glow, width=8)
        d.rectangle([110, 74, 238, 168], outline=white_core, width=3)
    elif kind == "linear_nested_frames":
        d.rectangle([12, 12, W - 12, H - 12], fill=(240, 241, 244), outline=(32, 36, 44), width=5)
        d.rectangle([34, 28, W - 34, H - 28], outline=warm_glow, width=8)
        d.rectangle([34, 28, W - 34, H - 28], outline=white_core, width=3)
        d.rectangle([76, 56, W - 76, H - 56], outline=warm_glow, width=7)
        d.rectangle([76, 56, W - 76, H - 56], outline=white_core, width=3)
    elif kind == "translucent_glow":
        arr = _radial_grad(200, (255, 253, 245), (234, 240, 248))
        im = Image.fromarray(arr, "RGB").resize((W, H), Image.Resampling.LANCZOS)
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, W - 1, H - 1], outline=(28, 32, 40), width=12)
        return im
    elif kind == "stretch_matte_white":
        d.rectangle([10, 10, W - 10, H - 10], fill=(250, 250, 249), outline=(210, 214, 220), width=6)
        spots([(cx, cy)], col=(255, 244, 210))
    elif kind == "stretch_satin_cream":
        d.rectangle([10, 10, W - 10, H - 10], fill=(249, 243, 230), outline=(216, 206, 188), width=6)
        spots([(72, 62), (W - 72, 62), (72, H - 62), (W - 72, H - 62)])
    elif kind == "stretch_gloss_white":
        arr = _radial_grad(200, (255, 255, 255), (222, 232, 244))
        im = Image.fromarray(arr, "RGB").resize((W, H), Image.Resampling.LANCZOS)
        d = ImageDraw.Draw(im)
        d.polygon([(35, 16), (110, 16), (55, H - 16), (16, H - 16)], fill=(255, 255, 255))
        d.rectangle([0, 0, W - 1, H - 1], outline=(160, 172, 188), width=6)
        return im
    elif kind == "stretch_anthracite":
        d.rectangle([10, 10, W - 10, H - 10], fill=(38, 42, 50), outline=(18, 20, 24), width=8)
        spots([(66, 56), (W - 66, 56), (66, H - 56), (W - 66, H - 56), (cx, cy)], col=warm_glow)
    elif kind == "slat_wood_led":
        d.rectangle([8, 8, W - 8, H - 8], fill=(28, 28, 32))
        for x in range(16, W - 16, 18):
            d.rectangle([x, 12, x + 11, H - 12], fill=(168, 122, 76), outline=(124, 86, 48), width=1)
        for lx in (84, 192):
            d.rectangle([lx, 14, lx + 5, H - 14], fill=warm_core)
    elif kind == "wet_gklv_spots":
        d.rectangle([10, 10, W - 10, H - 10], fill=(242, 248, 246), outline=(148, 192, 178), width=6)
        spots([(64, 52), (cx, 52), (W - 64, 52), (64, H - 52), (cx, H - 52), (W - 64, H - 52)], col=(224, 246, 255))
    elif kind == "slat_aluminum":
        d.rectangle([8, 8, W - 8, H - 8], fill=(26, 30, 36))
        for x in range(16, W - 16, 22):
            d.line([(x, 10), (x, H - 10)], fill=(120, 130, 144), width=4)
        for y in range(16, H - 16, 22):
            d.line([(10, y), (W - 10, y)], fill=(120, 130, 144), width=4)
        spots([(76, 62), (W - 76, 62), (76, H - 62), (W - 76, H - 62)], col=white_core)

    return im


MODELS_36 = [
    # 1. 3D Gipsokarton (8)
    ("ceil_gyp_cascade_2level", "gyp_cascade_2level"),
    ("ceil_gyp_geo_4zone", "gyp_geo_4zone"),
    ("ceil_gyp_circle_cascade", "gyp_circle_cascade"),
    ("ceil_gyp_coffered_grid", "gyp_coffered_grid"),
    ("ceil_gyp_wave_curve", "gyp_wave_curve"),
    ("ceil_gyp_floating_perimeter", "gyp_floating_perimeter"),
    ("ceil_gyp_spiral_3d", "gyp_spiral_3d"),
    ("ceil_gyp_labyrinth_rhombus", "gyp_labyrinth_rhombus"),
    # 2. 3D Figura & Klassika (7)
    ("ceil_classic_baroque_gold", "classic_baroque_gold"),
    ("ceil_classic_black_gold_frame", "classic_black_gold_frame"),
    ("ceil_fig_3d_square", "fig_3d_square"),
    ("ceil_fig_3d_flower", "fig_3d_flower"),
    ("ceil_fig_3d_star", "fig_3d_star"),
    ("ceil_fig_3d_dome", "fig_3d_dome"),
    ("ceil_classic_neoclassic_baget", "classic_neoclassic_baget"),
    # 3. Trek & LED Chiziq (7)
    ("ceil_modern_eurokraab_shadow", "eurokraab_shadow"),
    ("ceil_modern_magnetic_track_u", "magnetic_track_u"),
    ("ceil_modern_magnetic_track_parallel", "magnetic_track_parallel"),
    ("ceil_modern_linear_intersect", "linear_intersect"),
    ("ceil_modern_double_square_led", "linear_double_square"),
    ("ceil_modern_nested_frames_led", "linear_nested_frames"),
    ("ceil_modern_translucent_glow", "translucent_glow"),
    # 4. Natyajnoy Potolok (5)
    ("ceil_stretch_matte_white", "stretch_matte_white"),
    ("ceil_stretch_satin_cream", "stretch_satin_cream"),
    ("ceil_stretch_gloss_white", "stretch_gloss_white"),
    ("ceil_stretch_anthracite", "stretch_anthracite"),
    ("ceil_stretch_perforated", "stretch_perforated"),
    # 5. Foto-Pechat & Osmon (6)
    ("ceil_photo_starry_galaxy", "photo_starry_galaxy"),
    ("ceil_photo_oriental_dome", "photo_oriental_dome"),
    ("ceil_photo_sky_palms", "photo_sky_palms"),
    ("ceil_photo_kids_forest", "photo_kids_forest"),
    ("ceil_photo_blue_floral", "photo_blue_floral"),
    ("ceil_photo_pink_lotus", "photo_pink_lotus"),
    # 6. Reyka & Hammom (3)
    ("ceil_slat_wood_led", "slat_wood_led"),
    ("ceil_wet_gklv_spots", "wet_gklv_spots"),
    ("ceil_slat_aluminum", "slat_aluminum"),
]


def generate_thumbnails() -> None:
    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    items = []
    for cid, kind in MODELS_36:
        im = render_ceiling_thumb(cid, kind)
        im.save(THUMB_DIR / f"{cid}.jpg", "JPEG", quality=88, optimize=True)
        items.append((cid.replace("ceil_", "")[:22], im))

    cols = 6
    rows = math.ceil(len(items) / cols)
    sheet = Image.new("RGB", (cols * 200, rows * 165), (242, 245, 249))
    draw = ImageDraw.Draw(sheet)
    for idx, (lbl, tim) in enumerate(items):
        r, c = divmod(idx, cols)
        sheet.paste(tim.resize((188, 134), Image.Resampling.LANCZOS), (c * 200 + 6, r * 165 + 4))
        draw.text((c * 200 + 6, r * 165 + 144), f"{idx+1}. {lbl}", fill=(30, 41, 59))
    sheet.save(SCRATCH / "stage20_ceilings_sheet.jpg", "JPEG", quality=86)
    print(f"Generated {len(items)} showroom thumbnails -> {THUMB_DIR}")


if __name__ == "__main__":
    generate_overhead_textures()
    generate_thumbnails()
