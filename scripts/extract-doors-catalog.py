#!/usr/bin/env python3
"""
Stage 18: Automated 3-PDF MAFF Real Door Catalog Extractor (72 Doors)
+ 4 Built-in Architectural Exterior Armored Entrance Doors Generator.

Sources (uploaded PDFs in conversation .user_uploaded/):
  - door1.pdf (MAFF Page 1/3 — 24 doors)
  - door2.pdf (MAFF Page 2/3 — 24 doors)
  - door3.pdf (MAFF Page 3/3 — 24 doors)

Outputs:
  - public/assets/doors/leaves/<id>.jpg   (512x1024 clean door-leaf texture for 3D pivoting leaf)
  - public/assets/doors/thumbs/<id>.jpg   (220x340 clean framed card thumbnail for DesignSidebar)
  - src/data/doorsCatalog.ts              (typed TS catalog + helper lookups)
  - <scratch>/doors_contact_sheet.jpg     (QA visual contact sheet of all extracted doors)
"""

import json
import math
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path("/Users/abrorbeksattarov/uy-3d-dizayn")
BRAIN = Path(
    "/Users/abrorbeksattarov/.gemini/antigravity/brain/96f2a3b8-4721-4da7-b51e-9908e6a0821b"
)
UPLOADED = BRAIN / ".user_uploaded"
SCRATCH = BRAIN / "scratch"
RENDER_DIR = SCRATCH / "doors_rendered_hi"
LEAVES_DIR = ROOT / "public" / "assets" / "doors" / "leaves"
THUMBS_DIR = ROOT / "public" / "assets" / "doors" / "thumbs"
TS_OUT = ROOT / "src" / "data" / "doorsCatalog.ts"
CONTACT_SHEET = SCRATCH / "doors_contact_sheet.jpg"

PDF_MAP = {
    "door1": UPLOADED / "media_1797074521008_5e00f015.pdf",
    "door2": UPLOADED / "media_1797074520778_83550913.pdf",
    "door3": UPLOADED / "media_1797074520890_6a0eff8b.pdf",
}

BASE_SCALE = 3.0
HI_SCALE = 5.0
S_RATIO = HI_SCALE / BASE_SCALE

# Base coordinates at 3.0x (1836 x 2376) measured directly from MAFF PDF pages
COL_X_3X = [(583, 919), (942, 1277), (1300, 1636)]
ROW_Y_3X: Dict[Tuple[str, int], List[Tuple[int, int]]] = {
    ("door1", 1): [(715, 984), (1285, 1554), (1854, 2123)],
    ("door1", 2): [(195, 464), (766, 1034), (1361, 1630), (1932, 2201)],
    ("door1", 3): [(272, 541)],
    ("door2", 1): [(715, 984), (1285, 1554), (1854, 2123)],
    ("door2", 2): [(169, 438), (742, 1011), (1337, 1606), (1910, 2179)],
    ("door2", 3): [(251, 520)],
    ("door3", 1): [(715, 984), (1287, 1556), (1883, 2152)],
    ("door3", 2): [(224, 493), (820, 1089), (1416, 1685), (2013, 2282)],
    ("door3", 3): [(354, 623)],
}


