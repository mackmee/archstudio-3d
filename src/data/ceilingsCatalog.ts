// Stage 20: Independent Per-Room Sculpted 3D Ceiling Catalog (36 Models across 6 Categories)
// Real Uzbekistan market pricing (UZS/m²) + structural metadata for SRN 4.02.15 Ceiling Smeta

export type CeilingCategory =
  | 'gypsum_3d'
  | 'figure_classic'
  | 'track_linear'
  | 'stretch_pvc'
  | 'photoprint_sky'
  | 'slats_wet';

export type CeilingLedColor = 'warm' | 'neutral' | 'cool_blue' | 'ice_white' | 'off';

export type CeilingSmetaSystem =
  | 'gkl_flat'
  | 'gkl_multilevel'
  | 'gkl_figure'
  | 'gklv_wet'
  | 'stretch_pvc'
  | 'stretch_eurokraab'
  | 'stretch_photoprint'
  | 'stretch_starry'
  | 'wood_slats'
  | 'aluminum_slats';

export type CeilingGeometryKind =
  | 'gyp_cascade_2level'
  | 'gyp_geo_4zone'
  | 'gyp_circle_cascade'
  | 'gyp_coffered_grid'
  | 'gyp_wave_curve'
  | 'gyp_floating_perimeter'
  | 'gyp_spiral_3d'
  | 'gyp_labyrinth_rhombus'
  | 'classic_baroque_gold'
  | 'classic_black_gold_frame'
  | 'fig_3d_square'
  | 'fig_3d_flower'
  | 'fig_3d_star'
  | 'fig_3d_dome'
  | 'classic_neoclassic_baget'
  | 'eurokraab_shadow'
  | 'magnetic_track_u'
  | 'magnetic_track_parallel'
  | 'linear_intersect'
  | 'linear_double_square'
  | 'linear_nested_frames'
  | 'translucent_glow'
  | 'stretch_matte_white'
  | 'stretch_satin_cream'
  | 'stretch_gloss_white'
  | 'stretch_anthracite'
  | 'stretch_perforated'
  | 'photo_starry_galaxy'
  | 'photo_oriental_dome'
  | 'photo_sky_palms'
  | 'photo_kids_forest'
  | 'photo_blue_floral'
  | 'photo_pink_lotus'
  | 'slat_wood_led'
  | 'wet_gklv_spots'
  | 'slat_aluminum';

export interface CeilingCatalogItem {
  id: string;
  nameUz: string;
  nameRu: string;
  subtitleUz: string;
  subtitleRu: string;
  category: CeilingCategory;
  geometryKind: CeilingGeometryKind;
  smetaSystem: CeilingSmetaSystem;
  priceUzsPerSqm: number;
  baseColor: string;
  roughness: number;
  metalness: number;
  dropCm: number;
  hasLedCove: boolean;
  defaultLedColor?: CeilingLedColor;
  hasSpots: boolean;
  hasTrack?: boolean;
  hasBaget?: boolean;
  hasRosette?: boolean;
  waterproof: boolean;
  hideGenericChandelier?: boolean;
  gklWasteFactor?: number; // 1.10 flat, 1.25-1.35 multi-level / 3D figures
  badgeUz?: string;
  badgeRu?: string;
  textureUrl?: string;
  thumbnailUrl: string;
}

export const CEILING_LED_PALETTE: Record<
  CeilingLedColor,
  { hex: string; emissive: string; lightHex: string; labelUz: string; labelRu: string }
> = {
  warm: {
    hex: '#fff4d6',
    emissive: '#ffcf70',
    lightHex: '#ffe4a3',
    labelUz: 'Iliq 3000K',
    labelRu: 'Тёплый 3000K',
  },
  neutral: {
    hex: '#ffffff',
    emissive: '#f8fafc',
    lightHex: '#f1f5f9',
    labelUz: 'Oq 4500K',
    labelRu: 'Нейтральный 4500K',
  },
  cool_blue: {
    hex: '#dff4ff',
    emissive: '#38bdf8',
    lightHex: '#7dd3fc',
    labelUz: 'Moviy LED',
    labelRu: 'Голубой LED',
  },
  ice_white: {
    hex: '#ecfeff',
    emissive: '#bae6fd',
    lightHex: '#e0f2fe',
    labelUz: 'Muz-Oq 6500K',
    labelRu: 'Холодный 6500K',
  },
  off: {
    hex: '#cbd5e1',
    emissive: '#000000',
    lightHex: '#000000',
    labelUz: 'O‘chiq',
    labelRu: 'Выкл',
  },
};

