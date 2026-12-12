import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { MaterialItem, getMaterialById } from '@/data/materials';
import { useAssetManifest } from '@/lib/assetManifest';
import { buildEmbossedBumpCanvas, buildFlutedSlatBumpCanvas } from '@/lib/seamlessTexture';

// Cache for base procedural CanvasTextures keyed by materialId
const baseTextureCache = new Map<string, THREE.CanvasTexture>();

// Bounded LRU caches for loaded PBR Image textures & generated embossed bump textures
// Prevents GPU memory bloat when users rapidly browse 70+ wallpapers, 140+ floors & 76 doors!
const MAX_CACHED_IMAGE_TEXTURES = 64;
const MAX_CACHED_BUMP_TEXTURES = 40;
const imageTextureCache = new Map<string, Promise<THREE.Texture>>();
const resolvedImageTextures = new Map<string, THREE.Texture>();
const generatedBumpCache = new Map<string, THREE.CanvasTexture>();

// Global R3F scene invalidator bridge so async texture loads always trigger an instant frame render
const sceneInvalidators = new Set<() => void>();

export function registerSceneInvalidator(fn: () => void): () => void {
  sceneInvalidators.add(fn);
  return () => {
    sceneInvalidators.delete(fn);
  };
}

export function triggerSceneInvalidate(): void {
  sceneInvalidators.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore disposed canvas invalidators
    }
  });
}

function touchLru<K, V extends THREE.Texture>(map: Map<K, V>, key: K, maxSize: number): V | undefined {
  const val = map.get(key);
  if (!val) return undefined;
  // Refresh recency by re-inserting at end of Map
  map.delete(key);
  map.set(key, val);
  while (map.size > maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestTex = map.get(oldestKey);
    map.delete(oldestKey);
    oldestTex?.dispose();
  }
  return val;
}

function setLru<K, V extends THREE.Texture>(map: Map<K, V>, key: K, val: V, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, val);
  while (map.size > maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestTex = map.get(oldestKey);
    map.delete(oldestKey);
    imageTextureCache.delete(oldestKey as unknown as string);
    oldestTex?.dispose();
  }
}

const sharedTextureLoader = new THREE.TextureLoader();
sharedTextureLoader.setCrossOrigin('anonymous');

/**
 * Wraps remote CC0 URLs (Poly Haven / AmbientCG) through our allowlisted same-origin CORS proxy
 * while keeping local `/assets/...` paths and `data:` / `blob:` URLs direct.
 */
export function resolveRenderableTextureUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  if (url.startsWith('https://')) {
    return `/api/assets/library?proxyUrl=${encodeURIComponent(url)}`;
  }
  return url;
}

function getCachedImageTextureSync(url: string | undefined, isSRGB: boolean): THREE.Texture | null {
  if (!url) return null;
  const safeUrl = resolveRenderableTextureUrl(url);
  const key = `${isSRGB ? 'srgb' : 'lin'}::${safeUrl}`;
  if (resolvedImageTextures.has(key)) {
    return touchLru(resolvedImageTextures, key, MAX_CACHED_IMAGE_TEXTURES) ?? null;
  }
  return null;
}

export function loadImageTexture(url: string, isSRGB: boolean): Promise<THREE.Texture> {
  const safeUrl = resolveRenderableTextureUrl(url);
  const key = `${isSRGB ? 'srgb' : 'lin'}::${safeUrl}`;

  if (resolvedImageTextures.has(key)) {
    return Promise.resolve(touchLru(resolvedImageTextures, key, MAX_CACHED_IMAGE_TEXTURES)!);
  }
  if (imageTextureCache.has(key)) {
    return imageTextureCache.get(key)!;
  }

  const p = new Promise<THREE.Texture>((resolve, reject) => {
    if (typeof window === 'undefined') {
      sharedTextureLoader.load(
        safeUrl,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.anisotropy = 8;
          tex.needsUpdate = true;
          setLru(resolvedImageTextures, key, tex, MAX_CACHED_IMAGE_TEXTURES);
          triggerSceneInvalidate();
          resolve(tex);
        },
        undefined,
        (err) => {
          imageTextureCache.delete(key);
          reject(err);
        }
      );
      return;
    }

    // Use Image + img.decode() so pixels are 100% GPU-ready before resolving (zero white flash!)
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const finalize = () => {
      const tex = new THREE.Texture(img);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 8;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      setLru(resolvedImageTextures, key, tex, MAX_CACHED_IMAGE_TEXTURES);
      triggerSceneInvalidate();
      resolve(tex);
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(finalize)
          .catch(finalize);
      } else {
        finalize();
      }
    };

    img.onerror = (err) => {
      imageTextureCache.delete(key);
      reject(err);
    };

    img.src = safeUrl;
  });

  imageTextureCache.set(key, p);
  return p;
}

