export type MaterialCategory = 'wallpaper' | 'paint' | 'flooring' | 'ceiling';

export type PatternType =
  | 'stripes'
  | 'damask'
  | 'brick'
  | 'wood_planks'
  | 'herringbone'
  | 'chevron_wood'
  | 'marble_tile'
  | 'calacatta_gold'
  | 'ceramic_tile'
  | 'terrazzo'
  | 'mosaic_hex'
  | 'plaster'
  | 'acoustic_slats'
  | 'geometric_3d'
  | 'gold_botanical'
  | 'silk_damask'
  | 'solid';

export interface MaterialItem {
  id: string;
  name: string;
  category: MaterialCategory;
  type: 'solid' | 'procedural' | 'pbr';
  color: string;
  secondaryColor?: string;
  pattern?: PatternType;
  roughness: number; // 0 to 1
  metalness: number; // 0 to 1
  tileSizeMeters: number; // Real-world width of one tile/roll repeat unit (meters)
  tileHeightMeters?: number; // Real-world vertical repeat height (defaults to tileSizeMeters)
  pricePerUnit: number; // in USD
  unit: 'roll' | 'liter' | 'sqm';
  description?: string;
  subcategory?: 'classic_damask' | 'modern' | 'natural' | 'stone';
  seamlessWrap?: 'repeat' | 'mirrored';
  bumpScale?: number;
  // Stage 16: Real PBR image texture maps (custom uploads, Poly Haven, AmbientCG, or local manifest)
  diffuseUrl?: string;
  normalUrl?: string;
  roughnessUrl?: string;
  previewUrl?: string;
  isCustom?: boolean;
  source?: 'builtin' | 'upload' | 'polyhaven' | 'ambientcg';
}