export const DEFAULT_CEILING_MODEL_ID = 'ceil_gyp_cascade_2level';

export const CEILINGS_CATALOG: CeilingCatalogItem[] = [
  // =========================================================================
  // 1. 3D GIPSOKARTON (8 Models)
  // =========================================================================
  {
    id: 'ceil_gyp_cascade_2level',
    nameUz: 'Kaskadli 2-Darajali LED Shift',
    nameRu: 'Каскадный 2-уровневый ГКЛ с LED',
    subtitleUz: 'Perimetr korobi + yashirin LED lenta + spot',
    subtitleRu: 'Периметральный короб + скрытая LED подсветка',
    category: 'gypsum_3d',
    geometryKind: 'gyp_cascade_2level',
    smetaSystem: 'gkl_multilevel',
    priceUzsPerSqm: 265000,
    baseColor: '#f8fafc',
    roughness: 0.85,
    metalness: 0.02,
    dropCm: 14,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.28,
    badgeUz: '2-daraja · LED',
    badgeRu: '2 уровня · LED',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_cascade_2level.jpg',
  },
  {
    id: 'ceil_gyp_geo_4zone',
    nameUz: 'Geometrik 4-Seksiyali LED Shift',
    nameRu: 'Геометрический 4-секционный LED потолок',
    subtitleUz: '4 ta botiq zona + markaziy lyustra + LED',
    subtitleRu: '4 рельефные ниши + центральный подиум',
    category: 'gypsum_3d',
    geometryKind: 'gyp_geo_4zone',
    smetaSystem: 'gkl_multilevel',
    priceUzsPerSqm: 345000,
    baseColor: '#f5f8fc',
    roughness: 0.82,
    metalness: 0.02,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'cool_blue',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: '3D 4-zona',
    badgeRu: '3D 4-зоны',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_geo_4zone.jpg',
  },
  {
    id: 'ceil_gyp_circle_cascade',
    nameUz: 'Doiraviy 3D Kaskad Shift',
    nameRu: 'Круглый 3D Каскадный потолок',
    subtitleUz: 'Konsentrik 3D halqalar + aylana LED',
    subtitleRu: 'Концентрические 3D кольца с подсветкой',
    category: 'gypsum_3d',
    geometryKind: 'gyp_circle_cascade',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 380000,
    baseColor: '#f8f6f2',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: 'Doiraviy 3D',
    badgeRu: 'Круглый 3D',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_circle_cascade.jpg',
  },
  {
    id: 'ceil_gyp_coffered_grid',
    nameUz: 'Kessonli Klassik 3D Shift',
    nameRu: 'Кессонный классический 3D потолок',
    subtitleUz: 'Chuqur balka kataklari + iliq LED',
    subtitleRu: 'Рельефные кессонные балки с подсветкой',
    category: 'gypsum_3d',
    geometryKind: 'gyp_coffered_grid',
    smetaSystem: 'gkl_multilevel',
    priceUzsPerSqm: 360000,
    baseColor: '#f5f3ee',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    hasBaget: true,
    waterproof: false,
    gklWasteFactor: 1.32,
    badgeUz: 'Kessonli 3D',
    badgeRu: 'Кессонный 3D',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_coffered_grid.jpg',
  },
  {
    id: 'ceil_gyp_wave_curve',
    nameUz: 'To‘lqinsimon Egri 3D Shift',
    nameRu: 'Волнообразный криволинейный 3D потолок',
    subtitleUz: 'Silliq S-to‘lqin korob + egri LED',
    subtitleRu: 'Плавный изгиб ГКЛ с контурным LED',
    category: 'gypsum_3d',
    geometryKind: 'gyp_wave_curve',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 375000,
    baseColor: '#f8f7f4',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 15,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: 'To‘lqin 3D',
    badgeRu: 'Волна 3D',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_wave_curve.jpg',
  },
  {
    id: 'ceil_gyp_floating_perimeter',
    nameUz: 'Suzuvchi Perimetr LED Shift',
    nameRu: 'Парящий потолок с LED по периметру',
    subtitleUz: 'Devor cheti bo‘ylab yorug‘lik + 3 sm oraliq',
    subtitleRu: 'Контурная подсветка стен по периметру',
    category: 'gypsum_3d',
    geometryKind: 'gyp_floating_perimeter',
    smetaSystem: 'gkl_flat',
    priceUzsPerSqm: 225000,
    baseColor: '#fafafa',
    roughness: 0.86,
    metalness: 0.01,
    dropCm: 10,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.15,
    badgeUz: 'Suzuvchi LED',
    badgeRu: 'Парящий LED',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_floating_perimeter.jpg',
  },
  {
    id: 'ceil_gyp_spiral_3d',
    nameUz: 'Spiral 3D Dizayn Shift',
    nameRu: 'Спиральный 3D дизайн потолок',
    subtitleUz: 'Aylana spiral relyef + yashirin LED',
    subtitleRu: 'Объёмная спираль с мягкой подсветкой',
    category: 'gypsum_3d',
    geometryKind: 'gyp_spiral_3d',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 395000,
    baseColor: '#f8f6f2',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 15,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: 'Spiral 3D',
    badgeRu: 'Спираль 3D',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_spiral_3d.jpg',
  },
  {
    id: 'ceil_gyp_labyrinth_rhombus',
    nameUz: 'Labirint & Romb 3D Shift',
    nameRu: 'Лабиринт / Ромб 3D потолок',
    subtitleUz: 'Ichma-ich 3D romb kaskadi + LED',
    subtitleRu: 'Каскад объёмных ромбов с подсветкой',
    category: 'gypsum_3d',
    geometryKind: 'gyp_labyrinth_rhombus',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 365000,
    baseColor: '#f8f7f5',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 15,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.32,
    badgeUz: 'Romb 3D',
    badgeRu: 'Ромб 3D',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_gyp_labyrinth_rhombus.jpg',
  },

  // =========================================================================
  // 2. 3D FIGURA & KLASSIKA (7 Models)
  // =========================================================================
  {
    id: 'ceil_classic_baroque_gold',
    nameUz: 'Oltin Barokko 3D Lepka Shift',
    nameRu: 'Золотое Барокко (3D Лепнина и Розетка)',
    subtitleUz: 'Oltin naqshli lepka + baget + rozetka + LED',
    subtitleRu: 'Золочёная лепнина, багет, розетка и LED',
    category: 'figure_classic',
    geometryKind: 'classic_baroque_gold',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 580000,
    baseColor: '#f7f3ea',
    roughness: 0.62,
    metalness: 0.14,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    hasBaget: true,
    hasRosette: true,
    waterproof: false,
    gklWasteFactor: 1.32,
    badgeUz: 'Oltin Lepka',
    badgeRu: 'Золотая лепка',
    textureUrl: '/assets/ceilings/textures/baroque_gold_relief.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_classic_baroque_gold.jpg',
  },
  {
    id: 'ceil_classic_black_gold_frame',
    nameUz: 'Qora-Oltin Qirollik Barokko Ramka',
    nameRu: 'Чёрно-золотая Королевская Барокко рама',
    subtitleUz: 'Glyans qora-oltin ramka + 3D medalyon',
    subtitleRu: 'Глянцевая рама с золотым орнаментом',
    category: 'figure_classic',
    geometryKind: 'classic_black_gold_frame',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 620000,
    baseColor: '#f4ecdc',
    roughness: 0.24,
    metalness: 0.2,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    hasBaget: true,
    hasRosette: true,
    waterproof: false,
    gklWasteFactor: 1.3,
    badgeUz: 'Qirollik 3D',
    badgeRu: 'Королевский',
    textureUrl: '/assets/ceilings/textures/black_gold_royal_frame.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_classic_black_gold_frame.jpg',
  },
  {
    id: 'ceil_fig_3d_square',
    nameUz: '3D Bo‘rtma Kvadrat Figura',
    nameRu: '3D Объёмная фигура Квадрат',
    subtitleUz: '3-qavatli bo‘rtma kvadrat + LED',
    subtitleRu: 'Трёхступенчатый объёмный квадрат',
    category: 'figure_classic',
    geometryKind: 'fig_3d_square',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 340000,
    baseColor: '#f8f7f3',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.3,
    badgeUz: '3D Kvadrat',
    badgeRu: '3D Квадрат',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_fig_3d_square.jpg',
  },
  {
    id: 'ceil_fig_3d_flower',
    nameUz: '3D Bo‘rtma Gul Figura',
    nameRu: '3D Объёмная фигура Цветок',
    subtitleUz: '6 bargli 3D gips gul + iliq LED',
    subtitleRu: '6-лепестковый объёмный цветок с LED',
    category: 'figure_classic',
    geometryKind: 'fig_3d_flower',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 410000,
    baseColor: '#f9f6f1',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 15,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: '3D Gul',
    badgeRu: '3D Цветок',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_fig_3d_flower.jpg',
  },
  {
    id: 'ceil_fig_3d_star',
    nameUz: '3D Bo‘rtma Yulduz Figura',
    nameRu: '3D Объёмная фигура Звезда',
    subtitleUz: 'Besh qirrali 3D yulduz + yorug‘ LED',
    subtitleRu: 'Пятиконечная 3D звезда с подсветкой',
    category: 'figure_classic',
    geometryKind: 'fig_3d_star',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 420000,
    baseColor: '#f7f6f3',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 15,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: '3D Yulduz',
    badgeRu: '3D Звезда',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_fig_3d_star.jpg',
  },
  {
    id: 'ceil_fig_3d_dome',
    nameUz: 'Gumbazli 3D Shift (Kupol)',
    nameRu: 'Купольный 3D потолок',
    subtitleUz: 'Chuqur 3-pog‘onali gumbaz + LED',
    subtitleRu: 'Ступенчатый купол с круговой подсветкой',
    category: 'figure_classic',
    geometryKind: 'fig_3d_dome',
    smetaSystem: 'gkl_figure',
    priceUzsPerSqm: 450000,
    baseColor: '#f8f6f2',
    roughness: 0.82,
    metalness: 0.02,
    dropCm: 18,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    hasBaget: true,
    hasRosette: true,
    waterproof: false,
    gklWasteFactor: 1.35,
    badgeUz: 'Gumbaz 3D',
    badgeRu: 'Купол 3D',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_fig_3d_dome.jpg',
  },
  {
    id: 'ceil_classic_neoclassic_baget',
    nameUz: 'Neoklassika Rozetka & Baget',
    nameRu: 'Неоклассика (Багет, Молдинг и Розетка)',
    subtitleUz: 'Perimetr karniz + ichki ramka + gips rozetka',
    subtitleRu: 'Периметральный карниз, молдинг и розетка',
    category: 'figure_classic',
    geometryKind: 'classic_neoclassic_baget',
    smetaSystem: 'gkl_flat',
    priceUzsPerSqm: 285000,
    baseColor: '#faf8f5',
    roughness: 0.86,
    metalness: 0.01,
    dropCm: 10,
    hasLedCove: false,
    defaultLedColor: 'off',
    hasSpots: false,
    hasBaget: true,
    hasRosette: true,
    waterproof: false,
    gklWasteFactor: 1.12,
    badgeUz: 'Neoklassika',
    badgeRu: 'Неоклассика',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_classic_neoclassic_baget.jpg',
  },

  // =========================================================================
  // 3. TREK & LED CHIZIQ — POTOLOK.UZ MODERN SYSTEMS (7 Models)
  // =========================================================================
  {
    id: 'ceil_modern_eurokraab_shadow',
    nameUz: 'EuroKraab Soyali Profil Shift',
    nameRu: 'Теневой профиль EuroKraab',
    subtitleUz: '2.5 sm qora soyali tirqish + tekis mat shift',
    subtitleRu: 'Идеальный теневой зазор 2.5 см без плинтуса',
    category: 'track_linear',
    geometryKind: 'eurokraab_shadow',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 245000,
    baseColor: '#fafafa',
    roughness: 0.85,
    metalness: 0.02,
    dropCm: 8,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: true,
    badgeUz: 'EuroKraab',
    badgeRu: 'EuroKraab',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_eurokraab_shadow.jpg',
  },
  {
    id: 'ceil_modern_magnetic_track_u',
    nameUz: 'Magnit Trek Tizimi (U-Shakl)',
    nameRu: 'Магнитная трековая система (П-образная)',
    subtitleUz: 'O‘rnatilgan qora trek relsi + 3D spotlar',
    subtitleRu: 'Встроенный магнитный шинопровод + споты',
    category: 'track_linear',
    geometryKind: 'magnetic_track_u',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 440000,
    baseColor: '#f5f6f8',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 10,
    hasLedCove: false,
    defaultLedColor: 'warm',
    hasSpots: false,
    hasTrack: true,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'Magnit Trek',
    badgeRu: 'Магнитный трек',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_magnetic_track_u.jpg',
  },
  {
    id: 'ceil_modern_magnetic_track_parallel',
    nameUz: 'Magnit Trek (Parallel Chiziqlar)',
    nameRu: 'Магнитные треки (Параллельные линии)',
    subtitleUz: '2 ta parallel qora trek + LED modullar',
    subtitleRu: '2 параллельных шинопровода с линейным светом',
    category: 'track_linear',
    geometryKind: 'magnetic_track_parallel',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 410000,
    baseColor: '#f5f6f8',
    roughness: 0.84,
    metalness: 0.02,
    dropCm: 10,
    hasLedCove: false,
    defaultLedColor: 'neutral',
    hasSpots: false,
    hasTrack: true,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'Trek Parallel',
    badgeRu: 'Трек Параллель',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_magnetic_track_parallel.jpg',
  },
  {
    id: 'ceil_modern_linear_intersect',
    nameUz: 'Kesishuvchi Yorug‘lik Chiziqlari',
    nameRu: 'Пересекающиеся световые линии LED',
    subtitleUz: 'POTOLOK.UZ zamonaviy diagonal LED liniya',
    subtitleRu: 'Стильные встроенные световые линии крест-накрест',
    category: 'track_linear',
    geometryKind: 'linear_intersect',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 320000,
    baseColor: '#f6f7f9',
    roughness: 0.85,
    metalness: 0.02,
    dropCm: 9,
    hasLedCove: true,
    defaultLedColor: 'neutral',
    hasSpots: false,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'LED Chiziq',
    badgeRu: 'Световые линии',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_linear_intersect.jpg',
  },
  {
    id: 'ceil_modern_double_square_led',
    nameUz: 'Ikkita Kvadrat LED Chiziq (Yotoqxona)',
    nameRu: 'Два квадрата — световые линии LED',
    subtitleUz: 'Bir-birini kesuvchi 2 ta LED kvadrat ramka',
    subtitleRu: 'Два пересекающихся светящихся квадрата',
    category: 'track_linear',
    geometryKind: 'linear_double_square',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 335000,
    baseColor: '#f6f7f9',
    roughness: 0.85,
    metalness: 0.02,
    dropCm: 9,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: '2-Kvadrat LED',
    badgeRu: '2 квадрата LED',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_double_square_led.jpg',
  },
  {
    id: 'ceil_modern_nested_frames_led',
    nameUz: 'Ichma-ich Ramkali LED Chiziq',
    nameRu: 'Вложенные прямоугольные световые линии',
    subtitleUz: '2 qavatli yorqin to‘rtburchak LED kontur',
    subtitleRu: 'Двойной геометрический световой контур',
    category: 'track_linear',
    geometryKind: 'linear_nested_frames',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 350000,
    baseColor: '#f6f7f9',
    roughness: 0.85,
    metalness: 0.02,
    dropCm: 9,
    hasLedCove: true,
    defaultLedColor: 'neutral',
    hasSpots: false,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'Ramkali LED',
    badgeRu: 'Контур LED',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_nested_frames_led.jpg',
  },
  {
    id: 'ceil_modern_translucent_glow',
    nameUz: 'Translyutsent To‘liq Yorug‘ Shift',
    nameRu: 'Транслюцентный (Светящийся потолок)',
    subtitleUz: 'Butun shift bo‘ylab yumshoq yorug‘ membrana',
    subtitleRu: 'Равномерная подсветка всей площади потолка',
    category: 'track_linear',
    geometryKind: 'translucent_glow',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 490000,
    baseColor: '#fffdf7',
    roughness: 0.35,
    metalness: 0.02,
    dropCm: 12,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'To‘liq Yorug‘',
    badgeRu: 'Полный свет',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_modern_translucent_glow.jpg',
  },

  // =========================================================================
  // 4. NATYAJNOY POTOLOK — STRETCH PVC (5 Models)
  // =========================================================================
  {
    id: 'ceil_stretch_matte_white',
    nameUz: 'Oq Matoviy Natyajnoy (MSD Premium)',
    nameRu: 'Белый матовый натяжной (MSD Premium)',
    subtitleUz: 'Suvga chidamli klassik mat PVX polotno',
    subtitleRu: 'Влагостойкое матовое ПВХ полотно',
    category: 'stretch_pvc',
    geometryKind: 'stretch_matte_white',
    smetaSystem: 'stretch_pvc',
    priceUzsPerSqm: 110000,
    baseColor: '#f9fafb',
    roughness: 0.88,
    metalness: 0.01,
    dropCm: 6,
    hasLedCove: false,
    defaultLedColor: 'off',
    hasSpots: false,
    waterproof: true,
    badgeUz: 'Suvga chidamli',
    badgeRu: 'Влагостойкий',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_stretch_matte_white.jpg',
  },
  {
    id: 'ceil_stretch_satin_cream',
    nameUz: 'Qaymoq Satin Natyajnoy Shift',
    nameRu: 'Кремовый сатиновый натяжной потолок',
    subtitleUz: 'Ipakdek yumshoq jiloli satin PVX + spot',
    subtitleRu: 'Мягкий шелковистый сатиновый блеск',
    category: 'stretch_pvc',
    geometryKind: 'stretch_satin_cream',
    smetaSystem: 'stretch_pvc',
    priceUzsPerSqm: 128000,
    baseColor: '#f7f1e3',
    roughness: 0.42,
    metalness: 0.04,
    dropCm: 6,
    hasLedCove: false,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: true,
    badgeUz: 'Satin PVX',
    badgeRu: 'Сатин ПВХ',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_stretch_satin_cream.jpg',
  },
  {
    id: 'ceil_stretch_gloss_white',
    nameUz: 'Oq Oynadek Glyans Natyajnoy',
    nameRu: 'Белый зеркальный глянец (ПВХ)',
    subtitleUz: 'Xonani baland va keng ko‘rsatuvchi glyans',
    subtitleRu: 'Зеркальный глянец визуально увеличивает высоту',
    category: 'stretch_pvc',
    geometryKind: 'stretch_gloss_white',
    smetaSystem: 'stretch_pvc',
    priceUzsPerSqm: 135000,
    baseColor: '#ffffff',
    roughness: 0.08,
    metalness: 0.12,
    dropCm: 6,
    hasLedCove: false,
    defaultLedColor: 'off',
    hasSpots: true,
    waterproof: true,
    badgeUz: 'Glyans 92%',
    badgeRu: 'Глянец 92%',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_stretch_gloss_white.jpg',
  },
  {
    id: 'ceil_stretch_anthracite',
    nameUz: 'To‘q Antratsit Mat (Loft Natyajnoy)',
    nameRu: 'Тёмный антрацит матовый (Лофт)',
    subtitleUz: 'Zamonaviy qora-grafit shift + iliq spotlar',
    subtitleRu: 'Стильный графитовый потолок со спотами',
    category: 'stretch_pvc',
    geometryKind: 'stretch_anthracite',
    smetaSystem: 'stretch_eurokraab',
    priceUzsPerSqm: 165000,
    baseColor: '#272b33',
    roughness: 0.82,
    metalness: 0.04,
    dropCm: 7,
    hasLedCove: false,
    defaultLedColor: 'warm',
    hasSpots: true,
    waterproof: true,
    badgeUz: 'Loft Antratsit',
    badgeRu: 'Лофт Графит',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_stretch_anthracite.jpg',
  },
  {
    id: 'ceil_stretch_perforated',
    nameUz: '3D Perforatsiya (Double Vision)',
    nameRu: '3D Перфорированный (Apply / Double Vision)',
    subtitleUz: 'Ikki qavatli lazer kesimli yorug‘ shift',
    subtitleRu: 'Двухслойный резной потолок с подсветкой',
    category: 'stretch_pvc',
    geometryKind: 'stretch_perforated',
    smetaSystem: 'stretch_photoprint',
    priceUzsPerSqm: 340000,
    baseColor: '#f1f5f9',
    roughness: 0.45,
    metalness: 0.04,
    dropCm: 10,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    waterproof: true,
    badgeUz: '3D Perforatsiya',
    badgeRu: 'Перфорация 3D',
    textureUrl: '/assets/ceilings/textures/perforated_double_vision.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_stretch_perforated.jpg',
  },

  // =========================================================================
  // 5. FOTO-PECHAT & OSMON — STARRY SKY & GRAPHIC STRETCH (6 Models)
  // =========================================================================
  {
    id: 'ceil_photo_starry_galaxy',
    nameUz: 'Yulduzli Osmon & Galaktika',
    nameRu: 'Звёздное небо и Галактика (Оптоволокно)',
    subtitleUz: 'Chiroqchali yulduzlar + kosmik fon + LED',
    subtitleRu: 'Мерцающие оптоволоконные звёзды',
    category: 'photoprint_sky',
    geometryKind: 'photo_starry_galaxy',
    smetaSystem: 'stretch_starry',
    priceUzsPerSqm: 540000,
    baseColor: '#0c132b',
    roughness: 0.22,
    metalness: 0.08,
    dropCm: 10,
    hasLedCove: true,
    defaultLedColor: 'cool_blue',
    hasSpots: false,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'Yulduzli Osmon',
    badgeRu: 'Звёздное небо',
    textureUrl: '/assets/ceilings/textures/starry_galaxy.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_photo_starry_galaxy.jpg',
  },
  {
    id: 'ceil_photo_oriental_dome',
    nameUz: 'Sharqona Tungi Gumbaz & Oltin Panjara',
    nameRu: 'Восточный звёздный купол с золотой решёткой',
    subtitleUz: 'Bo‘rtma oltin sharqona naqsh + yulduzli gumbaz',
    subtitleRu: 'Объёмный золотой восточный орнамент + купол',
    category: 'photoprint_sky',
    geometryKind: 'photo_oriental_dome',
    smetaSystem: 'stretch_starry',
    priceUzsPerSqm: 650000,
    baseColor: '#141d3c',
    roughness: 0.2,
    metalness: 0.16,
    dropCm: 16,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: true,
    hasBaget: true,
    waterproof: true,
    badgeUz: 'Sharqona 3D',
    badgeRu: 'Восточный 3D',
    textureUrl: '/assets/ceilings/textures/oriental_star_dome.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_photo_oriental_dome.jpg',
  },
  {
    id: 'ceil_photo_sky_palms',
    nameUz: 'Moviy Osmon & Palma Barglari',
    nameRu: 'Голубое небо и листья пальм (Фотопечать)',
    subtitleUz: 'Quyoshli bulutlar va tropik palma fotopechat',
    subtitleRu: 'Солнечное небо с облаками и пальмами',
    category: 'photoprint_sky',
    geometryKind: 'photo_sky_palms',
    smetaSystem: 'stretch_photoprint',
    priceUzsPerSqm: 245000,
    baseColor: '#cbe9ff',
    roughness: 0.35,
    metalness: 0.02,
    dropCm: 8,
    hasLedCove: true,
    defaultLedColor: 'neutral',
    hasSpots: false,
    waterproof: true,
    badgeUz: 'Fotopechat',
    badgeRu: 'Фотопечать',
    textureUrl: '/assets/ceilings/textures/sky_palms.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_photo_sky_palms.jpg',
  },
  {
    id: 'ceil_photo_kids_forest',
    nameUz: 'Bolalar Ertak O‘rmoni & Havo Sharlari',
    nameRu: 'Детское небо со сказочными шарами',
    subtitleUz: 'Bolalar xonasi uchun yumshoq fotopechat',
    subtitleRu: 'Яркая фотопечать для детской комнаты',
    category: 'photoprint_sky',
    geometryKind: 'photo_kids_forest',
    smetaSystem: 'stretch_photoprint',
    priceUzsPerSqm: 255000,
    baseColor: '#d9f0ff',
    roughness: 0.42,
    metalness: 0.02,
    dropCm: 8,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    waterproof: true,
    badgeUz: 'Bolalar uchun',
    badgeRu: 'Для детской',
    textureUrl: '/assets/ceilings/textures/kids_fairytale_forest.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_photo_kids_forest.jpg',
  },
  {
    id: 'ceil_photo_blue_floral',
    nameUz: 'Nafis Moviy Gullar & Naqsh',
    nameRu: 'Нежные голубые цветы и орнамент',
    subtitleUz: 'Oq fon ustida nozik moviy gul fotopechat',
    subtitleRu: 'Изящный цветочный узор по белому полотну',
    category: 'photoprint_sky',
    geometryKind: 'photo_blue_floral',
    smetaSystem: 'stretch_photoprint',
    priceUzsPerSqm: 235000,
    baseColor: '#f5f9ff',
    roughness: 0.4,
    metalness: 0.02,
    dropCm: 8,
    hasLedCove: true,
    defaultLedColor: 'neutral',
    hasSpots: true,
    waterproof: true,
    badgeUz: 'Gulli Naqsh',
    badgeRu: 'Цветочный',
    textureUrl: '/assets/ceilings/textures/blue_floral_ornament.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_photo_blue_floral.jpg',
  },
  {
    id: 'ceil_photo_pink_lotus',
    nameUz: '3D Pushti Lotus Gullari',
    nameRu: '3D Розовый Лотос (Фотопечать)',
    subtitleUz: 'Yotoqxona va dam olish xonasi uchun 3D lotus',
    subtitleRu: 'Нежный 3D объёмный лотос для спальни',
    category: 'photoprint_sky',
    geometryKind: 'photo_pink_lotus',
    smetaSystem: 'stretch_photoprint',
    priceUzsPerSqm: 265000,
    baseColor: '#fdf2f6',
    roughness: 0.38,
    metalness: 0.02,
    dropCm: 8,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    waterproof: true,
    badgeUz: '3D Lotus',
    badgeRu: '3D Лотос',
    textureUrl: '/assets/ceilings/textures/pink_lotus_3d.jpg',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_photo_pink_lotus.jpg',
  },

  // =========================================================================
  // 6. REYKA & HAMMOM (3 Models)
  // =========================================================================
  {
    id: 'ceil_slat_wood_led',
    nameUz: 'Tabiiy Eman 3D Reyka + LED',
    nameRu: '3D Деревянные рейки Дуб + LED линии',
    subtitleUz: 'Akustik qora fon + 3D eman reykalar + LED',
    subtitleRu: 'Объёмные дубовые рейки с линейной подсветкой',
    category: 'slats_wet',
    geometryKind: 'slat_wood_led',
    smetaSystem: 'wood_slats',
    priceUzsPerSqm: 460000,
    baseColor: '#9c7248',
    roughness: 0.56,
    metalness: 0.04,
    dropCm: 10,
    hasLedCove: true,
    defaultLedColor: 'warm',
    hasSpots: false,
    hideGenericChandelier: true,
    waterproof: false,
    badgeUz: '3D Reyka · LED',
    badgeRu: '3D Рейки · LED',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_slat_wood_led.jpg',
  },
  {
    id: 'ceil_wet_gklv_spots',
    nameUz: 'Hammom GKLV Namlikka Chidamli + Spot',
    nameRu: 'Влагостойкий ГКЛВ для ванной + IP65 споты',
    subtitleUz: '100% namlikka chidamli GKLV + IP65 chiroqlar',
    subtitleRu: 'Влагостойкий ГКЛВ с герметичными спотами IP65',
    category: 'slats_wet',
    geometryKind: 'wet_gklv_spots',
    smetaSystem: 'gklv_wet',
    priceUzsPerSqm: 195000,
    baseColor: '#f4f9f7',
    roughness: 0.78,
    metalness: 0.02,
    dropCm: 8,
    hasLedCove: false,
    defaultLedColor: 'neutral',
    hasSpots: true,
    hideGenericChandelier: true,
    waterproof: true,
    gklWasteFactor: 1.12,
    badgeUz: 'GKLV · IP65',
    badgeRu: 'ГКЛВ · IP65',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_wet_gklv_spots.jpg',
  },
  {
    id: 'ceil_slat_aluminum',
    nameUz: 'Alyumin Reykali / Loft Grilyato',
    nameRu: 'Алюминиевый реечный / Грильято Лофт',
    subtitleUz: 'Zanglamas alyumin panjara + o‘rnatilgan chiroq',
    subtitleRu: 'Влагостойкий металлический Грильято Лофт',
    category: 'slats_wet',
    geometryKind: 'slat_aluminum',
    smetaSystem: 'aluminum_slats',
    priceUzsPerSqm: 310000,
    baseColor: '#333942',
    roughness: 0.35,
    metalness: 0.72,
    dropCm: 10,
    hasLedCove: false,
    defaultLedColor: 'neutral',
    hasSpots: true,
    hideGenericChandelier: true,
    waterproof: true,
    badgeUz: 'Grilyato · IP65',
    badgeRu: 'Грильято · IP65',
    thumbnailUrl: '/assets/ceilings/thumbs/ceil_slat_aluminum.jpg',
  },
];