/**
 * Gently preloads lightweight preview textures for the currently visible catalog tab
 * so clicking any floor/wallpaper/door swaps in <50ms with zero white flash.
 */
export function preloadImageUrls(urls: Array<string | undefined>, limit = 16): void {
  if (typeof window === 'undefined') return;
  let queued = 0;
  for (const url of urls) {
    if (!url || queued >= limit) continue;
    const safeUrl = resolveRenderableTextureUrl(url);
    const key = `srgb::${safeUrl}`;
    if (resolvedImageTextures.has(key) || imageTextureCache.has(key)) continue;
    queued++;
    loadImageTexture(url, true).catch(() => {
      // Ignore individual preload failures
    });
  }
}

function getOrCreateBumpFromDiffuse(
  url: string,
  diffuseTex: THREE.Texture,
  ribCount?: number
): THREE.CanvasTexture | null {
  const cacheKey = ribCount !== undefined ? `${url}::rib${ribCount}` : url;
  if (generatedBumpCache.has(cacheKey)) {
    return touchLru(generatedBumpCache, cacheKey, MAX_CACHED_BUMP_TEXTURES)!;
  }
  const img = diffuseTex.image as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!img || typeof document === 'undefined') return null;
  try {
    const bumpCanvas =
      ribCount !== undefined
        ? buildFlutedSlatBumpCanvas(img, ribCount, 512)
        : buildEmbossedBumpCanvas(img, 512);
    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.colorSpace = THREE.NoColorSpace;
    bumpTex.anisotropy = 8;
    bumpTex.needsUpdate = true;
    setLru(generatedBumpCache, cacheKey, bumpTex, MAX_CACHED_BUMP_TEXTURES);
    return bumpTex;
  } catch {
    return null;
  }
}

function cloneWithRepeat(
  base: THREE.Texture,
  repeatX: number,
  repeatY: number,
  isSRGB: boolean,
  offsetX = 0,
  offsetY = 0,
  wrapMode: THREE.Wrapping = THREE.RepeatWrapping
): THREE.Texture {
  const cloned = base.clone();
  cloned.wrapS = wrapMode;
  cloned.wrapT = wrapMode;
  cloned.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  cloned.anisotropy = 8;
  cloned.repeat.set(Math.max(0.05, repeatX), Math.max(0.05, repeatY));
  cloned.offset.set(offsetX, offsetY);
  cloned.needsUpdate = true;
  return cloned;
}

/**
 * Generate a procedural seamless texture canvas for a MaterialItem
 */