export const MATERIALS_CATALOG: MaterialItem[] = [
  // ==========================================
  // CLASSIC DAMASK REAL PHOTO WALLPAPERS (1.06m × 10m Rolls)
  // ==========================================
  {
    id: 'wp_damask_pearl_silver',
    name: 'Classic Pearl Silver Damask',
    category: 'wallpaper',
    subcategory: 'classic_damask',
    type: 'pbr',
    color: '#ebe8e3',
    secondaryColor: '#b9bec7',
    roughness: 0.56,
    metalness: 0.14,
    tileSizeMeters: 1.06,
    tileHeightMeters: 1.06,
    seamlessWrap: 'mirrored',
    bumpScale: 0.018,
    pricePerUnit: 46.0,
    unit: 'roll',
    diffuseUrl: '/assets/wallpapers/damask_pearl_silver.jpg',
    previewUrl: '/assets/wallpapers/damask_pearl_silver.jpg',
    source: 'builtin',
    description: '1.06m × 10m embossed pearl-silver silk damask roll with delicate metallic sheen.',
  },
  {
    id: 'wp_damask_navy_cream',
    name: 'Royal Navy & Cream Damask',
    category: 'wallpaper',
    subcategory: 'classic_damask',
    type: 'pbr',
    color: '#22314a',
    secondaryColor: '#e8dcc8',
    roughness: 0.62,
    metalness: 0.12,
    tileSizeMeters: 1.06,
    tileHeightMeters: 1.06,
    seamlessWrap: 'mirrored',
    bumpScale: 0.02,
    pricePerUnit: 52.0,
    unit: 'roll',
    diffuseUrl: '/assets/wallpapers/damask_navy_cream.jpg',
    previewUrl: '/assets/wallpapers/damask_navy_cream.jpg',
    source: 'builtin',
    description: '1.06m × 10m midnight-navy textured fabric roll with warm ivory-cream damask medallions.',
  },
  {
    id: 'wp_damask_silver_silk',
    name: 'Platinum Silver Silk Damask',
    category: 'wallpaper',
    subcategory: 'classic_damask',
    type: 'pbr',
    color: '#d4d7dc',
    secondaryColor: '#9ca3af',
    roughness: 0.48,
    metalness: 0.18,
    tileSizeMeters: 1.06,
    tileHeightMeters: 1.06,
    seamlessWrap: 'mirrored',
    bumpScale: 0.018,
    pricePerUnit: 49.0,
    unit: 'roll',
    diffuseUrl: '/assets/wallpapers/damask_silver_silk.jpg',
    previewUrl: '/assets/wallpapers/damask_silver_silk.jpg',
    source: 'builtin',
    description: '1.06m × 10m lustrous dove-grey silk jacquard roll with raised platinum damask motifs.',
  },
  {
    id: 'wp_damask_ice_black_gold',
    name: 'Obsidian Black & Gold Damask',
    category: 'wallpaper',
    subcategory: 'classic_damask',
    type: 'pbr',
    color: '#1c1f26',
    secondaryColor: '#cfa64f',
    roughness: 0.5,
    metalness: 0.24,
    tileSizeMeters: 1.06,
    tileHeightMeters: 1.06,
    seamlessWrap: 'mirrored',
    bumpScale: 0.022,
    pricePerUnit: 58.0,
    unit: 'roll',
    diffuseUrl: '/assets/wallpapers/damask_ice_black_gold.jpg',
    previewUrl: '/assets/wallpapers/damask_ice_black_gold.jpg',
    source: 'builtin',
    description: '1.06m × 10m dramatic velvet charcoal roll accented with antique brushed-gold damask.',
  },

  // ==========================================
  // WALLPAPERS (10 Items)
  // ==========================================
  {
    id: 'wp_linen_beige',
    name: 'Warm Beige Linen',
    category: 'wallpaper',
    type: 'procedural',
    color: '#e5ded1',
    secondaryColor: '#d6cdbd',
    pattern: 'plaster',
    roughness: 0.85,
    metalness: 0.0,
    tileSizeMeters: 0.6,
    pricePerUnit: 34.0,
    unit: 'roll',
    description: 'Textured woven linen wallpaper with natural organic fibers.',
  },
  {
    id: 'wp_vertical_stripes',
    name: 'Modern Nordic Stripes',
    category: 'wallpaper',
    type: 'procedural',
    color: '#f4f4f5',
    secondaryColor: '#94a3b8',
    pattern: 'stripes',
    roughness: 0.7,
    metalness: 0.02,
    tileSizeMeters: 0.5,
    pricePerUnit: 42.0,
    unit: 'roll',
    description: 'Clean Scandinavian vertical pin-stripes that heighten ceilings.',
  },
  {
    id: 'wp_sage_botanical',
    name: 'Sage Botanical Damask',
    category: 'wallpaper',
    type: 'procedural',
    color: '#ccd5ae',
    secondaryColor: '#a3b18a',
    pattern: 'damask',
    roughness: 0.75,
    metalness: 0.05,
    tileSizeMeters: 0.6,
    pricePerUnit: 48.0,
    unit: 'roll',
    description: 'Subtle sage-leaf damask pattern with gentle luster.',
  },
  {
    id: 'wp_geometric_3d',
    name: '3D Geometric Relief Wallpaper',
    category: 'wallpaper',
    type: 'procedural',
    color: '#ece7df',
    secondaryColor: '#b8aa96',
    pattern: 'geometric_3d',
    roughness: 0.68,
    metalness: 0.08,
    tileSizeMeters: 0.55,
    pricePerUnit: 54.0,
    unit: 'roll',
    description: 'Architectural 3D isometric faceted wallcovering for living room feature walls.',
  },
  {
    id: 'wp_botanical_gold',
    name: 'Botanical Gold Leaf Wallpaper',
    category: 'wallpaper',
    type: 'procedural',
    color: '#f2ede4',
    secondaryColor: '#c59b43',
    pattern: 'gold_botanical',
    roughness: 0.52,
    metalness: 0.24,
    tileSizeMeters: 0.65,
    pricePerUnit: 68.0,
    unit: 'roll',
    description: 'Luxury cream textured wallpaper accented with brushed champagne-gold palm motifs.',
  },
  {
    id: 'wp_silk_champagne',
    name: 'Neoclassic Silk Damask',
    category: 'wallpaper',
    type: 'procedural',
    color: '#efe7db',
    secondaryColor: '#d1bfa7',
    pattern: 'silk_damask',
    roughness: 0.48,
    metalness: 0.16,
    tileSizeMeters: 0.7,
    pricePerUnit: 58.0,
    unit: 'roll',
    description: 'Lustrous champagne-beige woven silk damask for classical reception halls.',
  },
  {
    id: 'wp_exposed_brick',
    name: 'Loft Exposed Brick',
    category: 'wallpaper',
    type: 'procedural',
    color: '#9a3412',
    secondaryColor: '#cbd5e1',
    pattern: 'brick',
    roughness: 0.9,
    metalness: 0.0,
    tileSizeMeters: 0.8,
    pricePerUnit: 38.0,
    unit: 'roll',
    description: 'Rustic urban brickwork with realistic mortar joints.',
  },
  {
    id: 'wp_venetian_plaster',
    name: 'Venetian Plaster Grey',
    category: 'wallpaper',
    type: 'procedural',
    color: '#cbd5e1',
    secondaryColor: '#94a3b8',
    pattern: 'plaster',
    roughness: 0.45,
    metalness: 0.08,
    tileSizeMeters: 1.0,
    pricePerUnit: 52.0,
    unit: 'roll',
    description: 'Hand-troweled Italian stucco with soft mineral depth.',
  },
  {
    id: 'wp_acoustic_slats',
    name: 'Wood Acoustic Slats (Reyka)',
    category: 'wallpaper',
    type: 'procedural',
    color: '#b45309',
    secondaryColor: '#0f172a',
    pattern: 'acoustic_slats',
    roughness: 0.65,
    metalness: 0.0,
    tileSizeMeters: 0.6,
    pricePerUnit: 65.0,
    unit: 'roll',
    description: 'Contemporary vertical fluted oak slats over dark acoustic felt.',
  },
  {
    id: 'wp_concrete_loft',
    name: 'Architectural Concrete Loft',
    category: 'wallpaper',
    type: 'procedural',
    color: '#a3acb8',
    secondaryColor: '#7c8694',
    pattern: 'plaster',
    roughness: 0.78,
    metalness: 0.04,
    tileSizeMeters: 1.2,
    pricePerUnit: 46.0,
    unit: 'roll',
    description: 'Matte raw architectural microcement wall texture for minimalist loft spaces.',
  },

  // ==========================================
  // WALL PAINTS (8 Items)
  // ==========================================
  {
    id: 'paint_pure_white',
    name: 'Chantilly Pure White',
    category: 'paint',
    type: 'solid',
    color: '#f8fafc',
    roughness: 0.8,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 18.0,
    unit: 'liter',
    description: 'Crisp, high-reflectance pure white with ultra-matte finish.',
  },
  {
    id: 'paint_warm_greige',
    name: 'Warm Architectural Greige',
    category: 'paint',
    type: 'solid',
    color: '#e2dcd5',
    roughness: 0.82,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 22.0,
    unit: 'liter',
    description: 'Timeless blend of grey and beige creating cozy interior warmth.',
  },
  {
    id: 'paint_alabaster_cream',
    name: 'Soft Alabaster Cream',
    category: 'paint',
    type: 'solid',
    color: '#f5efe6',
    roughness: 0.82,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 20.0,
    unit: 'liter',
    description: 'Warm daylight ivory matte paint ideal for open living spaces.',
  },
  {
    id: 'paint_soft_sage',
    name: 'Muted Eucalyptus Sage',
    category: 'paint',
    type: 'solid',
    color: '#b7c4b0',
    roughness: 0.8,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 24.0,
    unit: 'liter',
    description: 'Calming botanical green with earthy undertones.',
  },
  {
    id: 'paint_dusty_blush',
    name: 'Warm Dusty Blush',
    category: 'paint',
    type: 'solid',
    color: '#dfd0cb',
    roughness: 0.8,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 23.0,
    unit: 'liter',
    description: 'Gentle muted rose-clay matte finish for tranquil bedrooms.',
  },
  {
    id: 'paint_terracotta',
    name: 'Desert Terracotta',
    category: 'paint',
    type: 'solid',
    color: '#c27156',
    roughness: 0.78,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 26.0,
    unit: 'liter',
    description: 'Sun-baked Mediterranean clay tone for accent walls.',
  },
  {
    id: 'paint_midnight_navy',
    name: 'Midnight Oxford Navy',
    category: 'paint',
    type: 'solid',
    color: '#1e293b',
    roughness: 0.7,
    metalness: 0.02,
    tileSizeMeters: 1.0,
    pricePerUnit: 28.0,
    unit: 'liter',
    description: 'Deep, dramatic navy blue with velvety light absorption.',
  },
  {
    id: 'paint_charcoal_matte',
    name: 'Studio Charcoal Matte',
    category: 'paint',
    type: 'solid',
    color: '#334155',
    roughness: 0.85,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 25.0,
    unit: 'liter',
    description: 'Modern architectural graphite for bold statements.',
  },

  // ==========================================
  // FLOORINGS & BATHROOM TILES (11 Items)
  // ==========================================
  {
    id: 'floor_natural_oak',
    name: 'Natural Scandinavian Oak',
    category: 'flooring',
    type: 'procedural',
    color: '#d4b996',
    secondaryColor: '#c2a177',
    pattern: 'wood_planks',
    roughness: 0.55,
    metalness: 0.05,
    tileSizeMeters: 1.2,
    pricePerUnit: 38.0,
    unit: 'sqm',
    description: 'Engineered wide-plank oak with brushed satin sheen.',
  },
  {
    id: 'floor_oak_chevron',
    name: 'Honey Oak Chevron Parquet',
    category: 'flooring',
    type: 'procedural',
    color: '#c79f6e',
    secondaryColor: '#b08655',
    pattern: 'chevron_wood',
    roughness: 0.48,
    metalness: 0.06,
    tileSizeMeters: 0.9,
    pricePerUnit: 56.0,
    unit: 'sqm',
    description: 'Warm golden oak French chevron parquet with refined beveled joints.',
  },
  {
    id: 'floor_walnut_herringbone',
    name: 'Smoked Walnut Herringbone',
    category: 'flooring',
    type: 'procedural',
    color: '#5c4033',
    secondaryColor: '#4a3228',
    pattern: 'herringbone',
    roughness: 0.5,
    metalness: 0.08,
    tileSizeMeters: 0.8,
    pricePerUnit: 62.0,
    unit: 'sqm',
    description: 'Parisian herringbone parquet in rich smoked walnut.',
  },
  {
    id: 'floor_carrara_marble',
    name: 'Carrara Polished Marble',
    category: 'flooring',
    type: 'procedural',
    color: '#f8fafc',
    secondaryColor: '#64748b',
    pattern: 'marble_tile',
    roughness: 0.15,
    metalness: 0.1,
    tileSizeMeters: 1.0,
    pricePerUnit: 78.0,
    unit: 'sqm',
    description: 'Large-format Italian white marble with soft grey veining.',
  },
  {
    id: 'floor_calacatta_gold',
    name: 'Calacatta Gold Porcelain',
    category: 'flooring',
    type: 'procedural',
    color: '#fbf9f5',
    secondaryColor: '#c8a253',
    pattern: 'calacatta_gold',
    roughness: 0.14,
    metalness: 0.12,
    tileSizeMeters: 1.2,
    pricePerUnit: 86.0,
    unit: 'sqm',
    description: 'Bookmatched luxury white porcelain slab with warm gold & taupe veining.',
  },
  {
    id: 'floor_warm_travertine',
    name: 'Honed Roman Travertine',
    category: 'flooring',
    type: 'procedural',
    color: '#e6ded1',
    secondaryColor: '#cfc4b2',
    pattern: 'ceramic_tile',
    roughness: 0.65,
    metalness: 0.02,
    tileSizeMeters: 0.8,
    pricePerUnit: 48.0,
    unit: 'sqm',
    description: 'Textured natural limestone with honed matte surface.',
  },
  {
    id: 'floor_terrazzo_bath',
    name: 'Venetian Terrazzo Tile',
    category: 'flooring',
    type: 'procedural',
    color: '#ece8e1',
    secondaryColor: '#8d7b68',
    pattern: 'terrazzo',
    roughness: 0.35,
    metalness: 0.05,
    tileSizeMeters: 0.7,
    pricePerUnit: 52.0,
    unit: 'sqm',
    description: 'Modern speckled marble-chip terrazzo porcelain ideal for bathrooms & kitchens.',
  },
  {
    id: 'floor_mosaic_hex',
    name: 'Hexagon Bathroom Mosaic Tile',
    category: 'flooring',
    type: 'procedural',
    color: '#eef2f5',
    secondaryColor: '#94a3b8',
    pattern: 'mosaic_hex',
    roughness: 0.28,
    metalness: 0.06,
    tileSizeMeters: 0.45,
    pricePerUnit: 49.0,
    unit: 'sqm',
    description: 'Crisp matte-satin hexagonal ceramic mosaic tile for wet zones and baths.',
  },
  {
    id: 'floor_light_concrete',
    name: 'Architectural Polished Concrete',
    category: 'flooring',
    type: 'procedural',
    color: '#94a3b8',
    secondaryColor: '#64748b',
    pattern: 'plaster',
    roughness: 0.4,
    metalness: 0.08,
    tileSizeMeters: 1.5,
    pricePerUnit: 32.0,
    unit: 'sqm',
    description: 'Seamless micro-cement screed with subtle aggregate speckling.',
  },
  {
    id: 'floor_slate_tile',
    name: 'Anthracite Slate Tile',
    category: 'flooring',
    type: 'procedural',
    color: '#1e293b',
    secondaryColor: '#0f172a',
    pattern: 'ceramic_tile',
    roughness: 0.7,
    metalness: 0.04,
    tileSizeMeters: 0.6,
    pricePerUnit: 44.0,
    unit: 'sqm',
    description: 'Cleft-face natural slate with dark charcoal grout joints.',
  },
  {
    id: 'floor_warm_carpet',
    name: 'Soft Woven Wool Carpet',
    category: 'flooring',
    type: 'procedural',
    color: '#d8cfc4',
    secondaryColor: '#c4b8aa',
    pattern: 'plaster',
    roughness: 0.96,
    metalness: 0.0,
    tileSizeMeters: 0.6,
    pricePerUnit: 32.0,
    unit: 'sqm',
    description: 'Plush warm oatmeal woven wool carpeting for cozy bedrooms and lounges.',
  },

  // ==========================================
  // CEILING FINISHES (5 Items)
  // ==========================================
  {
    id: 'ceil_matte_white',
    name: 'Matte White Gypsum',
    category: 'ceiling',
    type: 'solid',
    color: '#ffffff',
    roughness: 0.95,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 14.0,
    unit: 'sqm',
    description: 'Smooth seamless drywall with anti-glare flat white coating.',
  },
  {
    id: 'ceil_warm_cream',
    name: 'Warm Alabaster Cream',
    category: 'ceiling',
    type: 'solid',
    color: '#fef3c7',
    roughness: 0.9,
    metalness: 0.0,
    tileSizeMeters: 1.0,
    pricePerUnit: 16.0,
    unit: 'sqm',
    description: 'Soft candlelight cream ceiling reducing contrast glare.',
  },
  {
    id: 'ceil_satin_stretch',
    name: 'Satin Stretch Ceiling (Natyajnoy)',
    category: 'ceiling',
    type: 'solid',
    color: '#f8fafc',
    roughness: 0.28,
    metalness: 0.04,
    tileSizeMeters: 1.0,
    pricePerUnit: 22.0,
    unit: 'sqm',
    description: 'Sleek satin-sheen PVC stretch ceiling reflecting warm ambient chandelier light.',
  },
  {
    id: 'ceil_acoustic_wood',
    name: 'Natural Birch Acoustic Panel',
    category: 'ceiling',
    type: 'procedural',
    color: '#e2cfb4',
    secondaryColor: '#334155',
    pattern: 'acoustic_slats',
    roughness: 0.6,
    metalness: 0.0,
    tileSizeMeters: 0.6,
    pricePerUnit: 58.0,
    unit: 'sqm',
    description: 'Linear timber ceiling panels with integrated sound dampening.',
  },
  {
    id: 'ceil_recessed_concrete',
    name: 'Raw Board-Formed Concrete',
    category: 'ceiling',
    type: 'procedural',
    color: '#cbd5e1',
    secondaryColor: '#94a3b8',
    pattern: 'wood_planks',
    roughness: 0.75,
    metalness: 0.05,
    tileSizeMeters: 1.2,
    pricePerUnit: 28.0,
    unit: 'sqm',
    description: 'Industrial architectural ceiling with authentic wood grain form marks.',
  },
];

export const DEFAULT_WALL_MATERIAL_ID = 'paint_pure_white';
export const DEFAULT_FLOOR_MATERIAL_ID = 'floor_natural_oak';
export const DEFAULT_CEILING_MATERIAL_ID = 'ceil_matte_white';

// Runtime registry synced from Zustand customMaterials (uploaded images + imported CC0 PBR assets)
let runtimeCustomMaterials: MaterialItem[] = [];

export function syncCustomMaterialsRegistry(items: MaterialItem[]): void {
  runtimeCustomMaterials = items;
}

export function getAllMaterials(): MaterialItem[] {
  return [...runtimeCustomMaterials, ...MATERIALS_CATALOG];
}

export function getMaterialById(id?: string): MaterialItem {
  if (!id) return MATERIALS_CATALOG[0];
  const customFound = runtimeCustomMaterials.find((m) => m.id === id);
  if (customFound) return customFound;
  const found = MATERIALS_CATALOG.find((m) => m.id === id);
  return found || MATERIALS_CATALOG[0];
}

export function getMaterialsByCategory(category: MaterialCategory): MaterialItem[] {
  return getAllMaterials().filter((m) => m.category === category);
}
