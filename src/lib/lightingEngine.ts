export interface LightingState {
  timeOfDay: number; // 5.5 to 23.5
  formattedTime: string; // e.g. "18:45"
  periodName: 'sunrise' | 'noon' | 'sunset' | 'night';
  /** Relative offset from house center (centerX, 0, centerZ) for DirectionalLight */
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  skyTurbidity: number;
  skyRayleigh: number;
  skyMieCoefficient: number;
  skyMieDirectionalG: number;
  skySunPosition: [number, number, number];
  interiorLightIntensity: number;
  contactShadowOpacity: number;
  bgColor: string;
  studioBackdropColor: string;
  isNight: boolean;
}

/**
 * Formats decimal hours (e.g. 18.75) to "18:45"
 */
export function formatTimeOfDay(hour: number): string {
  const clamped = Math.max(0, Math.min(24, hour));
  const h = Math.floor(clamped);
  const m = Math.round((clamped - h) * 60);
  const hStr = h.toString().padStart(2, '0');
  const mStr = (m === 60 ? 0 : m).toString().padStart(2, '0');
  return `${hStr}:${mStr}`;
}

/**
 * Computes physically grounded architectural ArchViz lighting parameters for any time of day.
 * Notice `sunPos` is expressed as a relative vector from the house center so shadow frustums
 * always lock tightly onto the house footprint regardless of house coordinates.
 */