export function generateProceduralCanvas(material: MaterialItem): HTMLCanvasElement {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const baseCol = material.color;
  const secCol = material.secondaryColor || '#334155';

  // Base fill
  ctx.fillStyle = baseCol;
  ctx.fillRect(0, 0, size, size);

  switch (material.pattern) {
    case 'stripes': {
      const stripeCount = 16;
      const stripeW = size / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        if (i % 2 === 1) {
          ctx.fillStyle = secCol;
          ctx.fillRect(i * stripeW, 0, stripeW, size);
        } else {
          ctx.fillStyle = secCol + '44';
          ctx.fillRect(i * stripeW + stripeW / 2 - 1, 0, 2, size);
        }
      }
      break;
    }

    case 'wood_planks': {
      const plankCount = 8;
      const plankH = size / plankCount;
      for (let i = 0; i < plankCount; i++) {
        const y = i * plankH;
        const alpha = ((i % 3) * 0.05).toFixed(2);
        ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.fillRect(0, y, size, plankH);

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          ctx.beginPath();
          const gy = y + 8 + g * (plankH / 7);
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(size * 0.3, gy + 3, size * 0.7, gy - 3, size, gy);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(0, y + plankH - 2, size, 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect(0, y, size, 1);
      }
      break;
    }

    case 'herringbone': {
      const blockW = 64;
      const blockH = 32;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 2;

      for (let y = 0; y < size + blockH; y += blockH) {
        for (let x = 0; x < size + blockW; x += blockW) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = (x / blockW + y / blockH) % 2 === 0 ? baseCol : secCol;
          ctx.fillRect(-blockW / 2, -blockH / 2, blockW, blockH);
          ctx.strokeRect(-blockW / 2, -blockH / 2, blockW, blockH);
          ctx.restore();
        }
      }
      break;
    }

    case 'chevron_wood': {
      const colW = 64;
      const rowH = 32;
      for (let col = 0; col < size / colW + 1; col++) {
        const x0 = col * colW;
        const dir = col % 2 === 0 ? 1 : -1;
        for (let row = -1; row < size / rowH + 2; row++) {
          const y0 = row * rowH;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + colW, y0 + dir * 22);
          ctx.lineTo(x0 + colW, y0 + rowH + dir * 22);
          ctx.lineTo(x0, y0 + rowH);
          ctx.closePath();
          ctx.fillStyle = (row + col) % 2 === 0 ? baseCol : secCol;
          ctx.fill();
          ctx.strokeStyle = 'rgba(60, 35, 15, 0.24)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      break;
    }

    case 'brick': {
      const rowCount = 16;
      const rowH = size / rowCount;
      const colW = size / 4;
      ctx.fillStyle = secCol;
      ctx.fillRect(0, 0, size, size);

      for (let r = 0; r < rowCount; r++) {
        const y = r * rowH;
        const offsetX = (r % 2) * (colW / 2);
        for (let x = -colW; x < size + colW; x += colW) {
          ctx.fillStyle = baseCol;
          ctx.fillRect(x + offsetX + 2, y + 2, colW - 4, rowH - 4);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
          ctx.fillRect(x + offsetX + 2, y + rowH / 2, colW - 4, rowH / 2 - 4);
        }
      }
      break;
    }

    case 'marble_tile':
    case 'calacatta_gold': {
      const isGold = material.pattern === 'calacatta_gold';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.strokeStyle = isGold ? 'rgba(196, 158, 72, 0.45)' : secCol + '88';
        ctx.lineWidth = isGold ? 3 : 2;
        const startX = (i * 90) % size;
        ctx.moveTo(startX, 0);
        ctx.bezierCurveTo(
          startX + 80,
          size * 0.4,
          startX - 60,
          size * 0.7,
          (startX + 120) % size,
          size
        );
        ctx.stroke();

        ctx.beginPath();
        ctx.strokeStyle = isGold ? 'rgba(148, 134, 114, 0.28)' : secCol + '44';
        ctx.lineWidth = 1.2;
        ctx.moveTo(startX + 40, size * 0.4);
        ctx.lineTo(startX + 120, size * 0.6);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, size - 4, size - 4);
      break;
    }

    case 'terrazzo': {
      const chips = ['#8d7b68', '#c8b6a6', '#5c544e', '#d6ccc2', '#b08968', '#3d405b'];
      let seed = 42;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 240; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const r = 4 + rand() * 14;
        const sides = 3 + Math.floor(rand() * 4);
        ctx.beginPath();
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2 + rand() * 0.6;
          const px = cx + Math.cos(ang) * r;
          const py = cy + Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = chips[i % chips.length];
        ctx.globalAlpha = 0.65;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
      break;
    }

    case 'mosaic_hex': {
      const r = 24;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      ctx.fillStyle = secCol;
      ctx.fillRect(0, 0, size, size);
      for (let row = -1; row < size / dy + 2; row++) {
        for (let col = -1; col < size / dx + 2; col++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI / 3) * i;
            const px = cx + Math.cos(ang) * (r - 2.2);
            const py = cy + Math.sin(ang) * (r - 2.2);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = (row + col) % 5 === 0 ? '#dbe3ec' : baseCol;
          ctx.fill();
        }
      }
      break;
    }

    case 'ceramic_tile': {
      const tileCount = 4;
      const tileW = size / tileCount;
      ctx.fillStyle = secCol;
      ctx.fillRect(0, 0, size, size);

      for (let r = 0; r < tileCount; r++) {
        for (let c = 0; c < tileCount; c++) {
          const x = c * tileW;
          const y = r * tileW;
          const pad = 4;
          ctx.fillStyle = baseCol;
          ctx.fillRect(x + pad, y + pad, tileW - pad * 2, tileW - pad * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
          ctx.fillRect(x + pad, y + pad, tileW - pad * 2, 2);
          ctx.fillRect(x + pad, y + pad, 2, tileW - pad * 2);
        }
      }
      break;
    }

    case 'acoustic_slats': {
      const slatCount = 12;
      const slatW = size / slatCount;
      ctx.fillStyle = secCol;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < slatCount; i++) {
        const x = i * slatW;
        const pad = 6;
        ctx.fillStyle = baseCol;
        ctx.fillRect(x + pad, 0, slatW - pad * 2, size);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(x + pad, 0, 2, size);
      }
      break;
    }

    case 'geometric_3d': {
      const step = 64;
      for (let y = 0; y < size + step; y += step) {
        for (let x = 0; x < size + step; x += step) {
          const ox = (Math.floor(y / step) % 2) * (step / 2);
          const cx = x + ox;
          const cy = y;
          // Top facet
          ctx.beginPath();
          ctx.moveTo(cx, cy - step / 2);
          ctx.lineTo(cx + step / 2, cy - step / 4);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx - step / 2, cy - step / 4);
          ctx.closePath();
          ctx.fillStyle = baseCol;
          ctx.fill();
          // Left facet
          ctx.beginPath();
          ctx.moveTo(cx - step / 2, cy - step / 4);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy + step / 2);
          ctx.lineTo(cx - step / 2, cy + step / 4);
          ctx.closePath();
          ctx.fillStyle = secCol + '55';
          ctx.fill();
          // Right facet
          ctx.beginPath();
          ctx.moveTo(cx + step / 2, cy - step / 4);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy + step / 2);
          ctx.lineTo(cx + step / 2, cy + step / 4);
          ctx.closePath();
          ctx.fillStyle = secCol + '99';
          ctx.fill();
        }
      }
      break;
    }

    case 'gold_botanical': {
      ctx.strokeStyle = secCol;
      ctx.lineWidth = 2;
      const step = 128;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const cx = x + step / 2;
          const cy = y + step * 0.82;
          for (let f = -3; f <= 3; f++) {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.quadraticCurveTo(cx + f * 12, cy - 38, cx + f * 18, cy - 86 + Math.abs(f) * 8);
            ctx.stroke();
          }
        }
      }
      break;
    }

    case 'silk_damask':
    case 'damask': {
      ctx.fillStyle = secCol + '55';
      const step = 64;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          ctx.beginPath();
          ctx.arc(x + step / 2, y + step / 2, 16, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(x + step / 2, y + step / 2, 9, 0, Math.PI * 2);
          ctx.fillStyle = baseCol;
          ctx.fill();
          ctx.fillStyle = secCol + '55';
        }
      }
      break;
    }

    case 'plaster':
    default: {
      const imgData = ctx.getImageData(0, 0, size, size);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * 16;
        data[i] = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
      }
      ctx.putImageData(imgData, 0, 0);
      break;
    }
  }

  return canvas;
}