const CEILING_BY_ID = new Map<string, CeilingCatalogItem>(
  CEILINGS_CATALOG.map((c) => [c.id, c])
);

export function getCeilingModelById(id?: string | null): CeilingCatalogItem {
  if (id && CEILING_BY_ID.has(id)) {
    return CEILING_BY_ID.get(id)!;
  }
  return CEILING_BY_ID.get(DEFAULT_CEILING_MODEL_ID) || CEILINGS_CATALOG[0];
}

/**
 * Smart default sculpted 3D ceiling per room type (Uzbek & Russian room names).
 */
export function getDefaultCeilingModelForRoom(roomName: string): string {
  const n = (roomName || '').toLowerCase();
  if (
    n.includes('hammom') ||
    n.includes('sanuzel') ||
    n.includes('hojat') ||
    n.includes('dush') ||
    n.includes('bath') ||
    n.includes('wc') ||
    n.includes('ванн') ||
    n.includes('сануз')
  ) {
    return 'ceil_wet_gklv_spots';
  }
  if (n.includes('oshxon') || n.includes('kitchen') || n.includes('кухн')) {
    return 'ceil_modern_magnetic_track_u';
  }
  if (
    n.includes('dahliz') ||
    n.includes('yo‘lak') ||
    n.includes("yo'lak") ||
    n.includes('koridor') ||
    n.includes('hall') ||
    n.includes('коридор') ||
    n.includes('прихож')
  ) {
    return 'ceil_modern_linear_intersect';
  }
  if (n.includes('bolalar') || n.includes('kids') || n.includes('детск')) {
    return 'ceil_modern_double_square_led';
  }
  if (n.includes('yotoq') || n.includes('bedroom') || n.includes('спальн')) {
    return 'ceil_modern_double_square_led';
  }
  // Living room / Zal / Master default
  return 'ceil_gyp_cascade_2level';
}
