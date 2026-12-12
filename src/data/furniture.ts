import { CABINETS_CATALOG, CabinetConfig } from './cabinetsCatalog';

export type FurnitureCategory =
  | 'stenkalar'
  | 'shkaflar'
  | 'living'
  | 'bedroom'
  | 'kitchen'
  | 'bathroom'
  | 'lighting'
  | 'curtains'
  | 'decor';

export type FurnitureMountType = 'floor' | 'ceiling' | 'wall';

export type ProceduralModelType =
  // Living Room
  | 'sofa_3seater'
  | 'sofa_l'
  | 'coffee_table'
  | 'tv_console'
  | 'armchair'
  | 'bookshelf'
  | 'fireplace_modern'
  | 'carpet_modern'
  | 'accent_pouf'
  // Bedroom & Office
  | 'bed_queen'
  | 'bed_single'
  | 'nightstand'
  | 'wardrobe'
  | 'wardrobe_sliding'
  | 'dresser_mirror'
  | 'desk'
  // Kitchen & Dining
  | 'kitchen_set'
  | 'kitchen_island'
  | 'fridge'
  | 'stove_hood'
  | 'kitchen_sink'
  | 'dining_set'
  | 'dining_large'
  | 'bar_stool'
  // Bathroom & Sanitary
  | 'vanity_sink'
  | 'shower_cabin'
  | 'bathtub'
  | 'toilet'
  | 'washing_machine'
  | 'towel_warmer'
  // Lighting (Ceiling & Wall & Floor)
  | 'chandelier_ring'
  | 'chandelier_crystal'
  | 'pendant_kitchen'
  | 'ceiling_spot'
  | 'wall_sconce'
  | 'floor_lamp'
  // Curtains & Decor
  | 'curtains_pleated'
  | 'curtain_double'
  | 'potted_plant'
  | 'olive_tree'
  | 'wall_art'
  | 'wall_mirror_round'
  | 'entry_console'
  | 'custom_glb';

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  nameUz?: string;
  nameRu?: string;
  brand?: string;
  category: FurnitureCategory;
  mountType?: FurnitureMountType;
  defaultElevation?: number; // For wall-mounted items (meters above floor)
  dimensions: {
    width: number;  // along X (meters)
    height: number; // along Y (meters)
    depth: number;  // along Z (meters)
  };
  dimensionsLabel?: string;
  price: number; // in USD
  priceUzs?: number;
  defaultColor: string; // hex
  modelType: ProceduralModelType;
  thumbnailUrl?: string;
  description: string;
  cabinetConfig?: CabinetConfig;
}