/**
 * Get or create cached CanvasTexture for a material
 */
export function getBaseTexture(materialId: string): THREE.CanvasTexture {
  if (baseTextureCache.has(materialId)) {
    return baseTextureCache.get(materialId)!;
  }

  const mat = getMaterialById(materialId);
  const canvas = generateProceduralCanvas(mat);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;

  baseTextureCache.set(materialId, texture);
  return texture;
}

/**
 * Return an instantiated texture with world-space tiling (repeating)
 * so textures NEVER stretch regardless of geometry size!
 */
export function getScaledTexture(
  materialId: string,
  widthMeters: number,
  heightMeters: number,
  uvOffset?: { uMeters: number; vMeters: number }
): THREE.CanvasTexture {
  const base = getBaseTexture(materialId);
  const mat = getMaterialById(materialId);
  const tileW = Math.max(0.2, mat.tileSizeMeters || 1.0);
  const tileH = Math.max(0.2, mat.tileHeightMeters || tileW);
  const wrapMode =
    mat.seamlessWrap === 'mirrored' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;

  const cloned = base.clone();
  cloned.wrapS = wrapMode;
  cloned.wrapT = wrapMode;
  cloned.anisotropy = 8;
  cloned.repeat.set(Math.max(0.05, widthMeters / tileW), Math.max(0.05, heightMeters / tileH));
  if (uvOffset) {
    cloned.offset.set(uvOffset.uMeters / tileW, uvOffset.vMeters / tileH);
  }
  cloned.needsUpdate = true;
  return cloned;
}