export function calculateLighting(time: number): LightingState {
  const t = Math.max(5.5, Math.min(23.5, time));
  const formattedTime = formatTimeOfDay(t);

  let periodName: 'sunrise' | 'noon' | 'sunset' | 'night';
  if (t < 7.5) {
    periodName = 'sunrise';
  } else if (t < 17.0) {
    periodName = 'noon';
  } else if (t < 19.8) {
    periodName = 'sunset';
  } else {
    periodName = 'night';
  }

  const isNight = t >= 19.8;

  let sunPos: [number, number, number];
  let skySunPosition: [number, number, number];
  let sunColor = '#fffdf6';
  let sunIntensity = 1.9;
  let ambientColor = '#f8fafc';
  let ambientIntensity = 0.36;
  let hemiSky = '#e0f2fe';
  let hemiGround = '#475569';
  let hemiIntensity = 0.38;
  let skyTurbidity = 3;
  let skyRayleigh = 1.0;
  let skyMieCoefficient = 0.005;
  const skyMieDirectionalG = 0.8;
  let interiorLightIntensity = 0.0;
  let contactShadowOpacity = 0.52;
  let bgColor = '#dce8f5';
  let studioBackdropColor = '#eef2f6';

  const radius = 26;

  if (t < 7.5) {
    // === TONG / SUNRISE (05:30 - 07:30) — Low warm eastern sun (~14° at 06:30) ===
    const prog = (t - 5.5) / 2.0; // 0 to 1 (0.5 at 06:30)
    const elevDeg = 7 + prog * 14; // 7° -> 14° (at 06:30) -> 21°
    const elevRad = (elevDeg * Math.PI) / 180;
    const azimRad = ((-78 + prog * 18) * Math.PI) / 180; // East-Southeast
    const horiz = radius * Math.cos(elevRad);
    const x = Math.sin(azimRad) * horiz;
    const y = Math.max(3.2, Math.sin(elevRad) * radius);
    const z = Math.cos(azimRad) * horiz;

    sunPos = [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))];
    skySunPosition = [x * 4, y * 4, z * 4];

    sunColor = '#ffbe76'; // Warm golden-peach morning sun
    sunIntensity = 1.45 + prog * 0.4;
    ambientColor = '#fde6c8';
    ambientIntensity = 0.24 + prog * 0.1;
    hemiSky = '#fdba74';
    hemiGround = '#334155';
    hemiIntensity = 0.32;
    skyTurbidity = 9;
    skyRayleigh = 3.2 - prog * 1.4;
    skyMieCoefficient = 0.045;
    interiorLightIntensity = Math.max(0.15, 0.9 - prog * 0.75);
    contactShadowOpacity = 0.5;
    bgColor = '#1e293b';
    studioBackdropColor = '#eceae4';
  } else if (t < 17.0) {
    // === KUNDUZ / CRISP DAYLIGHT (07:30 - 17:00) — High crisp sun (~62° at 13:00) ===
    const prog = (t - 7.5) / 9.5; // 0 to 1 (~0.58 at 13:00)
    const elevDeg = 22 + Math.sin(prog * Math.PI) * 42; // 22° -> 64° -> 22° (~62° at 13:00)
    const elevRad = (elevDeg * Math.PI) / 180;
    const azimRad = ((-60 + prog * 120) * Math.PI) / 180; // East -> South -> West
    const horiz = radius * Math.cos(elevRad);
    const x = Math.sin(azimRad) * horiz;
    const y = Math.sin(elevRad) * radius;
    const z = Math.cos(azimRad) * horiz;

    sunPos = [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))];
    skySunPosition = [x * 4, y * 4, z * 4];

    sunColor = '#fffdf6';
    sunIntensity = 1.95;
    ambientColor = '#f8fafc';
    ambientIntensity = 0.38;
    hemiSky = '#e0f2fe';
    hemiGround = '#475569';
    hemiIntensity = 0.4;
    skyTurbidity = 2.4;
    skyRayleigh = 0.55;
    skyMieCoefficient = 0.005;
    interiorLightIntensity = 0.0;
    contactShadowOpacity = 0.56;
    bgColor = '#cfe2f3';
    studioBackdropColor = '#eef2f6';
  } else if (t < 19.8) {
    // === QUYOSH BOTISHI / GOLDEN HOUR (17:00 - 19:48) — Low golden western sun (~13° at 18:15-18:45) ===
    const prog = (t - 17.0) / 2.8; // 0 to 1 (~0.62 at 18:45)
    const elevDeg = 22 - prog * 16; // 22° down to 6° (~13° around 18:35)
    const elevRad = (elevDeg * Math.PI) / 180;
    const azimRad = ((60 + prog * 28) * Math.PI) / 180; // West-Southwest
    const horiz = radius * Math.cos(elevRad);
    const x = Math.sin(azimRad) * horiz;
    const y = Math.max(3.0, Math.sin(elevRad) * radius);
    const z = Math.cos(azimRad) * horiz;

    sunPos = [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))];
    skySunPosition = [x * 4, Math.max(0.8, y * 4), z * 4];

    sunColor = '#ff9e44'; // Golden-orange sunset rays
    sunIntensity = 2.0 - prog * 0.5;
    ambientColor = '#fed7aa';
    ambientIntensity = 0.28 - prog * 0.1;
    hemiSky = '#fb923c';
    hemiGround = '#1e293b';
    hemiIntensity = 0.34;
    skyTurbidity = 10;
    skyRayleigh = 2.6 + prog * 1.8;
    skyMieCoefficient = 0.075;
    interiorLightIntensity = 0.45 + prog * 1.45; // Warm 3000K interior lamps glow on
    contactShadowOpacity = 0.48;
    bgColor = '#1e1b2e';
    studioBackdropColor = prog > 0.55 ? '#c7c9d1' : '#e2ded8';
  } else {
    // === TUN / NIGHT (19:48 - 23:30) — Cool indigo moonlight + bright 3000K indoor lighting ===
    sunPos = [-12, 19, -14];
    skySunPosition = [0, -100, 0]; // Sun far below horizon
    sunColor = '#3b5998'; // Cool blue-indigo moonlight
    sunIntensity = 0.35;
    ambientColor = '#1e293b';
    ambientIntensity = 0.14;
    hemiSky = '#2b3d63';
    hemiGround = '#090d16';
    hemiIntensity = 0.18;
    skyTurbidity = 1.0;
    skyRayleigh = 0.08;
    skyMieCoefficient = 0.001;
    interiorLightIntensity = 2.4; // Bright cozy 3000K indoor ceiling chandeliers & LED coves
    contactShadowOpacity = 0.35;
    bgColor = '#070b14';
    studioBackdropColor = '#111827';
  }

  return {
    timeOfDay: t,
    formattedTime,
    periodName,
    sunPos,
    sunColor,
    sunIntensity,
    ambientColor,
    ambientIntensity,
    hemiSky,
    hemiGround,
    hemiIntensity,
    skyTurbidity,
    skyRayleigh,
    skyMieCoefficient,
    skyMieDirectionalG,
    skySunPosition,
    interiorLightIntensity,
    contactShadowOpacity,
    bgColor,
    studioBackdropColor,
    isNight,
  };
}
