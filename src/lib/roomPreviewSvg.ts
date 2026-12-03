/**
 * Pure multi-layer architectural perspective interior room SVG data-URL generator.
 * Produces crisp, Retina-sharp, never-broken interior thumbnails tinted precisely
 * to each design style or 5-color harmony palette.
 */

export interface RoomPreviewPalette {
  wall: string;
  accentWall: string;
  floor: string;
  ceiling: string;
  sofa: string;
  accent: string;
  isDarkMood?: boolean;
  isMarbleFloor?: boolean;
  hasBrickAccent?: boolean;
}

function clampChannel(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Lightens (>0) or darkens (<0) a hex color by delta (-1..+1)
 */
function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const adjust = (c: number) =>
    delta >= 0 ? clampChannel(c + (255 - c) * delta) : clampChannel(c * (1 + delta));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(adjust(r))}${toHex(adjust(g))}${toHex(adjust(b))}`;
}

export function generateRoomPreviewDataUrl(spec: RoomPreviewPalette): string {
  const {
    wall,
    accentWall,
    floor,
    ceiling,
    sofa,
    accent,
    isDarkMood = false,
    isMarbleFloor = false,
    hasBrickAccent = false,
  } = spec;

  const sideWallL = shadeHex(wall, -0.07);
  const sideWallR = shadeHex(wall, -0.11);
  const floorDark = shadeHex(floor, -0.15);
  const floorLight = shadeHex(floor, 0.1);
  const sofaShadow = shadeHex(sofa, -0.18);
  const sofaHighlight = shadeHex(sofa, 0.14);
  const cushion2 = shadeHex(accent, 0.18);
  const skyTop = isDarkMood ? '#1e293b' : '#dbeafe';
  const skyBottom = isDarkMood ? '#475569' : '#fef3c7';
  const sunOpacity = isDarkMood ? '0.08' : '0.26';
  const lampGlow = isDarkMood ? '#fbbf24' : '#fde68a';
  const frameColor = isDarkMood ? '#cbd5e1' : '#334155';

  const brickPattern = hasBrickAccent
    ? `<g opacity="0.22" stroke="${shadeHex(accentWall, -0.35)}" stroke-width="0.9">
        <line x1="48" y1="36" x2="192" y2="36"/>
        <line x1="48" y1="48" x2="192" y2="48"/>
        <line x1="48" y1="60" x2="192" y2="60"/>
        <line x1="48" y1="72" x2="192" y2="72"/>
        <line x1="48" y1="84" x2="192" y2="84"/>
        <line x1="76" y1="24" x2="76" y2="36"/><line x1="120" y1="24" x2="120" y2="36"/><line x1="164" y1="24" x2="164" y2="36"/>
        <line x1="98" y1="36" x2="98" y2="48"/><line x1="142" y1="36" x2="142" y2="48"/>
        <line x1="76" y1="48" x2="76" y2="60"/><line x1="120" y1="48" x2="120" y2="60"/><line x1="164" y1="48" x2="164" y2="60"/>
      </g>`
    : '';

  const floorLines = isMarbleFloor
    ? `<g opacity="0.28" stroke="${floorLight}" stroke-width="1">
        <line x1="48" y1="98" x2="10" y2="144"/>
        <line x1="96" y1="98" x2="82" y2="144"/>
        <line x1="144" y1="98" x2="158" y2="144"/>
        <line x1="192" y1="98" x2="230" y2="144"/>
        <line x1="32" y1="115" x2="208" y2="115"/>
        <line x1="16" y1="132" x2="224" y2="132"/>
      </g>`
    : `<g opacity="0.25" stroke="${floorDark}" stroke-width="0.9">
        <line x1="64" y1="98" x2="28" y2="144"/>
        <line x1="88" y1="98" x2="66" y2="144"/>
        <line x1="112" y1="98" x2="108" y2="144"/>
        <line x1="136" y1="98" x2="148" y2="144"/>
        <line x1="160" y1="98" x2="188" y2="144"/>
        <line x1="184" y1="98" x2="226" y2="144"/>
      </g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 144" width="240" height="144">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="100%" stop-color="${skyBottom}"/>
    </linearGradient>
    <linearGradient id="sunbeam" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fef3c7" stop-opacity="${sunOpacity}"/>
      <stop offset="100%" stop-color="#fef3c7" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${floorDark}"/>
      <stop offset="100%" stop-color="${floor}"/>
    </linearGradient>
    <radialGradient id="lampHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${lampGlow}" stop-opacity="${isDarkMood ? '0.65' : '0.42'}"/>
      <stop offset="100%" stop-color="${lampGlow}" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Ceiling -->
  <polygon points="0,0 240,0 192,24 48,24" fill="${ceiling}"/>
  <!-- Recessed Warm LED Cove Strip -->
  <line x1="48" y1="24" x2="192" y2="24" stroke="${lampGlow}" stroke-width="2" opacity="0.85"/>

  <!-- Left & Right Perspective Walls -->
  <polygon points="0,0 48,24 48,98 0,144" fill="${sideWallL}"/>
  <polygon points="240,0 192,24 192,98 240,144" fill="${sideWallR}"/>

  <!-- Back Feature Wall -->
  <rect x="48" y="24" width="144" height="74" fill="${accentWall}"/>
  ${brickPattern}

  <!-- Baseboard Trim -->
  <rect x="48" y="94.5" width="144" height="3.5" fill="${shadeHex(wall, 0.25)}" opacity="0.85"/>

  <!-- Floor -->
  <polygon points="48,98 192,98 240,144 0,144" fill="url(#floorGrad)"/>
  ${floorLines}

  <!-- Left Panoramic Window & Sheer Curtain -->
  <polygon points="9,18 39,30 39,94 9,114" fill="url(#sky)" stroke="${frameColor}" stroke-width="1.8"/>
  <line x1="24" y1="24" x2="24" y2="104" stroke="${frameColor}" stroke-width="1.2"/>
  <polygon points="5,15 16,20 16,108 5,120" fill="#ffffff" opacity="0.58"/>
  <polygon points="33,27 42,31 42,96 33,101" fill="#ffffff" opacity="0.45"/>

  <!-- Soft Sunlight Beam -->
  <polygon points="39,30 148,144 55,144 12,112" fill="url(#sunbeam)"/>

  <!-- Ceiling Halo Pendant Chandelier -->
  <ellipse cx="120" cy="24" rx="44" ry="15" fill="url(#lampHalo)"/>
  <line x1="120" y1="12" x2="120" y2="29" stroke="${frameColor}" stroke-width="1.1"/>
  <ellipse cx="120" cy="31" rx="18" ry="3.8" fill="none" stroke="${lampGlow}" stroke-width="2.2"/>

  <!-- Framed Gallery Artwork on Feature Wall -->
  <rect x="92" y="38" width="56" height="34" rx="1.5" fill="#ffffff" stroke="${frameColor}" stroke-width="1.5"/>
  <rect x="96" y="42" width="48" height="26" fill="${shadeHex(wall, 0.12)}"/>
  <circle cx="111" cy="54" r="8" fill="${accent}" opacity="0.85"/>
  <path d="M114 68 Q126 49 142 68 Z" fill="${sofa}" opacity="0.75"/>

  <!-- Woven Area Rug under Sofa -->
  <polygon points="62,107 178,107 194,135 46,135" fill="${shadeHex(wall, 0.08)}" stroke="${shadeHex(accent, -0.1)}" stroke-width="0.6" opacity="0.92"/>

  <!-- Designer 3-Seater Low-Profile Sofa -->
  <ellipse cx="120" cy="116" rx="54" ry="7" fill="#0f172a" opacity="0.16"/>
  <!-- Sofa Backrest -->
  <rect x="74" y="79" width="92" height="21" rx="5" fill="${sofaShadow}"/>
  <!-- Sofa Seat Base & Cushions -->
  <rect x="70" y="94" width="100" height="15" rx="4" fill="${sofa}"/>
  <rect x="76" y="92" width="28" height="10" rx="3" fill="${sofaHighlight}" opacity="0.65"/>
  <rect x="106" y="92" width="28" height="10" rx="3" fill="${sofaHighlight}" opacity="0.65"/>
  <rect x="136" y="92" width="28" height="10" rx="3" fill="${sofaHighlight}" opacity="0.65"/>
  <!-- Armrests -->
  <rect x="68" y="88" width="9" height="22" rx="3" fill="${sofaShadow}"/>
  <rect x="163" y="88" width="9" height="22" rx="3" fill="${sofaShadow}"/>
  <!-- Accent Throw Pillows -->
  <rect x="79" y="84" width="11" height="10" rx="2.5" fill="${accent}" transform="rotate(-7 84 89)"/>
  <rect x="150" y="84" width="11" height="10" rx="2.5" fill="${cushion2}" transform="rotate(6 155 89)"/>
  <!-- Sofa Legs -->
  <line x1="74" y1="109" x2="73" y2="114" stroke="#1e293b" stroke-width="2"/>
  <line x1="166" y1="109" x2="167" y2="114" stroke="#1e293b" stroke-width="2"/>

  <!-- Minimalist Coffee Table -->
  <ellipse cx="120" cy="127" rx="28" ry="5" fill="#0f172a" opacity="0.14"/>
  <ellipse cx="120" cy="121" rx="26" ry="5.5" fill="${shadeHex(floor, 0.22)}" stroke="${shadeHex(floor, -0.25)}" stroke-width="1"/>
  <rect x="106" y="122" width="3" height="6" fill="#334155"/>
  <rect x="131" y="122" width="3" height="6" fill="#334155"/>
  <!-- Ceramic Vase on Table -->
  <ellipse cx="126" cy="118.5" rx="3.2" ry="4" fill="${accent}"/>

  <!-- Potted Indoor Monstera Plant (Right Corner) -->
  <rect x="179" y="96" width="13" height="13" rx="2.5" fill="${shadeHex(accent, -0.1)}"/>
  <ellipse cx="185" cy="90" rx="9" ry="7" fill="#3f6212" opacity="0.9"/>
  <ellipse cx="181" cy="84" rx="6" ry="5" fill="#4d7c0f"/>
  <ellipse cx="190" cy="85" rx="6" ry="5" fill="#65a30d"/>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