export interface ResolvedPbrMaps {
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  bumpMap: THREE.Texture | null;
  bumpScale: number;
  isRealPbr: boolean;
}

/**
 * React hook that resolves real multi-map PBR textures (from classic damask rolls,
 * custom uploads, CC0 Poly Haven / AmbientCG, or local public/assets/manifest.json)
 * with continuous world-space UV tiling & optional embossed bump relief.
 */
export function usePbrMaterialMaps(
  material: MaterialItem,
  widthMeters: number,
  heightMeters: number,
  uvOffset?: { uMeters: number; vMeters: number }
): ResolvedPbrMaps {
  const manifest = useAssetManifest();
  const manifestEntry = manifest.textures[material.id];

  const diffuseUrl = material.diffuseUrl || manifestEntry?.diffuseUrl;
  const previewUrl = material.previewUrl;
  const normalUrl = material.normalUrl || manifestEntry?.normalUrl;
  const roughnessUrl = material.roughnessUrl || manifestEntry?.roughnessUrl;

  const tileW = Math.max(0.2, material.tileSizeMeters || 1.0);
  const tileH = Math.max(0.2, material.tileHeightMeters || tileW);
  const repeatX = Math.max(0.05, widthMeters / tileW);
  const repeatY = Math.max(0.05, heightMeters / tileH);
  const offsetX = (uvOffset?.uMeters ?? 0) / tileW;
  const offsetY = (uvOffset?.vMeters ?? 0) / tileH;
  const wrapMode =
    material.seamlessWrap === 'mirrored' ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;

  const loadKey = diffuseUrl ? `${diffuseUrl}|${normalUrl || ''}|${roughnessUrl || ''}` : '';

  // Bump version state when async decode finishes; synchronous cache lookup happens directly in useMemo
  const [, setLoadTick] = useState(0);

  useEffect(() => {
    if (!diffuseUrl) return;

    let cancelled = false;

    // 1. Progressive fast preview (256px) if HD diffuse is not cached yet -> instant swap (<50ms)
    const hdCached = Boolean(getCachedImageTextureSync(diffuseUrl, true));
    if (!hdCached && previewUrl && previewUrl !== diffuseUrl) {
      loadImageTexture(previewUrl, true)
        .then(() => {
          if (cancelled) return;
          setLoadTick((t) => t + 1);
          triggerSceneInvalidate();
        })
        .catch(() => {
          // Ignore preview fetch errors; HD fetch below still runs
        });
    }

    // 2. Full HD seamless texture + optional PBR normal/roughness maps
    Promise.all([
      loadImageTexture(diffuseUrl, true).catch(() => null),
      normalUrl ? loadImageTexture(normalUrl, false).catch(() => null) : Promise.resolve(null),
      roughnessUrl ? loadImageTexture(roughnessUrl, false).catch(() => null) : Promise.resolve(null),
    ]).then(([diff]) => {
      if (cancelled) return;
      if (diff) {
        setLoadTick((t) => t + 1);
        triggerSceneInvalidate();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [diffuseUrl, previewUrl, normalUrl, roughnessUrl, loadKey]);

  // Resolve synchronously from decoded LRU cache (HD first, then fast preview fallback — NEVER blank white!)
  const syncDiff = diffuseUrl
    ? getCachedImageTextureSync(diffuseUrl, true) ||
      (previewUrl ? getCachedImageTextureSync(previewUrl, true) : null)
    : null;
  const syncNorm = normalUrl ? getCachedImageTextureSync(normalUrl, false) : null;
  const syncRough = roughnessUrl ? getCachedImageTextureSync(roughnessUrl, false) : null;
  const activeDiffUrl =
    diffuseUrl && getCachedImageTextureSync(diffuseUrl, true) ? diffuseUrl : previewUrl || diffuseUrl;

  const result = useMemo<ResolvedPbrMaps>(() => {
    if (diffuseUrl && syncDiff) {
      const isWallPanel = material.category === 'wallpanel';
      const wantsBump =
        !syncNorm &&
        (isWallPanel ||
          Boolean(material.bumpScale) ||
          material.subcategory === 'classic_damask' ||
          material.category === 'wallpaper');
      const baseBump =
        wantsBump && activeDiffUrl
          ? getOrCreateBumpFromDiffuse(
              activeDiffUrl,
              syncDiff,
              isWallPanel ? material.ribCount ?? 16 : undefined
            )
          : null;

      return {
        map: cloneWithRepeat(syncDiff, repeatX, repeatY, true, offsetX, offsetY, wrapMode),
        normalMap: syncNorm
          ? cloneWithRepeat(syncNorm, repeatX, repeatY, false, offsetX, offsetY, wrapMode)
          : null,
        roughnessMap: syncRough
          ? cloneWithRepeat(syncRough, repeatX, repeatY, false, offsetX, offsetY, wrapMode)
          : null,
        bumpMap: baseBump
          ? cloneWithRepeat(baseBump, repeatX, repeatY, false, offsetX, offsetY, wrapMode)
          : null,
        bumpScale: material.bumpScale ?? (isWallPanel ? 0.036 : wantsBump ? 0.015 : 0),
        isRealPbr: true,
      };
    }

    if (material.type === 'procedural') {
      return {
        map: getScaledTexture(material.id, widthMeters, heightMeters, uvOffset),
        normalMap: null,
        roughnessMap: null,
        bumpMap: null,
        bumpScale: 0,
        isRealPbr: false,
      };
    }

    // While an uncached real PBR texture is decoding for the very first time,
    // return isRealPbr: false so the mesh shows material.color (its true hex swatch), NEVER pure #ffffff!
    return {
      map: null,
      normalMap: null,
      roughnessMap: null,
      bumpMap: null,
      bumpScale: 0,
      isRealPbr: false,
    };
  }, [
    diffuseUrl,
    activeDiffUrl,
    syncDiff,
    syncNorm,
    syncRough,
    repeatX,
    repeatY,
    offsetX,
    offsetY,
    wrapMode,
    material.type,
    material.id,
    material.bumpScale,
    material.ribCount,
    material.subcategory,
    material.category,
    widthMeters,
    heightMeters,
    uvOffset,
  ]);

  useEffect(() => {
    triggerSceneInvalidate();
    return () => {
      result.map?.dispose();
      result.normalMap?.dispose();
      result.roughnessMap?.dispose();
      result.bumpMap?.dispose();
    };
  }, [result]);

  return result;
}

/**
 * React hook for loading a crisp non-tiling 1:1 door leaf image texture
 * with zero white flash (progressive thumb -> HD leaf + synchronous cache + invalidate).
 */
export function useDoorLeafTexture(
  leafUrl?: string,
  previewUrl?: string
): { map: THREE.Texture | null; isLoaded: boolean } {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!leafUrl) return;
    let cancelled = false;

    const hdCached = Boolean(getCachedImageTextureSync(leafUrl, true));
    if (!hdCached && previewUrl && previewUrl !== leafUrl) {
      loadImageTexture(previewUrl, true)
        .then(() => {
          if (cancelled) return;
          setTick((t) => t + 1);
          triggerSceneInvalidate();
        })
        .catch(() => {});
    }

    loadImageTexture(leafUrl, true)
      .then(() => {
        if (cancelled) return;
        setTick((t) => t + 1);
        triggerSceneInvalidate();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [leafUrl, previewUrl]);

  const baseTex = leafUrl
    ? getCachedImageTextureSync(leafUrl, true) ||
      (previewUrl ? getCachedImageTextureSync(previewUrl, true) : null)
    : null;

  const map = useMemo(() => {
    if (!baseTex) return null;
    const cloned = baseTex.clone();
    cloned.wrapS = THREE.ClampToEdgeWrapping;
    cloned.wrapT = THREE.ClampToEdgeWrapping;
    cloned.colorSpace = THREE.SRGBColorSpace;
    cloned.anisotropy = 8;
    cloned.repeat.set(1, 1);
    cloned.offset.set(0, 0);
    cloned.needsUpdate = true;
    return cloned;
  }, [baseTex]);

  useEffect(() => {
    triggerSceneInvalidate();
    return () => {
      map?.dispose();
    };
  }, [map]);

  return { map, isLoaded: Boolean(map) };
}