# ---------------------------------------------------------------------------
# Complete Verified Metadata for all 72 MAFF Doors (door1, door2, door3)
# Fields: (pdf, page, rowIdx, colIdx, id, name, brand, country, priceUzs,
#          widthMm, heightMm, thicknessMm, doorType, colorFamily, casingMode,
#          isArched, glassLayout)
# casingMode: 'standard' | 'ornate' | 'none' | 'room_photo'
# glassLayout: None | 'upper_grid' | 'full_vertical' | 'diamond_upper' | 'narrow_upper' | 'full_clear' | 'partition_grid'
# ---------------------------------------------------------------------------
MAFF_DOORS = [
    # ===================== DOOR 1 (MAFF Page 1/3 — 24 doors) =====================
    # Page 1 Row 0
    ("door1", 1, 0, 0, "door_volkhovets_neo_2121", "Volkhovets Neo 2121", "Volkhovets", "Russia", 6619841, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door1", 1, 0, 1, "door_volkhovets_toscana_6305", "Volkhovets Toscana Plano 6305", "Volkhovets", "Russia", 31346784, 800, 2000, 40, "solid", "white", "standard", False, None),
    ("door1", 1, 0, 2, "door_volkhovets_charm_6711", "Volkhovets Charm 6711", "Volkhovets", "Russia", 20118361, 800, 2000, 40, "solid", "cream", "standard", False, None),
    # Page 1 Row 1
    ("door1", 1, 1, 0, "door_volkhovets_paris_8112", "Volkhovets Paris 8112", "Volkhovets", "Russia", 15784521, 800, 2000, 40, "glazed", "white", "standard", False, "upper_grid"),
    ("door1", 1, 1, 1, "door_volkhovets_rocca_8301", "Volkhovets Rocca 8301", "Volkhovets", "Russia", 14611601, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door1", 1, 1, 2, "door_volkhovets_paris_8102", "Volkhovets Paris 8102 Matte Pearl Glass", "Volkhovets", "Russia", 13763374, 800, 2000, 40, "glazed", "cream", "standard", False, "full_vertical"),
    # Page 1 Row 2
    ("door1", 1, 2, 0, "door_zadoor_neapol_pg_v3", "Classic Baguette Неаполь ПГ В3", "Zadoor", "Russia", 1651000, 800, 2000, 35, "solid", "white", "standard", False, None),
    ("door1", 1, 2, 1, "door_zadoor_sp66_light_gray", "SP66 SP Light Gray Black Lacobel", "Zadoor", "Russia", 809000, 600, 2000, 35, "solid", "graphite", "standard", False, None),
    ("door1", 1, 2, 2, "door_volkhovets_galant_1421", "Volkhovets Galant 1421", "Volkhovets", "Russia", 7733121, 800, 2000, 40, "solid", "walnut", "standard", False, None),
    # Page 2 Row 0
    ("door1", 2, 0, 0, "door_volkhovets_velvet_8213", "Volkhovets Velvet 8213", "Volkhovets", "Russia", 32859453, 800, 2000, 40, "solid", "walnut", "none", False, None),
    ("door1", 2, 0, 1, "door_volkhovets_neo_2106", "Volkhovets Neo 2106", "Volkhovets", "Russia", 7633721, 800, 2000, 40, "glazed", "cream", "standard", False, "full_vertical"),
    ("door1", 2, 0, 2, "door_volkhovets_wall_door_000", "Volkhovets Wall Door 000", "Volkhovets", "Russia", 11329744, 800, 2000, 40, "hidden", "white", "none", False, None),
    # Page 2 Row 1
    ("door1", 2, 1, 0, "door_portika_classico_33_crystal", "Классико-33 White Crystal", "Portika", "Russia", 1247000, 600, 2000, 38, "glazed", "white", "standard", False, "diamond_upper"),
    ("door1", 2, 1, 1, "door_zadoor_s21", "Zadoor S21 Graphite Glass", "Zadoor", "Russia", 1702000, 900, 2000, 35, "glazed", "black", "standard", False, "full_vertical"),
    ("door1", 2, 1, 2, "door_portika_classico_82_pp", "Classico-82 PP", "Portika", "Russia", 1222000, 700, 2000, 38, "solid", "white", "standard", False, None),
    # Page 2 Row 2
    ("door1", 2, 2, 0, "door_volkhovets_antique_7301", "Volkhovets Antique 7301", "Volkhovets", "Russia", 36072260, 800, 2000, 42, "solid", "cream", "ornate", False, None),
    ("door1", 2, 2, 1, "door_volkhovets_mascot_8461", "Volkhovets Mascot 8461", "Volkhovets", "Russia", 14611601, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door1", 2, 2, 2, "door_volkhovets_esse_8531", "Volkhovets Esse 8531", "Volkhovets", "Russia", 12456808, 800, 2000, 40, "solid", "cream", "standard", False, None),
    # Page 2 Row 3
    ("door1", 2, 3, 0, "door_volkhovets_planum_000", "Volkhovets Planum 000", "Volkhovets", "Russia", 15404813, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door1", 2, 3, 1, "door_portika_invisible_revers_4ab", "Invisible Revers 4AB Primer White", "Portika", "Russia", 1544000, 800, 2000, 40, "hidden", "white", "none", False, None),
    ("door1", 2, 3, 2, "door_portika_neoclassico_2_eco", "Neoclassico-2 ECO", "Portika", "Russia", 791000, 600, 2000, 38, "solid", "cream", "standard", False, None),
    # Page 3 Row 0
    ("door1", 3, 0, 0, "door_volkhovets_neoclassic_8003", "Volkhovets Neo Classic 8003.01", "Volkhovets", "Russia", 13160361, 800, 2000, 40, "solid", "graphite", "standard", False, None),
    ("door1", 3, 0, 1, "door_portika_neoclassico_12_excimer", "Neoclassico-12 Excimer", "Portika", "Russia", 1274000, 700, 2000, 38, "solid", "cream", "standard", False, None),
    ("door1", 3, 0, 2, "door_portika_neoclassico_11_excimer", "Neoclassico-11 Excimer", "Portika", "Russia", 1482000, 600, 2200, 38, "solid", "cream", "standard", False, None),

    # ===================== DOOR 2 (MAFF Page 2/3 — 24 doors) =====================
    # Page 1 Row 0
    ("door2", 1, 0, 0, "door_volkhovets_linea_8059", "Volkhovets Linea 8059", "Volkhovets", "Russia", 12947844, 800, 2000, 40, "solid", "white", "none", False, None),
    ("door2", 1, 0, 1, "door_volkhovets_lignum_0731", "Volkhovets Lignum 0731", "Volkhovets", "Russia", 36905232, 800, 2000, 42, "solid", "walnut", "standard", False, None),
    ("door2", 1, 0, 2, "door_volkhovets_ego_6193", "Volkhovets Ego 6193", "Volkhovets", "Russia", 25108241, 800, 2000, 40, "solid", "walnut", "standard", False, None),
    # Page 1 Row 1
    ("door2", 1, 1, 0, "door_volkhovets_rift_0205", "Volkhovets Rift 0205", "Volkhovets", "Russia", 23018853, 800, 2000, 40, "solid", "walnut", "none", False, None),
    ("door2", 1, 1, 1, "door_volkhovets_rift_0206", "Volkhovets Rift 0206", "Volkhovets", "Russia", 21865813, 800, 2000, 40, "solid", "walnut", "none", False, None),
    ("door2", 1, 1, 2, "door_volkhovets_formato_040_06", "Volkhovets Formato 040.06", "Volkhovets", "Russia", 68347440, 900, 2200, 40, "glazed", "black", "room_photo", False, "partition_grid"),
    # Page 1 Row 2
    ("door2", 1, 2, 0, "door_volkhovets_centro_2503", "Volkhovets Centro 2503", "Volkhovets", "Russia", 8985561, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door2", 1, 2, 1, "door_volkhovets_freedom_4295", "Volkhovets Freedom 4295", "Volkhovets", "Russia", 7256001, 800, 2000, 40, "solid", "black", "standard", False, None),
    ("door2", 1, 2, 2, "door_volkhovets_toscana_6361", "Volkhovets Toscana Litera 6361", "Volkhovets", "Russia", 25764281, 800, 2000, 42, "solid", "walnut", "standard", False, None),
    # Page 2 Row 0
    ("door2", 2, 0, 0, "door_volkhovets_velvet_8202", "Volkhovets Velvet 8202", "Volkhovets", "Russia", 14887933, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door2", 2, 0, 1, "door_volkhovets_imperial_6503", "Volkhovets Imperial 6503", "Volkhovets", "Russia", 32563241, 800, 2000, 42, "solid", "walnut", "ornate", False, None),
    ("door2", 2, 0, 2, "door_zadoor_venetsiya_pg_v3", "Classic Baguette Венеция ПГ В3", "Zadoor", "Russia", 910000, 800, 2000, 35, "solid", "black", "standard", False, None),
    # Page 2 Row 1
    ("door2", 2, 1, 0, "door_zadoor_ampir_pg_v2", "Classic Baguette Ампир ПГ В2", "Zadoor", "Russia", 1671000, 700, 2000, 35, "solid", "white", "standard", False, None),
    ("door2", 2, 1, 1, "door_zadoor_neapol_pg", "Zadoor-S Classic Неаполь ПГ", "Zadoor", "Russia", 1937000, 800, 2000, 35, "solid", "white", "standard", False, None),
    ("door2", 2, 1, 2, "door_zadoor_sp57_caramel_walnut", "SP57 SP Caramel Walnut Black Lacobel", "Zadoor", "Russia", 713000, 600, 2000, 35, "solid", "walnut", "standard", False, None),
    # Page 2 Row 2
    ("door2", 2, 2, 0, "door_zadoor_kvalitet_k13_gold", "Квалитет К13 ALU Gold", "Zadoor", "Russia", 2080000, 800, 2000, 38, "solid", "cream", "standard", False, None),
    ("door2", 2, 2, 1, "door_zadoor_quality_k2_toppan", "Quality K2 ALU Black Toppan Lacobel", "Zadoor", "Russia", 910000, 800, 2000, 38, "solid", "walnut", "none", False, None),
    ("door2", 2, 2, 2, "door_zadoor_quality_k15_milky", "Quality K15 ALU Gold Milky Matte", "Zadoor", "Russia", 2795000, 800, 2000, 38, "solid", "cream", "standard", False, None),
    # Page 2 Row 3
    ("door2", 2, 3, 0, "door_zadoor_artlite_chaos_7047", "Art-Lite ПГ Chaos RAL 7047", "Zadoor", "Russia", 1187000, 700, 2000, 43, "solid", "graphite", "standard", False, None),
    ("door2", 2, 3, 1, "door_portika_classico_42_eco", "Classico-42 ECO", "Portika", "Russia", 658000, 600, 2000, 38, "solid", "graphite", "standard", False, None),
    ("door2", 2, 3, 2, "door_portika_classico_43_eco", "Classico-43 ECO", "Portika", "Russia", 787000, 700, 2000, 38, "glazed", "graphite", "standard", False, "upper_grid"),
    # Page 3 Row 0
    # Edge-case fix: Centro PET Warm White has a dark graphite photo -> colorFamily='graphite'
    ("door2", 3, 0, 0, "door_volkhovets_centro_pet_graphite", "Volkhovets Centro PET (Graphite)", "Volkhovets", "Russia", 4675246, 800, 2000, 40, "solid", "graphite", "standard", False, None),
    ("door2", 3, 0, 1, "door_portika_classico_13_1_flex", "Classico-13.1 Flex Enamel", "Portika", "Russia", 1230000, 600, 2000, 38, "glazed", "white", "standard", False, "narrow_upper"),
    ("door2", 3, 0, 2, "door_zadoor_quality_k11_gray_oak", "Quality K11 ALU Black Gray Oak", "Zadoor", "Russia", 2652000, 800, 2000, 38, "solid", "walnut", "none", False, None),

    # ===================== DOOR 3 (MAFF Page 3/3 — 24 doors) =====================
    # Page 1 Row 0
    ("door3", 1, 0, 0, "door_zadoor_turin_pg_v4", "Classic Baguette Турин ПГ В4", "Zadoor", "Russia", 975000, 800, 2000, 35, "solid", "black", "standard", False, None),
    ("door3", 1, 0, 1, "door_zadoor_artlite_venetsiya_2", "Art-Lite ПГ Венеция-2", "Zadoor", "Russia", 1505000, 800, 2000, 40, "solid", "cream", "standard", False, None),
    ("door3", 1, 0, 2, "door_zadoor_toppan_k7_gray_oak", "Toppan K7 Quality Gray Oak", "Zadoor", "Russia", 2795000, 800, 2000, 38, "solid", "walnut", "none", False, None),
    # Page 1 Row 1
    ("door3", 1, 1, 0, "door_portika_porta_50_4ab", "Порта-50 4AB", "Portika", "Russia", 1391000, 800, 2000, 38, "solid", "walnut", "standard", False, None),
    ("door3", 1, 1, 1, "door_zadoor_s25", "Zadoor S25 Pure White", "Zadoor", "Russia", 910000, 800, 2000, 35, "solid", "white", "standard", False, None),
    ("door3", 1, 1, 2, "door_portika_neoclassico_3_eco", "Neoclassico-3 ECO", "Portika", "Russia", 898000, 600, 2000, 38, "glazed", "cream", "standard", False, "upper_grid"),
    # Page 1 Row 2
    ("door3", 1, 2, 0, "door_zadoor_venice_po_ak_b1", "Classic Baguette Venice PO AK B1", "Zadoor", "Russia", 2066000, 800, 2000, 35, "glazed", "white", "standard", False, "upper_grid"),
    ("door3", 1, 2, 1, "door_portika_porta_50_10_b_pp", "Porta-50.10 B PP", "Portika", "Russia", 975000, 800, 2000, 38, "solid", "graphite", "standard", False, None),
    ("door3", 1, 2, 2, "door_portika_classico_83_crystal", "Классико-83 White Crystal", "Portika", "Russia", 1248000, 600, 2000, 38, "glazed", "white", "standard", False, "diamond_upper"),
    # Page 2 Row 0
    ("door3", 2, 0, 0, "door_portika_porta_1", "Порта-1", "Portika", "Russia", 936000, 700, 2000, 38, "solid", "white", "standard", False, None),
    # Edge-case fix: Palazzo Foggy Matte Oak 8-25 -> isArched=True
    ("door3", 2, 0, 1, "door_volkhovets_palazzo_8_25", "Palazzo Foggy Matte Oak 8-25", "Volkhovets", "Russia", 38666687, 800, 2100, 42, "solid", "walnut", "standard", True, None),
    ("door3", 2, 0, 2, "door_portika_porta_58_4ab", "Порта-58 4AB", "Portika", "Russia", 1170000, 700, 2200, 38, "solid", "graphite", "standard", False, None),
    # Page 2 Row 1
    ("door3", 2, 1, 0, "door_zadoor_neapol_po_satinato", "Zadoor-S Неаполь ПО Сатинато", "Zadoor", "Russia", 2821000, 600, 2000, 35, "glazed", "white", "standard", False, "full_vertical"),
    ("door3", 2, 1, 1, "door_portika_classico_32_pp", "Classico-32 PP", "Portika", "Russia", 1183000, 600, 2000, 38, "solid", "white", "standard", False, None),
    ("door3", 2, 1, 2, "door_zadoor_sp51", "Zadoor SP51 Walnut", "Zadoor", "Russia", 584000, 800, 2000, 35, "solid", "walnut", "standard", False, None),
    # Page 2 Row 2
    ("door3", 2, 2, 0, "door_volkhovets_mascot_8400_glass", "Volkhovets Mascot 8400 Clear Glass", "Volkhovets", "Russia", 15743867, 800, 2000, 40, "glazed", "cream", "standard", False, "full_clear"),
    ("door3", 2, 2, 1, "door_zadoor_sp64_dark_gray", "SP64 SP Dark Gray Black Lacobel", "Zadoor", "Russia", 696000, 600, 2000, 35, "solid", "graphite", "standard", False, None),
    ("door3", 2, 2, 2, "door_zadoor_neapol_pg_v1", "Classic Baguette Неаполь ПГ В1", "Zadoor", "Russia", 1553000, 800, 2000, 35, "solid", "cream", "standard", False, None),
    # Page 2 Row 3
    ("door3", 2, 3, 0, "door_volkhovets_7303_wheat_oak", "Volkhovets 7303 Wheat Oak Matte", "Volkhovets", "Russia", 35624761, 800, 2000, 42, "solid", "walnut", "ornate", False, None),
    ("door3", 2, 3, 1, "door_zadoor_kvalitet_k14_gold", "Квалитет К14 ALU Gold", "Zadoor", "Russia", 1885000, 800, 2000, 38, "solid", "walnut", "none", False, None),
    ("door3", 2, 3, 2, "door_portika_porta_51_4ab", "Порта-51 4AB", "Portika", "Russia", 1281000, 700, 2000, 38, "solid", "graphite", "standard", False, None),
    # Page 3 Row 0
    ("door3", 3, 0, 0, "door_portika_classico_12_2_flex", "Classico-12.2 Flex Enamel", "Portika", "Russia", 1287000, 800, 2000, 38, "solid", "white", "standard", False, None),
    ("door3", 3, 0, 1, "door_zadoor_artlite_venetsiya", "Art-Lite ПГ Венеция", "Zadoor", "Russia", 2921000, 800, 2000, 40, "solid", "white", "standard", False, None),
    ("door3", 3, 0, 2, "door_zadoor_venetsiya_pg_v4", "Classic Baguette Венеция ПГ В4", "Zadoor", "Russia", 1300000, 800, 2000, 35, "solid", "white", "standard", False, None),
]


def render_pdfs_high_res() -> None:
    RENDER_DIR.mkdir(parents=True, exist_ok=True)
    needed = False
    for key in PDF_MAP:
        for p in (1, 2, 3):
            if not (RENDER_DIR / f"{key}_p{p}.png").exists():
                needed = True
                break
    if not needed:
        print("High-res door PDF renders already exist, reusing.")
        return

    print(f"Rendering 3 door PDFs at {HI_SCALE}x (~360 DPI) via PDFKit...")
    jxa = f"""
ObjC.import("Foundation");
ObjC.import("Quartz");
ObjC.import("AppKit");

const outDir = "{RENDER_DIR}";
const pdfs = [
  {{ key: "door1", path: "{PDF_MAP['door1']}" }},
  {{ key: "door2", path: "{PDF_MAP['door2']}" }},
  {{ key: "door3", path: "{PDF_MAP['door3']}" }},
];
const scale = {HI_SCALE};
for (const item of pdfs) {{
  const doc = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(item.path));
  const count = doc.pageCount;
  for (let i = 0; i < count; i++) {{
    const page = doc.pageAtIndex(i);
    const bounds = page.boundsForBox($.kPDFDisplayBoxMediaBox);
    const w = Math.round(bounds.size.width * scale);
    const h = Math.round(bounds.size.height * scale);
    const rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(
      null, w, h, 8, 4, true, false, $.NSCalibratedRGBColorSpace, 0, 0
    );
    const ctx = $.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep);
    $.NSGraphicsContext.saveGraphicsState;
    $.NSGraphicsContext.setCurrentContext(ctx);
    const cg = ctx.CGContext;
    $.CGContextSetRGBFillColor(cg, 1, 1, 1, 1);
    $.CGContextFillRect(cg, $.CGRectMake(0, 0, w, h));
    $.CGContextScaleCTM(cg, scale, scale);
    page.drawWithBoxToContext($.kPDFDisplayBoxMediaBox, cg);
    $.NSGraphicsContext.restoreGraphicsState;
    const png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $());
    png.writeToFileAtomically(`${{outDir}}/${{item.key}}_p${{i + 1}}.png`, true);
  }}
}}
"ok";
"""
    res = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa], capture_output=True, text=True)
    if res.returncode != 0:
        print("PDFKit render error:", res.stderr)
        sys.exit(1)
    print("High-res PDF pages rendered successfully.")


def clean_badge_and_crop_door(
    box_img: Image.Image,
    casing_mode: str,
    is_wall_door_000: bool = False,
) -> Tuple[Image.Image, Image.Image, str, str]:
    """
    Takes the white photo box of one MAFF door card, removes the top-left
    IN STOCK / UNDER ORDER / OUT OF STOCK pill badge cleanly, detects the exact
    door graphic bounding box, and outputs:
      - thumb_img (220x340 clean framed card thumbnail)
      - leaf_img  (512x1024 clean door-leaf texture with casings trimmed)
      - base_hex  (dominant leaf hex color)
      - frame_hex (outer casing / frame hex color)
    """
    arr = np.asarray(box_img.convert("RGB")).copy()
    h, w, _ = arr.shape

    # 1. Remove the top-left status badge pill cleanly:
    # Measure exact door horizontal bounds from the lower 72% of the photo box (completely badge-free!)
    lower = arr[int(h * 0.22) : int(h * 0.94), int(w * 0.05) : int(w * 0.95)]
    non_white_lower = np.any(lower < 244, axis=2)
    col_hits = non_white_lower.mean(axis=0)
    active_cols = np.where(col_hits > 0.08)[0]
    if len(active_cols) >= 10:
        door_x0 = int(w * 0.05) + int(active_cols[0])
        door_x1 = int(w * 0.05) + int(active_cols[-1]) + 1
    else:
        door_x0, door_x1 = int(w * 0.28), int(w * 0.72)

    # Measure exact top edge of the door from the completely clean RIGHT half of the door!
    mid_x = (door_x0 + door_x1) // 2
    right_half_mask = np.any(arr[:, mid_x:door_x1] < 245, axis=2)
    right_row_hits = right_half_mask.mean(axis=1)
    active_right_rows = np.where(right_row_hits > 0.08)[0]
    door_top_y = int(active_right_rows[0]) if len(active_right_rows) >= 20 else int(h * 0.04)

    # Tight pill zone: IN STOCK / UNDER ORDER / OUT OF STOCK sits inside y < 0.145*h, x < 0.375*w
    badge_y1 = int(h * 0.148)
    badge_x1 = int(w * 0.375)

    # Erase everything outside [door_x0, door_x1] in the top badge zone to pure white
    arr[:badge_y1, : min(badge_x1, door_x0)] = 255
    # Erase above door_top_y across the badge width too
    arr[:door_top_y, :badge_x1] = 255

    # If the pill overlapped the top-left edge of the door/casing (x in [door_x0, badge_x1]):
    # Vertically extend the pristine casing/door strip directly below badge_y1 up to door_top_y!
    # (Works seamlessly on both symmetric AND asymmetric doors with zero horizontal step!)
    if badge_x1 > door_x0:
        overlap_x1 = min(badge_x1 + 3, door_x1)
        ref_y0 = min(h - 10, badge_y1 + 4)
        ref_y1 = min(h - 2, badge_y1 + 14)
        clean_strip = np.median(arr[ref_y0:ref_y1, door_x0:overlap_x1], axis=0).astype(np.uint8)
        # Also mirror the top 18px miter/corner from the pristine right edge if casing_mode != 'none' and not Wall Door 000
        arr[door_top_y:badge_y1, door_x0:overlap_x1] = clean_strip[None, :, :]
        if casing_mode in ("standard", "ornate") and not is_wall_door_000:
            cap_h = min(int((badge_y1 - door_top_y) * 0.48), 26)
            ov_w = overlap_x1 - door_x0
            if cap_h > 4 and ov_w > 2 and door_x1 - ov_w >= mid_x:
                right_cap = arr[door_top_y : door_top_y + cap_h, door_x1 - ov_w : door_x1]
                arr[door_top_y : door_top_y + cap_h, door_x0:overlap_x1] = right_cap[:, ::-1]

    # 2. Detect tight bounding box of the clean door graphic
    mask = np.any(arr < 245, axis=2)
    row_hits = mask[:, door_x0:door_x1].mean(axis=1)
    active_rows = np.where(row_hits > 0.08)[0]
    if len(active_rows) >= 20:
        y0 = max(0, int(active_rows[0]))
        y1 = min(h, int(active_rows[-1]) + 1)
    else:
        y0, y1 = int(h * 0.04), int(h * 0.96)

    # Re-refine x0, x1 over [y0:y1]
    col_hits_full = mask[y0:y1, :].mean(axis=0)
    active_cols_full = np.where(col_hits_full > 0.06)[0]
    if len(active_cols_full) >= 15:
        x0 = max(0, int(active_cols_full[0]))
        x1 = min(w, int(active_cols_full[-1]) + 1)
    else:
        x0, x1 = door_x0, door_x1

    clean_full = Image.fromarray(arr[y0:y1, x0:x1], mode="RGB")

    # 3. Build crisp 220x340 framed studio card thumbnail
    thumb_w, thumb_h = 220, 340
    thumb_canvas = Image.new("RGB", (thumb_w, thumb_h), (248, 250, 252))
    fw, fh = clean_full.size
    pad_x, pad_y = 14, 14
    fit_scale = min((thumb_w - pad_x * 2) / max(1, fw), (thumb_h - pad_y * 2) / max(1, fh))
    nw = max(1, int(round(fw * fit_scale)))
    nh = max(1, int(round(fh * fit_scale)))
    resized_full = clean_full.resize((nw, nh), Image.Resampling.LANCZOS)
    resized_full = resized_full.filter(ImageFilter.UnsharpMask(radius=0.8, percent=45, threshold=2))
    thumb_canvas.paste(resized_full, ((thumb_w - nw) // 2, (thumb_h - nh) // 2))

    # 4. Build clean 512x1024 Door-Leaf Texture (Polotno) with outer casing trimmed
    if casing_mode == "room_photo":
        # Formato 040.06 shows a wide room photo with a central black-framed glass door
        lx0 = int(fw * 0.28)
        lx1 = int(fw * 0.72)
        ly0 = int(fh * 0.04)
        ly1 = int(fh * 0.96)
    elif casing_mode == "ornate":
        # Heavy carved crown + wide fluted casings (Antique 7301, Imperial 6503, 7303 Wheat Oak)
        lx0 = int(fw * 0.17)
        lx1 = int(fw * 0.83)
        ly0 = int(fh * 0.16)
        ly1 = int(fh * 0.985)
    elif casing_mode == "standard":
        # Standard nalichnik trim (~11% each side, ~6.5% top)
        lx0 = int(fw * 0.115)
        lx1 = int(fw * 0.885)
        ly0 = int(fh * 0.068)
        ly1 = int(fh * 0.992)
    else:
        # Frameless / slab door (Rift, Velvet 8213, Hidden doors, etc.)
        lx0 = int(fw * 0.02)
        lx1 = int(fw * 0.98)
        ly0 = int(fh * 0.02)
        ly1 = int(fh * 0.99)

    leaf_crop = clean_full.crop((lx0, ly0, max(lx0 + 10, lx1), max(ly0 + 10, ly1)))
    leaf_img = leaf_crop.resize((512, 1024), Image.Resampling.LANCZOS)
    leaf_img = leaf_img.filter(ImageFilter.UnsharpMask(radius=1.0, percent=55, threshold=2))

    # 5. Extract representative leaf hex color and frame hex color
    leaf_arr = np.asarray(leaf_img.resize((48, 96), Image.Resampling.BILINEAR), dtype=np.float32)
    # Sample center band avoiding edge shadows
    center_rgb = np.median(leaf_arr[12:84, 8:40].reshape(-1, 3), axis=0)
    base_hex = "#{:02x}{:02x}{:02x}".format(int(center_rgb[0]), int(center_rgb[1]), int(center_rgb[2]))

    full_arr = np.asarray(clean_full.resize((64, 128), Image.Resampling.BILINEAR), dtype=np.float32)
    if casing_mode in ("standard", "ornate"):
        # Sample outer left/right casing strip
        edge_pixels = np.concatenate(
            [full_arr[24:108, 2:6].reshape(-1, 3), full_arr[24:108, -6:-2].reshape(-1, 3)],
            axis=0,
        )
        frame_rgb = np.median(edge_pixels, axis=0)
        frame_hex = "#{:02x}{:02x}{:02x}".format(int(frame_rgb[0]), int(frame_rgb[1]), int(frame_rgb[2]))
    else:
        frame_hex = base_hex

    return thumb_canvas, leaf_img, base_hex, frame_hex


# ---------------------------------------------------------------------------
# Procedural Studio Textures for 4 Built-in Exterior Armored Entrance Doors
# ---------------------------------------------------------------------------
def build_wood_grain(w: int, h: int, base_rgb: Tuple[int, int, int], vertical: bool = True, seed: int = 1) -> np.ndarray:
    rng = np.random.default_rng(seed)
    arr = np.zeros((h, w, 3), dtype=np.float32)
    arr[:, :] = base_rgb
    if vertical:
        xs = np.linspace(0, 14, w, dtype=np.float32)
        ys = np.linspace(0, 4, h, dtype=np.float32)
        wave = np.sin(xs[None, :] * 3.1 + np.sin(ys[:, None] * 1.9) * 1.4) * 9.0
        fine = rng.normal(0, 3.5, (1, w)).repeat(h, axis=0)
    else:
        xs = np.linspace(0, 4, w, dtype=np.float32)
        ys = np.linspace(0, 18, h, dtype=np.float32)
        wave = np.sin(ys[:, None] * 3.4 + np.sin(xs[None, :] * 1.7) * 1.2) * 10.0
        fine = rng.normal(0, 3.5, (h, 1)).repeat(w, axis=1)
    grain = (wave + fine)[:, :, None]
    arr = np.clip(arr + grain * np.array([1.0, 0.85, 0.65]), 0, 255)
    return arr.astype(np.uint8)


def generate_entrance_doors() -> List[Dict]:
    specs = [
        {
            "id": "door_entrance_anthracite_thermo",
            "name": "Qora Antratsit Termo Kirish Eshigi",
            "nameUz": "Qora Antratsit Termo Kirish Eshigi",
            "nameRu": "Входная термодверь Чёрный Антрацит",
            "brand": "TermoSteel",
            "country": "Uzbekistan",
            "priceUzs": 4900000,
            "widthMm": 960,
            "heightMm": 2050,
            "thicknessMm": 95,
            "doorType": "entrance",
            "colorFamily": "black",
            "baseColorHex": "#23272f",
            "frameColorHex": "#181b20",
            "isArched": False,
            "glassLayout": None,
            "style": "anthracite",
        },
        {
            "id": "door_entrance_walnut_steel",
            "name": "Yong‘oq Shpon & Qora Metall Kirish Eshigi",
            "nameUz": "Yong‘oq Shpon & Qora Metall Kirish Eshigi",
            "nameRu": "Входная дверь Шпон Орех и Чёрный Металл",
            "brand": "TermoSteel",
            "country": "Uzbekistan",
            "priceUzs": 6800000,
            "widthMm": 960,
            "heightMm": 2050,
            "thicknessMm": 100,
            "doorType": "entrance",
            "colorFamily": "walnut",
            "baseColorHex": "#6a452b",
            "frameColorHex": "#1a1d22",
            "isArched": False,
            "glassLayout": None,
            "style": "walnut_steel",
        },
        {
            "id": "door_entrance_classic_ivory_gold",
            "name": "Klassik Oq-Oltin Villa Kirish Eshigi",
            "nameUz": "Klassik Oq-Oltin Villa Kirish Eshigi",
            "nameRu": "Классическая входная дверь Вилла (Белый-Золото)",
            "brand": "VillaGuard",
            "country": "Uzbekistan",
            "priceUzs": 9500000,
            "widthMm": 1000,
            "heightMm": 2100,
            "thicknessMm": 105,
            "doorType": "entrance",
            "colorFamily": "cream",
            "baseColorHex": "#ece6d9",
            "frameColorHex": "#dfd7c6",
            "isArched": False,
            "glassLayout": None,
            "style": "ivory_gold",
        },
        {
            "id": "door_entrance_modern_slats",
            "name": "Zamonaviy Reykali Kirish Eshigi",
            "nameUz": "Zamonaviy Reykali Kirish Eshigi",
            "nameRu": "Современная входная дверь с рейками",
            "brand": "VillaGuard",
            "country": "Uzbekistan",
            "priceUzs": 12400000,
            "widthMm": 1000,
            "heightMm": 2150,
            "thicknessMm": 110,
            "doorType": "entrance",
            "colorFamily": "walnut",
            "baseColorHex": "#8a623f",
            "frameColorHex": "#1b1e24",
            "isArched": False,
            "glassLayout": None,
            "style": "modern_slats",
        },
    ]

    for idx, sp in enumerate(specs):
        W, H = 512, 1024
        if sp["style"] == "anthracite":
            rng = np.random.default_rng(101)
            base = np.full((H, W, 3), (38, 42, 50), dtype=np.float32)
            base += rng.normal(0, 2.2, (H, W, 3))
            img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
            draw = ImageDraw.Draw(img)
            # Matte brushed steel horizontal architectural grooves
            for gy in (180, 360, 540, 720, 880):
                draw.rectangle([28, gy, W - 28, gy + 5], fill=(22, 25, 30))
                draw.rectangle([28, gy + 5, W - 28, gy + 8], fill=(64, 70, 82))
            # Vertical satin inox architectural inlay bar on right third
            draw.rectangle([340, 64, 384, H - 64], fill=(168, 176, 186))
            draw.rectangle([344, 68, 356, H - 68], fill=(214, 220, 228))
            draw.rectangle([340, 64, 384, H - 64], outline=(24, 27, 33), width=3)
            # Peephole
            draw.ellipse([246, 260, 266, 280], fill=(16, 18, 22), outline=(170, 176, 184), width=3)
            # Outer perimeter shadow frame
            draw.rectangle([0, 0, W - 1, H - 1], outline=(20, 22, 28), width=10)

        elif sp["style"] == "walnut_steel":
            wood = build_wood_grain(W, H, (108, 70, 44), vertical=False, seed=202)
            img = Image.fromarray(wood)
            draw = ImageDraw.Draw(img)
            # Heavy matte black steel border frame
            draw.rectangle([0, 0, W - 1, H - 1], outline=(26, 29, 34), width=26)
            # Horizontal plank joints
            for py in range(140, H - 80, 120):
                draw.rectangle([26, py, W - 26, py + 4], fill=(48, 30, 19))
                draw.rectangle([26, py + 4, W - 26, py + 6], fill=(132, 88, 56))
            # Vertical black steel & smoked glass design strip
            draw.rectangle([348, 26, 424, H - 26], fill=(24, 27, 32))
            draw.rectangle([362, 58, 410, H - 58], fill=(42, 48, 58), outline=(72, 78, 88), width=2)
            # Subtle specular reflection across smoked glass
            draw.polygon([(364, 180), (408, 130), (408, 240), (364, 290)], fill=(60, 68, 80))

        elif sp["style"] == "ivory_gold":
            rng = np.random.default_rng(303)
            base = np.full((H, W, 3), (236, 230, 218), dtype=np.float32)
            base += rng.normal(0, 1.8, (H, W, 3))
            img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
            draw = ImageDraw.Draw(img)
            # Classic double milled panels with brushed gold inner fillet
            for (x0, y0, x1, y1) in [(66, 76, W - 66, 540), (66, 600, W - 66, H - 76)]:
                draw.rectangle([x0, y0, x1, y1], fill=(228, 221, 207), outline=(176, 168, 152), width=5)
                draw.rectangle([x0 + 14, y0 + 14, x1 - 14, y1 - 14], fill=(241, 236, 226), outline=(198, 166, 98), width=3)
                draw.rectangle([x0 + 26, y0 + 26, x1 - 26, y1 - 26], outline=(212, 205, 192), width=2)
            # Gold architectural medallion at upper center
            draw.ellipse([236, 275, 276, 315], fill=(208, 178, 108), outline=(160, 132, 68), width=3)
            draw.rectangle([0, 0, W - 1, H - 1], outline=(196, 188, 174), width=8)

        else:  # modern_slats
            wood = build_wood_grain(W, H, (148, 106, 68), vertical=True, seed=404)
            img = Image.fromarray(wood)
            draw = ImageDraw.Draw(img)
            # Vertical architectural oak slats with deep black acoustic shadow gaps
            draw.rectangle([0, 0, W - 1, H - 1], fill=(26, 29, 34))
            slat_w = 34
            gap = 12
            x = 24
            while x + slat_w <= W - 24:
                slat_crop = Image.fromarray(wood[20 : H - 20, x : x + slat_w])
                img.paste(slat_crop, (x, 20))
                draw.rectangle([x, 20, x + 2, H - 20], fill=(182, 138, 94))
                draw.rectangle([x + slat_w - 2, 20, x + slat_w, H - 20], fill=(92, 62, 38))
                x += slat_w + gap
            # Sleek matte black full-height recessed vertical bar
            draw.rectangle([74, 90, 96, H - 90], fill=(22, 24, 28), outline=(64, 68, 76), width=2)
            draw.rectangle([0, 0, W - 1, H - 1], outline=(20, 22, 28), width=14)

        leaf_path = LEAVES_DIR / f"{sp['id']}.jpg"
        img.save(leaf_path, "JPEG", quality=90, optimize=True)

        # Build clean framed thumbnail (220x340) with dark armored frame casing around the leaf
        thumb = Image.new("RGB", (220, 340), (248, 250, 252))
        tdraw = ImageDraw.Draw(thumb)
        fx0, fy0, fx1, fy1 = 36, 16, 184, 324
        frame_col = tuple(int(sp["frameColorHex"][i : i + 2], 16) for i in (1, 3, 5))
        tdraw.rectangle([fx0, fy0, fx1, fy1], fill=frame_col)
        inner = img.resize((fx1 - fx0 - 16, fy1 - fy0 - 12), Image.Resampling.LANCZOS)
        thumb.paste(inner, (fx0 + 8, fy0 + 8))
        # Subtle handle indicator on thumbnail
        tdraw.rectangle([fx0 + 18, 178, fx0 + 44, 184], fill=(212, 175, 55) if sp["style"] == "ivory_gold" else (24, 26, 30))
        thumb.save(THUMBS_DIR / f"{sp['id']}.jpg", "JPEG", quality=88, optimize=True)

    return specs


def main() -> None:
    LEAVES_DIR.mkdir(parents=True, exist_ok=True)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)

    render_pdfs_high_res()

    # Cache loaded high-res page images
    page_cache: Dict[Tuple[str, int], Image.Image] = {}
    records: List[Dict] = []
    seen_ids = set()
    thumbs_for_sheet: List[Tuple[str, Image.Image]] = []

    for item in MAFF_DOORS:
        (
            pdf_key,
            page_num,
            row_idx,
            col_idx,
            door_id,
            name,
            brand,
            country,
            price_uzs,
            width_mm,
            height_mm,
            thick_mm,
            door_type,
            color_family,
            casing_mode,
            is_arched,
            glass_layout,
        ) = item

        if door_id in seen_ids:
            continue
        seen_ids.add(door_id)

        pk = (pdf_key, page_num)
        if pk not in page_cache:
            page_cache[pk] = Image.open(RENDER_DIR / f"{pdf_key}_p{page_num}.png").convert("RGB")
        page_img = page_cache[pk]

        x0_3x, x1_3x = COL_X_3X[col_idx]
        y0_3x, y1_3x = ROW_Y_3X[pk][row_idx]

        # Scale coordinates to HI_SCALE and inset 6px from gray card edge
        x0 = int(round(x0_3x * S_RATIO)) + 8
        x1 = int(round(x1_3x * S_RATIO)) - 8
        y0 = int(round(y0_3x * S_RATIO)) + 6
        y1 = int(round(y1_3x * S_RATIO)) - 6

        photo_box = page_img.crop((x0, y0, x1, y1))
        thumb_img, leaf_img, base_hex, frame_hex = clean_badge_and_crop_door(
            photo_box,
            casing_mode=casing_mode,
            is_wall_door_000=(door_id == "door_volkhovets_wall_door_000"),
        )

        leaf_img.save(LEAVES_DIR / f"{door_id}.jpg", "JPEG", quality=90, optimize=True)
        thumb_img.save(THUMBS_DIR / f"{door_id}.jpg", "JPEG", quality=88, optimize=True)
        thumbs_for_sheet.append((name[:20], thumb_img))

        records.append(
            {
                "id": door_id,
                "name": name,
                "nameUz": name,
                "nameRu": name,
                "brand": brand,
                "country": country,
                "priceUzs": price_uzs,
                "widthMm": width_mm,
                "heightMm": height_mm,
                "thicknessMm": thick_mm,
                "doorType": door_type,
                "colorFamily": color_family,
                "baseColorHex": base_hex,
                "frameColorHex": frame_hex,
                "isArched": is_arched,
                "glassLayout": glass_layout,
                "leafTextureUrl": f"/assets/doors/leaves/{door_id}.jpg",
                "thumbnailUrl": f"/assets/doors/thumbs/{door_id}.jpg",
            }
        )

    # Generate 4 built-in armored entrance doors
    entrance_specs = generate_entrance_doors()
    for sp in entrance_specs:
        tid = sp["id"]
        thumbs_for_sheet.append((sp["name"][:20], Image.open(THUMBS_DIR / f"{tid}.jpg")))
        records.append(
            {
                "id": tid,
                "name": sp["name"],
                "nameUz": sp["nameUz"],
                "nameRu": sp["nameRu"],
                "brand": sp["brand"],
                "country": sp["country"],
                "priceUzs": sp["priceUzs"],
                "widthMm": sp["widthMm"],
                "heightMm": sp["heightMm"],
                "thicknessMm": sp["thicknessMm"],
                "doorType": sp["doorType"],
                "colorFamily": sp["colorFamily"],
                "baseColorHex": sp["baseColorHex"],
                "frameColorHex": sp["frameColorHex"],
                "isArched": sp["isArched"],
                "glassLayout": sp["glassLayout"],
                "leafTextureUrl": f"/assets/doors/leaves/{tid}.jpg",
                "thumbnailUrl": f"/assets/doors/thumbs/{tid}.jpg",
            }
        )

    # Build QA Contact Sheet (10 cols x 8 rows)
    cols = 10
    rows = math.ceil(len(thumbs_for_sheet) / cols)
    cw, ch = 150, 230
    sheet = Image.new("RGB", (cols * cw, rows * ch), (240, 244, 248))
    sdraw = ImageDraw.Draw(sheet)
    for i, (lbl, tim) in enumerate(thumbs_for_sheet):
        r, c = divmod(i, cols)
        resized = tim.resize((cw - 10, ch - 28), Image.Resampling.LANCZOS)
        sheet.paste(resized, (c * cw + 5, r * ch + 4))
        sdraw.text((c * cw + 6, r * ch + ch - 20), f"{i+1}. {lbl}", fill=(30, 41, 59))
    sheet.save(CONTACT_SHEET, "JPEG", quality=86)

    # Emit TypeScript catalog module src/data/doorsCatalog.ts
    ts_lines = [
        "// Auto-generated by scripts/extract-doors-catalog.py (Stage 18)",
        "// 72 real Tashkent MAFF doors (Volkhovets, Portika, Zadoor) + 4 exterior armored entrance doors",
        "",
        "export type DoorType = 'solid' | 'glazed' | 'hidden' | 'entrance';",
        "export type DoorColorFamily = 'white' | 'cream' | 'walnut' | 'graphite' | 'black';",
        "export type DoorHandleFinish = 'black' | 'gold' | 'chrome';",
        "export type DoorGlassLayout =",
        "  | 'upper_grid'",
        "  | 'full_vertical'",
        "  | 'diamond_upper'",
        "  | 'narrow_upper'",
        "  | 'full_clear'",
        "  | 'partition_grid';",
        "",
        "export interface DoorCatalogItem {",
        "  id: string;",
        "  name: string;",
        "  nameUz: string;",
        "  nameRu: string;",
        "  brand: string;",
        "  country: string;",
        "  priceUzs: number;",
        "  widthMm: number;",
        "  heightMm: number;",
        "  thicknessMm: number;",
        "  doorType: DoorType;",
        "  colorFamily: DoorColorFamily;",
        "  baseColorHex: string;",
        "  frameColorHex: string;",
        "  isArched?: boolean;",
        "  glassLayout?: DoorGlassLayout | null;",
        "  leafTextureUrl: string;",
        "  thumbnailUrl: string;",
        "}",
        "",
        "export const DEFAULT_INTERIOR_DOOR_ID = 'door_portika_classico_82_pp';",
        "export const DEFAULT_ENTRANCE_DOOR_ID = 'door_entrance_anthracite_thermo';",
        "",
        f"export const DOORS_CATALOG: DoorCatalogItem[] = {json.dumps(records, ensure_ascii=False, indent=2)};",
        "",
        "const DOOR_BY_ID = new Map<string, DoorCatalogItem>(",
        "  DOORS_CATALOG.map((d) => [d.id, d])",
        ");",
        "",
        "export function getDoorById(id?: string | null, isExterior = false): DoorCatalogItem {",
        "  if (id && DOOR_BY_ID.has(id)) {",
        "    return DOOR_BY_ID.get(id)!;",
        "  }",
        "  const fallbackId = isExterior ? DEFAULT_ENTRANCE_DOOR_ID : DEFAULT_INTERIOR_DOOR_ID;",
        "  return DOOR_BY_ID.get(fallbackId) || DOORS_CATALOG[0];",
        "}",
        "",
        "export function getDoorsByType(type: DoorType | 'all'): DoorCatalogItem[] {",
        "  if (type === 'all') return DOORS_CATALOG;",
        "  return DOORS_CATALOG.filter((d) => d.doorType === type);",
        "}",
        "",
        "export function formatDoorSizeMm(door: DoorCatalogItem): string {",
        "  return `${door.heightMm}×${door.widthMm} mm`;",
        "}",
        "",
    ]
    TS_OUT.write_text("\n".join(ts_lines), encoding="utf-8")

    # Summary stats
    by_type: Dict[str, int] = {}
    for r in records:
        by_type[r["doorType"]] = by_type.get(r["doorType"], 0) + 1
    print(f"Extracted & generated {len(records)} doors total! Breakdown: {by_type}")
    print(f"Written catalog: {TS_OUT}")
    print(f"Written QA sheet: {CONTACT_SHEET}")


if __name__ == "__main__":
    main()
