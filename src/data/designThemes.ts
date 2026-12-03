import { LightingPreset } from '@/types/floorplan';
import { generateRoomPreviewDataUrl } from '@/lib/roomPreviewSvg';

export type RoomFilterCategory = 'all' | 'living' | 'bedroom' | 'kitchen' | 'bathroom';

export interface DesignStyleItem {
  id: string;
  nameUz: string;
  nameRu: string;
  shortDescUz: string;
  shortDescRu: string;
  roomTags: RoomFilterCategory[];
  swatches: [string, string, string]; // wall, floor, accent preview
  wallMaterialId: string;
  floorMaterialId: string;
  ceilingMaterialId: string;
  upholsteryTint: string;
  timeOfDay: number;
  lightingPreset: LightingPreset;
  aiPromptDetail: string;
  aiShortTag: string;
}

export interface ColorPaletteItem {
  id: string;
  nameUz: string;
  nameRu: string;
  isSurprise?: boolean;
  colors: [string, string, string, string, string]; // 5-color scheme bar
  wallMaterialId: string;
  floorMaterialId: string;
  ceilingMaterialId: string;
  upholsteryColor: string;
  accentColor: string;
}

export const DESIGN_STYLES: DesignStyleItem[] = [
  {
    id: 'modern',
    nameUz: 'Zamonaviy (Modern)',
    nameRu: 'Современный (Modern)',
    shortDescUz: 'Toza chiziqlar, iliq eman va zamonaviy mat yuzalar',
    shortDescRu: 'Чистые линии, теплый дуб и современные матовые поверхности',
    roomTags: ['all', 'living', 'bedroom', 'kitchen', 'bathroom'],
    swatches: ['#f8fafc', '#d4b996', '#334155'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#475569',
    timeOfDay: 14.0,
    lightingPreset: 'day',
    aiPromptDetail:
      'Modern contemporary residential architecture: crisp clean wall surfaces, brushed wide-plank natural oak flooring, sleek low-profile designer furniture, matte black and brushed steel accents, balanced daylight and refined recessed architectural lighting.',
    aiShortTag: 'modern luxury residential interior, crisp clean walls, natural oak parquet, sleek contemporary furniture',
  },
  {
    id: 'scandinavian',
    nameUz: 'Skandinaviya',
    nameRu: 'Скандинавский',
    shortDescUz: 'Qor-oq devorlar, och qayin pol va yorug‘lik',
    shortDescRu: 'Белоснежные стены, светлое дерево и воздушность',
    roomTags: ['all', 'living', 'bedroom', 'kitchen'],
    swatches: ['#ffffff', '#e3cfb4', '#a3b18a'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#e7e2d8',
    timeOfDay: 12.5,
    lightingPreset: 'day',
    aiPromptDetail:
      'Scandinavian Nordic bright minimalism: crisp alabaster matte white walls, pale natural birch and light oak flooring, airy sheer white linen curtains diffusing natural sunlight, cozy woven wool rugs, light oak furniture with soft rounded edges, and lush indoor greenery.',
    aiShortTag: 'bright Scandinavian interior, crisp matte white walls, pale oak wood floor, sheer linen curtains, airy plants',
  },
  {
    id: 'japandi',
    nameUz: 'Japandi',
    nameRu: 'Джапанди (Japandi)',
    shortDescUz: 'Yapon xotirjamligi va tabiiy zig‘ir-yog‘och uyg‘unligi',
    shortDescRu: 'Японское спокойствие, лен и натуральное дерево',
    roomTags: ['all', 'living', 'bedroom', 'bathroom'],
    swatches: ['#e5ded1', '#c7aa82', '#5c4033'],
    wallMaterialId: 'wp_linen_beige',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryTint: '#d8cfc4',
    timeOfDay: 17.5,
    lightingPreset: 'sunset',
    aiPromptDetail:
      'Japandi organic zen interior: textured warm beige linen limewash walls, warm natural oak planks and subtle acoustic wood slats, low sculptural timber furniture, tactile wabi-sabi ceramics, woven tatami-inspired wool rugs, and tranquil soft afternoon light.',
    aiShortTag: 'Japandi wabi-sabi interior, warm beige linen plaster, natural oak wood, low sculptural furniture, zen lighting',
  },
  {
    id: 'warm_minimalism',
    nameUz: 'Issiq Minimalizm',
    nameRu: 'Теплый Минимализм',
    shortDescUz: 'Iliq qaymoqrang devorlar va yumshoq bukle mebel',
    shortDescRu: 'Теплый грейж, светлый паркет и букле',
    roomTags: ['all', 'living', 'bedroom', 'kitchen', 'bathroom'],
    swatches: ['#e2dcd5', '#d4b996', '#8d7b68'],
    wallMaterialId: 'paint_warm_greige',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryTint: '#e7e2d8',
    timeOfDay: 18.25,
    lightingPreset: 'sunset',
    aiPromptDetail:
      'Warm Minimalism (Architectural Digest style): soft warm cream and architectural greige limewash walls, natural brushed light Scandinavian oak wide-plank parquet, tactile ivory bouclé upholstery, honed travertine tables, warm walnut accents, and golden-hour elegance.',
    aiShortTag: 'warm minimalism, cream limewash walls, light oak parquet, ivory boucle furniture, honed travertine',
  },
  {
    id: 'dubai_luxury',
    nameUz: 'Hashamatli Dubai',
    nameRu: 'Дубайская Роскошь',
    shortDescUz: 'Rim travertini, marmar va oltin-yong‘oq jilosi',
    shortDescRu: 'Травертин, мрамор, орех и золотой декор',
    roomTags: ['all', 'living', 'bedroom', 'kitchen', 'bathroom'],
    swatches: ['#cbd5e1', '#e6ded1', '#b48a4e'],
    wallMaterialId: 'wp_venetian_plaster',
    floorMaterialId: 'floor_warm_travertine',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#dfd6c7',
    timeOfDay: 19.25,
    lightingPreset: 'sunset',
    aiPromptDetail:
      'Dubai ultra-luxury penthouse interior: honed Roman travertine and Calacatta marble flooring with crisp reflections, Venetian plaster and fluted walnut wood-slat accent walls, brushed champagne-brass trim, plush ivory velvet/bouclé seating, halo chandeliers, and warm 3000K architectural coves.',
    aiShortTag: 'Dubai ultra-luxury interior, Roman travertine marble floor, walnut wood slats, brushed brass trim, warm gold glow',
  },
  {
    id: 'minimalist',
    nameUz: 'Minimalist',
    nameRu: 'Минимализм',
    shortDescUz: 'Sodda geometriya, silliq beton va ochiq kenglik',
    shortDescRu: 'Чистая геометрия, микроцемент и простор',
    roomTags: ['all', 'living', 'kitchen', 'bathroom'],
    swatches: ['#f1f5f9', '#94a3b8', '#1e293b'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_light_concrete',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#cbd5e1',
    timeOfDay: 13.5,
    lightingPreset: 'day',
    aiPromptDetail:
      'Architectural Minimalist gallery interior: pure seamless matte white walls, honed architectural microcement concrete flooring, concealed handleless cabinetry, uncluttered sculptural silhouettes, crisp shadow lines, and museum-grade natural light.',
    aiShortTag: 'architectural minimalist interior, seamless pure white walls, polished concrete floor, uncluttered modern luxury',
  },
  {
    id: 'contemporary',
    nameUz: 'Kontemporari',
    nameRu: 'Контемпорари',
    shortDescUz: 'Marmar pol, yumshoq kulrang va hashamatli kontrast',
    shortDescRu: 'Мраморный пол, мягкий серый и контраст',
    roomTags: ['all', 'living', 'kitchen', 'bathroom'],
    swatches: ['#e2e8f0', '#f8fafc', '#334155'],
    wallMaterialId: 'wp_venetian_plaster',
    floorMaterialId: 'floor_carrara_marble',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#64748b',
    timeOfDay: 15.0,
    lightingPreset: 'day',
    aiPromptDetail:
      'Refined Contemporary designer residence: Italian Venetian grey plaster walls, polished Carrara marble floors with subtle veining, plush tailored charcoal and taupe seating, brushed bronze lighting, and sleek modern art.',
    aiShortTag: 'contemporary designer interior, Venetian plaster walls, Carrara marble floor, tailored taupe and charcoal sofa',
  },
  {
    id: 'mid_century',
    nameUz: 'Mid-Century Modern',
    nameRu: 'Мид-Сенчури Модерн',
    shortDescUz: 'Yong‘oq parket, terrakota va retro-zamonaviy ruh',
    shortDescRu: 'Ореховый паркет, терракота и уютное ретро',
    roomTags: ['all', 'living', 'bedroom'],
    swatches: ['#e5ded1', '#5c4033', '#c27156'],
    wallMaterialId: 'paint_warm_greige',
    floorMaterialId: 'floor_walnut_herringbone',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryTint: '#c27156',
    timeOfDay: 18.0,
    lightingPreset: 'sunset',
    aiPromptDetail:
      'Mid-Century Modern architectural residence: warm cream plaster walls, rich smoked walnut herringbone parquet, tapered walnut furniture legs, warm terracotta and mustard velvet accent chairs, sculptural brass globe lighting, and lush Monstera plants.',
    aiShortTag: 'Mid-Century Modern interior, smoked walnut herringbone floor, terracotta velvet accents, warm cream walls, brass lamps',
  },
  {
    id: 'modern_loft',
    nameUz: 'Zamonaviy Loft',
    nameRu: 'Современный Лофт',
    shortDescUz: 'G‘ishtli devor, dudlangan yong‘oq va oqshom chiroqlari',
    shortDescRu: 'Кирпичная кладка, темный орех и вечерний свет',
    roomTags: ['all', 'living', 'bedroom', 'kitchen'],
    swatches: ['#9a3412', '#5c4033', '#1e293b'],
    wallMaterialId: 'wp_exposed_brick',
    floorMaterialId: 'floor_walnut_herringbone',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#334155',
    timeOfDay: 21.5,
    lightingPreset: 'night',
    aiPromptDetail:
      'Modern Dark Architectural Loft: warm exposed brickwork and architectural charcoal matte walls, smoked dark walnut herringbone parquet, cognac leather and charcoal bouclé upholstery, matte black steel framing, and dramatic warm 3000K evening pools of light.',
    aiShortTag: 'modern dark luxury loft, exposed brick and charcoal plaster, smoked walnut herringbone parquet, warm night lighting',
  },
  {
    id: 'neoclassic',
    nameUz: 'Neoklassika',
    nameRu: 'Неоклассика',
    shortDescUz: 'Nafis marmar, och chiziqli gulqog‘oz va klassik zeb',
    shortDescRu: 'Элегантный мрамор, светлые полосы и классика',
    roomTags: ['all', 'living', 'bedroom', 'bathroom'],
    swatches: ['#f4f4f5', '#f8fafc', '#b48a4e'],
    wallMaterialId: 'wp_vertical_stripes',
    floorMaterialId: 'floor_carrara_marble',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#e5ded1',
    timeOfDay: 16.5,
    lightingPreset: 'day',
    aiPromptDetail:
      'Timeless Neoclassical luxury apartment: soft pearl-white paneled walls with delicate moldings, polished Italian Carrara marble flooring, tufted cream upholstered furniture, champagne-gold hardware, flowing floor-to-ceiling silk-linen drapes, and elegant halo chandeliers.',
    aiShortTag: 'neoclassical luxury apartment, paneled pearl white walls, Carrara marble floor, gold accents, tufted cream furniture',
  },
  {
    id: 'coastal',
    nameUz: 'Sohil (Coastal)',
    nameRu: 'Прибрежный (Coastal)',
    shortDescUz: 'Dengiz havosi, moviy-oq ranglar va yengil zig‘ir',
    shortDescRu: 'Морская свежесть, белый и мягкий голубой',
    roomTags: ['all', 'living', 'bedroom', 'bathroom'],
    swatches: ['#f8fafc', '#d4b996', '#3b82f6'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryTint: '#7fb3d5',
    timeOfDay: 13.0,
    lightingPreset: 'day',
    aiPromptDetail:
      'Breezy Luxury Coastal Villa interior: sunlit crisp white walls, sun-bleached light oak wood flooring, soft ocean-blue and ivory linen upholstery, woven rattan and natural jute rug textures, billowing sheer curtains, and bright coastal daylight.',
    aiShortTag: 'luxury coastal villa interior, sunlit white walls, bleached oak floor, ocean blue and white linen, airy daylight',
  },
  {
    id: 'bohemian',
    nameUz: 'Bohemian (Boho)',
    nameRu: 'Бохо (Bohemian)',
    shortDescUz: 'Tabiiy yashil, yumshoq gilam va issiq tabiiy tekstura',
    shortDescRu: 'Природный шалфей, мягкие ковры и уютный бохо',
    roomTags: ['all', 'living', 'bedroom'],
    swatches: ['#ccd5ae', '#d8cfc4', '#c27156'],
    wallMaterialId: 'wp_sage_botanical',
    floorMaterialId: 'floor_warm_carpet',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryTint: '#c27156',
    timeOfDay: 17.75,
    lightingPreset: 'sunset',
    aiPromptDetail:
      'Curated Organic Bohemian Chic interior: soft sage botanical textured walls, warm layered woven wool rugs over oak floors, terracotta and oatmeal linen cushions, abundant lush potted plants, handcrafted ceramic vases, and warm golden sunset light.',
    aiShortTag: 'organic bohemian chic interior, soft sage walls, warm woven wool rugs, terracotta pillows, abundant indoor plants',
  },
];

export const COLOR_PALETTES: ColorPaletteItem[] = [
  {
    id: 'surprise_me',
    nameUz: 'Tasodifiy (Surprise Me)',
    nameRu: 'Случайная (Surprise Me)',
    isSurprise: true,
    colors: ['#F59E0B', '#EC4899', '#8B5CF6', '#06B6D4', '#10B981'],
    wallMaterialId: 'paint_warm_greige',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#e7e2d8',
    accentColor: '#c27156',
  },
  {
    id: 'warm_minimal',
    nameUz: 'Warm Minimal',
    nameRu: 'Теплый Минимал',
    colors: ['#F5F0E8', '#E2DCD5', '#D4B996', '#8D7B68', '#3B2F2F'],
    wallMaterialId: 'paint_warm_greige',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryColor: '#e7e2d8',
    accentColor: '#8d7b68',
  },
  {
    id: 'terracotta',
    nameUz: 'Terrakota',
    nameRu: 'Терракота',
    colors: ['#FAF3EB', '#E5D3C0', '#C27156', '#8F4A35', '#3E2723'],
    wallMaterialId: 'wp_linen_beige',
    floorMaterialId: 'floor_warm_travertine',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryColor: '#c27156',
    accentColor: '#8f4a35',
  },
  {
    id: 'blush',
    nameUz: 'Blush (Nafis Pushti)',
    nameRu: 'Блаш (Пудровый)',
    colors: ['#FDF7F6', '#F2D7D5', '#D9A7A0', '#A47571', '#4A3B3B'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#d9a7a0',
    accentColor: '#a47571',
  },
  {
    id: 'nature_sage',
    nameUz: 'Tabiat / Mavrak (Sage)',
    nameRu: 'Природа / Шалфей',
    colors: ['#F4F6F1', '#D6DEC8', '#A3B18A', '#588157', '#344E41'],
    wallMaterialId: 'paint_soft_sage',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#a3b18a',
    accentColor: '#588157',
  },
  {
    id: 'neutral',
    nameUz: 'Neytral Kulrang',
    nameRu: 'Нейтральный',
    colors: ['#F8FAFC', '#E2E8F0', '#94A3B8', '#475569', '#1E293B'],
    wallMaterialId: 'wp_venetian_plaster',
    floorMaterialId: 'floor_light_concrete',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#64748b',
    accentColor: '#334155',
  },
  {
    id: 'coastal',
    nameUz: 'Sohil (Coastal Blue)',
    nameRu: 'Побережье (Голубой)',
    colors: ['#F7FBFC', '#DCEEF5', '#7FB3D5', '#2E6F95', '#1B3B5A'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_natural_oak',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#7fb3d5',
    accentColor: '#2e6f95',
  },
  {
    id: 'forest',
    nameUz: 'O‘rmon Yashili (Forest)',
    nameRu: 'Лесной Зеленый',
    colors: ['#F2F4F1', '#C8D3C5', '#4F6D54', '#2D4739', '#1A2E25'],
    wallMaterialId: 'wp_sage_botanical',
    floorMaterialId: 'floor_walnut_herringbone',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#2d4739',
    accentColor: '#4f6d54',
  },
  {
    id: 'modern_charcoal',
    nameUz: 'Zamonaviy Grafit',
    nameRu: 'Графит и Антрацит',
    colors: ['#E5E7EB', '#9CA3AF', '#4B5563', '#1F2937', '#111827'],
    wallMaterialId: 'paint_charcoal_matte',
    floorMaterialId: 'floor_slate_tile',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#374151',
    accentColor: '#1f2937',
  },
  {
    id: 'navy',
    nameUz: 'Tungi Moviy (Navy)',
    nameRu: 'Глубокий Синий (Navy)',
    colors: ['#F8FAFC', '#CBD5E1', '#3B5998', '#1E3A5F', '#0F172A'],
    wallMaterialId: 'paint_midnight_navy',
    floorMaterialId: 'floor_carrara_marble',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#1e3a5f',
    accentColor: '#3b5998',
  },
  {
    id: 'lavender',
    nameUz: 'Lavanda (Lavender)',
    nameRu: 'Лаванда',
    colors: ['#F8F7FC', '#E4DFF2', '#B8A9D9', '#7E6BA6', '#3F3356'],
    wallMaterialId: 'paint_pure_white',
    floorMaterialId: 'floor_warm_carpet',
    ceilingMaterialId: 'ceil_matte_white',
    upholsteryColor: '#b8a9d9',
    accentColor: '#7e6ba6',
  },
  {
    id: 'sand_travertine',
    nameUz: 'Qum va Travertin',
    nameRu: 'Песок и Травертин',
    colors: ['#FAF6F0', '#E8DEC8', '#D2BFA0', '#A8906E', '#5C4B37'],
    wallMaterialId: 'wp_linen_beige',
    floorMaterialId: 'floor_warm_travertine',
    ceilingMaterialId: 'ceil_warm_cream',
    upholsteryColor: '#d2bfa0',
    accentColor: '#a8906e',
  },
];

export function getDesignStyleById(id: string): DesignStyleItem {
  // Backward compatibility alias for older preset key 'scandi_bright'
  const normalized = id === 'scandi_bright' ? 'scandinavian' : id;
  return DESIGN_STYLES.find((s) => s.id === normalized) || DESIGN_STYLES[3]; // warm_minimalism default
}

export function getColorPaletteById(id: string): ColorPaletteItem {
  return COLOR_PALETTES.find((p) => p.id === id) || COLOR_PALETTES[1]; // warm_minimal default
}

export function getRandomColorPalette(excludeId?: string): ColorPaletteItem {
  const concrete = COLOR_PALETTES.filter((p) => !p.isSurprise && p.id !== excludeId);
  const pool = concrete.length > 0 ? concrete : COLOR_PALETTES.filter((p) => !p.isSurprise);
  return pool[Math.floor(Math.random() * pool.length)] || COLOR_PALETTES[1];
}

const stylePreviewCache = new Map<string, string>();
const palettePreviewCache = new Map<string, string>();

export function getStyleRoomPreview(style: DesignStyleItem): string {
  const cached = stylePreviewCache.get(style.id);
  if (cached) return cached;

  const [wall, floor, accent] = style.swatches;
  const url = generateRoomPreviewDataUrl({
    wall,
    accentWall: style.id === 'modern_loft' ? '#9a3412' : wall,
    floor,
    ceiling: style.ceilingMaterialId === 'ceil_warm_cream' ? '#faf5ee' : '#ffffff',
    sofa: style.upholsteryTint,
    accent,
    isDarkMood: style.lightingPreset === 'night',
    isMarbleFloor:
      style.floorMaterialId === 'floor_carrara_marble' ||
      style.floorMaterialId === 'floor_warm_travertine',
    hasBrickAccent: style.wallMaterialId === 'wp_exposed_brick',
  });
  stylePreviewCache.set(style.id, url);
  return url;
}

export function getPaletteRoomPreview(palette: ColorPaletteItem): string {
  const cached = palettePreviewCache.get(palette.id);
  if (cached) return cached;

  // colors: [Wall/Ceiling light, Soft secondary, Accent/Primary, Deep tone, Dark contrast]
  const [c0, c1, c2, c3, c4] = palette.colors;
  const isDarkPalette = palette.id === 'modern_charcoal' || palette.id === 'navy';
  const url = generateRoomPreviewDataUrl({
    wall: isDarkPalette ? c1 : c0,
    accentWall: isDarkPalette ? c3 : c1,
    floor: palette.floorMaterialId === 'floor_carrara_marble' ? '#f1f5f9' : c2,
    ceiling: '#ffffff',
    sofa: palette.upholsteryColor || c3,
    accent: palette.accentColor || c4,
    isDarkMood: isDarkPalette,
    isMarbleFloor:
      palette.floorMaterialId === 'floor_carrara_marble' ||
      palette.floorMaterialId === 'floor_warm_travertine',
  });
  palettePreviewCache.set(palette.id, url);
  return url;
}