export const FURNITURE_CATALOG: FurnitureCatalogItem[] = [
  // ==========================================
  // 1. LIVING ROOM / ZAL (9 Items)
  // ==========================================
  {
    id: 'furn_sofa_3seater',
    name: 'Modern 3-Seater Sofa',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 2.2, height: 0.85, depth: 0.95 },
    price: 850,
    defaultColor: '#475569',
    modelType: 'sofa_3seater',
    description: 'Deep-seat contemporary sofa with upholstered fabric cushions and walnut plinth.',
  },
  {
    id: 'furn_sofa_l',
    name: 'Large L-Shaped Sectional Sofa',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 2.85, height: 0.86, depth: 1.85 },
    price: 1480,
    defaultColor: '#dfd8cc',
    modelType: 'sofa_l',
    description: 'Spacious architectural corner L-sofa with chaise lounge, throw pillows, and oak base.',
  },
  {
    id: 'furn_armchair',
    name: 'Nordic Lounge Armchair',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 0.85, height: 0.8, depth: 0.85 },
    price: 390,
    defaultColor: '#d97706',
    modelType: 'armchair',
    description: 'Ergonomic accent lounge chair with soft upholstery and tapered birch legs.',
  },
  {
    id: 'furn_coffee_table',
    name: 'Minimalist Coffee Table',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 1.1, height: 0.42, depth: 0.6 },
    price: 240,
    defaultColor: '#78350f',
    modelType: 'coffee_table',
    description: 'Solid oak & marble coffee table with rounded edges and matte steel legs.',
  },
  {
    id: 'furn_tv_unit',
    name: 'TV Console & 65" OLED TV',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 2.0, height: 1.35, depth: 0.45 },
    price: 1100,
    defaultColor: '#1e293b',
    modelType: 'tv_console',
    description: 'Floating entertainment credenza paired with a slim 65" OLED television.',
  },
  {
    id: 'furn_bookshelf',
    name: 'Architectural Oak Bookshelf',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 1.2, height: 2.1, depth: 0.36 },
    price: 420,
    defaultColor: '#8b5e34',
    modelType: 'bookshelf',
    description: 'Open matte-steel and natural oak shelving unit styled with decor books and vases.',
  },
  {
    id: 'furn_fireplace_modern',
    name: 'Modern Linear Bio-Fireplace',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 1.6, height: 0.95, depth: 0.42 },
    price: 960,
    defaultColor: '#e2dcd2',
    modelType: 'fireplace_modern',
    description: 'Architectural travertine hearth with recessed warm-glow linear flame insert.',
  },
  {
    id: 'furn_carpet_modern',
    name: 'Modern Woven Area Rug',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 2.6, height: 0.02, depth: 1.8 },
    price: 260,
    defaultColor: '#d8cfc2',
    modelType: 'carpet_modern',
    description: 'Low-pile geometric textured wool rug anchoring sofas and dining sets.',
  },
  {
    id: 'furn_accent_pouf',
    name: 'Round Bouclé Ottoman Pouf',
    category: 'living',
    mountType: 'floor',
    dimensions: { width: 0.56, height: 0.42, depth: 0.56 },
    price: 145,
    defaultColor: '#d6c7b2',
    modelType: 'accent_pouf',
    description: 'Soft pleated round ottoman with brushed brass plinth ring.',
  },

  // ==========================================
  // 2. BATHROOM & SANITARY (6 Items)
  // ==========================================
  {
    id: 'furn_vanity_sink',
    name: 'Floating Vanity Sink & LED Mirror',
    category: 'bathroom',
    mountType: 'floor',
    dimensions: { width: 1.1, height: 2.0, depth: 0.52 },
    price: 680,
    defaultColor: '#e5e0d8',
    modelType: 'vanity_sink',
    description: 'Floating cabinet, ceramic basin, brass mixer faucet, and warm backlit LED mirror.',
  },
  {
    id: 'furn_shower_cabin',
    name: 'Frameless Glass Shower Cabin',
    category: 'bathroom',
    mountType: 'floor',
    dimensions: { width: 1.0, height: 2.15, depth: 1.0 },
    price: 790,
    defaultColor: '#cbd5e1',
    modelType: 'shower_cabin',
    description: 'Tempered glass enclosure, honed stone tray, overhead rain shower, and handheld mixer.',
  },
  {
    id: 'furn_bathtub',
    name: 'Freestanding Oval Bathtub',
    category: 'bathroom',
    mountType: 'floor',
    dimensions: { width: 1.7, height: 0.6, depth: 0.8 },
    price: 890,
    defaultColor: '#f8fafc',
    modelType: 'bathtub',
    description: 'Seamless white acrylic freestanding soaking tub with chrome floor-mounted mixer.',
  },
  {
    id: 'furn_toilet',
    name: 'Wall-Hung Modern Toilet',
    category: 'bathroom',
    mountType: 'floor',
    dimensions: { width: 0.42, height: 0.5, depth: 0.6 },
    price: 320,
    defaultColor: '#ffffff',
    modelType: 'toilet',
    description: 'Compact rimless wall-mounted toilet bowl with concealed cistern push plate.',
  },
  {
    id: 'furn_washing_machine',
    name: 'Front-Load Washing Machine',
    category: 'bathroom',
    mountType: 'floor',
    dimensions: { width: 0.6, height: 0.85, depth: 0.6 },
    price: 540,
    defaultColor: '#f8fafc',
    modelType: 'washing_machine',
    description: 'Modern inverter washing machine with tinted glass drum door and LED control panel.',
  },
  {
    id: 'furn_towel_warmer',
    name: 'Heated Chrome Towel Warmer',
    category: 'bathroom',
    mountType: 'wall',
    defaultElevation: 1.25,
    dimensions: { width: 0.55, height: 0.95, depth: 0.12 },
    price: 210,
    defaultColor: '#e2e8f0',
    modelType: 'towel_warmer',
    description: 'Wall-mounted stainless ladder towel rail with folded spa cotton towel.',
  },

  // ==========================================
  // 3. LIGHTING & CHANDELIERS (6 Items)
  // ==========================================
  {
    id: 'furn_chandelier_ring',
    name: 'Modern Gold LED Ring Chandelier',
    category: 'lighting',
    mountType: 'ceiling',
    dimensions: { width: 0.85, height: 0.55, depth: 0.85 },
    price: 460,
    defaultColor: '#d4af37',
    modelType: 'chandelier_ring',
    description: 'Dual suspended brushed-gold architectural LED halo rings casting warm 3000K light.',
  },
  {
    id: 'furn_chandelier_crystal',
    name: 'Luxury Brass & Crystal Chandelier',
    category: 'lighting',
    mountType: 'ceiling',
    dimensions: { width: 0.9, height: 0.72, depth: 0.9 },
    price: 780,
    defaultColor: '#e5c158',
    modelType: 'chandelier_crystal',
    description: 'Multi-tier grand reception chandelier with faceted crystal prisms and brass rings.',
  },
  {
    id: 'furn_pendant_kitchen',
    name: '3-Drop Kitchen Linear Pendant',
    category: 'lighting',
    mountType: 'ceiling',
    dimensions: { width: 1.2, height: 0.65, depth: 0.22 },
    price: 290,
    defaultColor: '#1e293b',
    modelType: 'pendant_kitchen',
    description: 'Three modern matte-black & frosted glass globes suspended over kitchen islands.',
  },
  {
    id: 'furn_ceiling_spot',
    name: 'Recessed Architectural Ceiling Spot',
    category: 'lighting',
    mountType: 'ceiling',
    dimensions: { width: 0.18, height: 0.1, depth: 0.18 },
    price: 45,
    defaultColor: '#1e293b',
    modelType: 'ceiling_spot',
    description: 'Minimalist anti-glare cylindrical downlight with warm architectural beam.',
  },
  {
    id: 'furn_wall_sconce',
    name: 'Modern Brass Wall Sconce',
    category: 'lighting',
    mountType: 'wall',
    defaultElevation: 1.65,
    dimensions: { width: 0.18, height: 0.42, depth: 0.18 },
    price: 135,
    defaultColor: '#d4af37',
    modelType: 'wall_sconce',
    description: 'Warm opal-glass globe wall sconce on brushed brass vertical backplate.',
  },
  {
    id: 'furn_floor_lamp',
    name: 'Arc Floor Lamp',
    category: 'lighting',
    mountType: 'floor',
    dimensions: { width: 0.5, height: 1.75, depth: 0.5 },
    price: 195,
    defaultColor: '#cbd5e1',
    modelType: 'floor_lamp',
    description: 'Slender arch floor lamp with weighted marble base and warm glowing dome diffuser.',
  },

  // ==========================================
  // 4. KITCHEN & DINING (8 Items)
  // ==========================================
  {
    id: 'furn_kitchen_set',
    name: 'Full Modular Kitchen Set',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 2.8, height: 2.25, depth: 0.65 },
    price: 2200,
    defaultColor: '#e7e2da',
    modelType: 'kitchen_set',
    description: 'Lower & upper cabinetry with quartz countertop, marble backsplash, and under-cabinet LED.',
  },
  {
    id: 'furn_kitchen_island',
    name: 'Kitchen Island + Bar Stools',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 1.9, height: 0.92, depth: 0.95 },
    price: 1450,
    defaultColor: '#1e293b',
    modelType: 'kitchen_island',
    description: 'Waterfall quartz kitchen island paired with two upholstered designer bar stools.',
  },
  {
    id: 'furn_fridge',
    name: 'French Double-Door Refrigerator',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 0.9, height: 1.88, depth: 0.72 },
    price: 1180,
    defaultColor: '#94a3b8',
    modelType: 'fridge',
    description: 'Brushed inox side-by-side refrigerator with water dispenser and recessed handles.',
  },
  {
    id: 'furn_stove_hood',
    name: 'Cooktop, Oven & Range Hood',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 0.8, height: 2.15, depth: 0.65 },
    price: 860,
    defaultColor: '#1e293b',
    modelType: 'stove_hood',
    description: 'Built-in induction/gas hob, glass convection oven, and stainless chimney extractor hood.',
  },
  {
    id: 'furn_kitchen_sink',
    name: 'Kitchen Sink Base Cabinet',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 1.0, height: 0.92, depth: 0.62 },
    price: 490,
    defaultColor: '#e2dcd3',
    modelType: 'kitchen_sink',
    description: 'Granite-top base unit with deep undermount stainless basin and pull-out gooseneck tap.',
  },
  {
    id: 'furn_dining_set',
    name: 'Dining Table & 4 Chairs',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 1.6, height: 0.78, depth: 0.95 },
    price: 720,
    defaultColor: '#92400e',
    modelType: 'dining_set',
    description: 'Rectangular hardwood dining table with 4 curved architectural dining chairs.',
  },
  {
    id: 'furn_dining_large',
    name: 'Family 6-Seat Dining Table',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 2.2, height: 0.78, depth: 1.05 },
    price: 1150,
    defaultColor: '#7c4a25',
    modelType: 'dining_large',
    description: 'Generous solid walnut reception dining table with 6 upholstered chairs.',
  },
  {
    id: 'furn_bar_stool',
    name: 'Modern Counter Bar Stool',
    category: 'kitchen',
    mountType: 'floor',
    dimensions: { width: 0.46, height: 0.96, depth: 0.46 },
    price: 165,
    defaultColor: '#9a6b4c',
    modelType: 'bar_stool',
    description: 'Slim black steel bar stool with curved cognac leather seat and footrest.',
  },

  // ==========================================
  // 5. BEDROOM & HOME OFFICE (7 Items)
  // ==========================================
  {
    id: 'furn_bed_queen',
    name: 'Queen Bed with Headboard',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 1.7, height: 1.1, depth: 2.1 },
    price: 1250,
    defaultColor: '#f1f5f9',
    modelType: 'bed_queen',
    description: 'Platform queen bed featuring upholstered headboard, dual pillows, and folded duvet.',
  },
  {
    id: 'furn_bed_single',
    name: 'Kids / Single Upholstered Bed',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 1.05, height: 0.98, depth: 2.0 },
    price: 680,
    defaultColor: '#dbeafe',
    modelType: 'bed_single',
    description: 'Cozy single bedroom or kids platform bed with soft headboard and layered bedding.',
  },
  {
    id: 'furn_nightstand',
    name: 'Floating Bedside Nightstand',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 0.5, height: 0.5, depth: 0.4 },
    price: 160,
    defaultColor: '#451a03',
    modelType: 'nightstand',
    description: 'Minimalist dual-drawer nightstand with brass handles and warm bedside lamp.',
  },
  {
    id: 'furn_wardrobe',
    name: 'Modular 3-Door Wardrobe',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 1.8, height: 2.3, depth: 0.6 },
    price: 980,
    defaultColor: '#e2e8f0',
    modelType: 'wardrobe',
    description: 'Full-height Scandinavian wardrobe with flush soft-close doors and matte handles.',
  },
  {
    id: 'furn_wardrobe_sliding',
    name: 'Mirrored Sliding Shkaf-Kupe',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 2.2, height: 2.4, depth: 0.65 },
    price: 1320,
    defaultColor: '#d8d2c8',
    modelType: 'wardrobe_sliding',
    description: 'Full-height sliding-door wardrobe with bronze aluminum frame and full mirror panel.',
  },
  {
    id: 'furn_dresser_mirror',
    name: 'Vanity Dresser & Round Mirror',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 1.2, height: 1.75, depth: 0.46 },
    price: 540,
    defaultColor: '#e8e2d8',
    modelType: 'dresser_mirror',
    description: 'Fluted bedroom dressing table with backlit round vanity mirror and velvet stool.',
  },
  {
    id: 'furn_desk_office',
    name: 'Executive Study Desk & Chair',
    category: 'bedroom',
    mountType: 'floor',
    dimensions: { width: 1.4, height: 0.75, depth: 0.7 },
    price: 450,
    defaultColor: '#334155',
    modelType: 'desk',
    description: 'Contemporary writing & computer desk with oak top, drawer unit, and ergonomic chair.',
  },

  // ==========================================
  // 6. CURTAINS & DECOR (6 Items)
  // ==========================================
  {
    id: 'furn_curtains_pleated',
    name: 'Floor-to-Ceiling Pleated Curtains',
    category: 'curtains',
    mountType: 'floor',
    dimensions: { width: 1.8, height: 2.6, depth: 0.15 },
    price: 280,
    defaultColor: '#fef3c7',
    modelType: 'curtains_pleated',
    description: 'Floor-length pinch-pleat linen drapes mounted on a satin brass ceiling rail.',
  },
  {
    id: 'furn_curtain_double',
    name: 'Double-Layer Curtain + Sheer Tulle',
    category: 'curtains',
    mountType: 'floor',
    dimensions: { width: 2.2, height: 2.65, depth: 0.22 },
    price: 380,
    defaultColor: '#c9bfb2',
    modelType: 'curtain_double',
    description: 'Luxury dual-track blackout velvet drapes framing translucent white voile sheer tulle.',
  },
  {
    id: 'furn_potted_plant',
    name: 'Monstera in Ceramic Pot',
    category: 'decor',
    mountType: 'floor',
    dimensions: { width: 0.6, height: 1.1, depth: 0.6 },
    price: 85,
    defaultColor: '#15803d',
    modelType: 'potted_plant',
    description: 'Lush tropical Monstera Deliciosa plant in a fluted terracotta ceramic pot.',
  },
  {
    id: 'furn_olive_tree',
    name: 'Tall Indoor Olive Tree',
    category: 'decor',
    mountType: 'floor',
    dimensions: { width: 0.75, height: 1.85, depth: 0.75 },
    price: 165,
    defaultColor: '#4f7350',
    modelType: 'olive_tree',
    description: 'Sculptural Mediterranean olive tree in a minimalist honed limestone planter.',
  },
  {
    id: 'furn_wall_art',
    name: 'Framed Abstract Wall Art',
    category: 'decor',
    mountType: 'wall',
    defaultElevation: 1.1,
    dimensions: { width: 1.0, height: 0.85, depth: 0.06 },
    price: 140,
    defaultColor: '#d6c7b2',
    modelType: 'wall_art',
    description: 'Gallery-framed minimalist textured canvas artwork in a slim walnut & brass frame.',
  },
  {
    id: 'furn_wall_mirror_round',
    name: 'Brushed Brass Round Wall Mirror',
    category: 'decor',
    mountType: 'wall',
    defaultElevation: 1.45,
    dimensions: { width: 0.85, height: 0.85, depth: 0.05 },
    price: 175,
    defaultColor: '#d4af37',
    modelType: 'wall_mirror_round',
    description: 'Architectural 85cm circular mirror with slim satin-brass perimeter bezel.',
  },
  {
    id: 'furn_entry_console',
    name: 'Hallway Console & Shoe Bench',
    category: 'decor',
    mountType: 'floor',
    dimensions: { width: 1.25, height: 0.82, depth: 0.38 },
    price: 360,
    defaultColor: '#8d6e63',
    modelType: 'entry_console',
    description: 'Slim entryway oak console with ceramic vase, wall hooks, and lower shoe rack.',
  },
  // Stage 19: 26 Real Uzbekistan Shkaflar + 26 Real Uzbekistan Stenkalar
  ...CABINETS_CATALOG,
];

// Keep 100% backward compatibility with all earlier saved project IDs
const FURNITURE_CATALOG_ALIASES: Record<string, string> = {
  furn_curtain: 'furn_curtains_pleated',
  furn_plant: 'furn_potted_plant',
  furn_tv_console: 'furn_tv_unit',
  furn_desk: 'furn_desk_office',
  furn_armchair_lounge: 'furn_armchair',
};

export function getFurnitureCatalogItem(catalogId: string): FurnitureCatalogItem {
  const resolvedId = FURNITURE_CATALOG_ALIASES[catalogId] || catalogId;
  const found = FURNITURE_CATALOG.find((item) => item.id === resolvedId);
  return (
    found || {
      id: catalogId,
      name: 'Custom 3D Model',
      category: 'decor',
      mountType: 'floor',
      dimensions: { width: 1.0, height: 1.0, depth: 1.0 },
      price: 100,
      defaultColor: '#64748b',
      modelType: 'custom_glb',
      description: 'Custom imported 3D asset.',
    }
  );
}

export function getFurnitureByCategory(category: FurnitureCategory | 'all'): FurnitureCatalogItem[] {
  if (category === 'all') return FURNITURE_CATALOG;
  return FURNITURE_CATALOG.filter((item) => item.category === category);
}
