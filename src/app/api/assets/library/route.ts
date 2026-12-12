import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns';
import https from 'node:https';
import { URL } from 'node:url';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // ignore
}

export type LibraryCategoryId =
  | 'all'
  | 'wallpaper_fabric'
  | 'wood_parquet'
  | 'marble_tile'
  | 'brick_plaster'
  | 'models_3d';

export interface OnlineLibraryItem {
  id: string;
  source: 'polyhaven' | 'ambientcg';
  kind: 'texture' | 'model';
  name: string;
  categories: string[];
  tags: string[];
  previewUrl: string;
  suggestedMaterialCategory?: 'wallpaper' | 'paint' | 'flooring' | 'ceiling';
  /** Present if already resolved; otherwise call ?resolveId=... */
  diffuseUrl?: string;
  normalUrl?: string;
  roughnessUrl?: string;
  modelUrl?: string;
}

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const textCache = new Map<string, CacheEntry<unknown>>();

const ALLOWED_PROXY_HOSTS = [
  'dl.polyhaven.org',
  'cdn.polyhaven.com',
  'cdn.polyhaven.org',
  'ambientcg.com',
  'cdn3.ambientcg.com',
  'acg-media.struffelproductions.com',
];

function isAllowedProxyHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return ALLOWED_PROXY_HOSTS.some((h) => lower === h || lower.endsWith(`.${h}`));
}

/**
 * IPv4-first HTTPS GET returning UTF-8 text (follows up to 3 redirects)
 */
function httpsGetText(urlString: string, timeoutMs = 12000, redirectsLeft = 3): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: 'GET',
        family: 4,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'ArchStudio-3D/1.0 (https://archstudio.uz)',
          Accept: 'application/json, text/plain, */*',
        },
      },
      (res) => {
        const status = res.statusCode || 200;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
          const nextUrl = new URL(res.headers.location, urlString).toString();
          res.resume();
          httpsGetText(nextUrl, timeoutMs, redirectsLeft - 1).then(resolve).catch(reject);
          return;
        }
        if (status >= 400) {
          res.resume();
          reject(new Error(`HTTP ${status} from ${parsed.hostname}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve(body));
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout fetching ${parsed.hostname}`));
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * IPv4-first HTTPS GET returning raw Buffer + content-type (for safe CORS asset proxying)
 */
function httpsGetBinary(
  urlString: string,
  timeoutMs = 20000,
  redirectsLeft = 3
): Promise<{ buffer: Buffer; contentType: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: 'GET',
        family: 4,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'ArchStudio-3D/1.0',
        },
      },
      (res) => {
        const status = res.statusCode || 200;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
          const nextUrl = new URL(res.headers.location, urlString).toString();
          res.resume();
          httpsGetBinary(nextUrl, timeoutMs, redirectsLeft - 1).then(resolve).catch(reject);
          return;
        }
        if (status >= 400) {
          res.resume();
          reject(new Error(`Proxy HTTP ${status}`));
          return;
        }
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () =>
          resolve({
            buffer: Buffer.concat(chunks),
            contentType: res.headers['content-type'] || 'application/octet-stream',
          })
        );
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Asset proxy timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

async function cachedJson<T>(key: string, url: string, timeoutMs = 12000): Promise<T> {
  const hit = textCache.get(key);
  if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) {
    return hit.data as T;
  }
  const raw = await httpsGetText(url, timeoutMs);
  const parsed = JSON.parse(raw) as T;
  textCache.set(key, { data: parsed, fetchedAt: Date.now() });
  return parsed;
}

interface PolyHavenRawAsset {
  name?: string;
  categories?: string[];
  tags?: string[];
  download_count?: number;
}

function inferMaterialCategory(
  text: string
): 'wallpaper' | 'flooring' | 'ceiling' {
  const s = text.toLowerCase();
  if (
    s.includes('wood') ||
    s.includes('plank') ||
    s.includes('parquet') ||
    s.includes('floor') ||
    s.includes('marble') ||
    s.includes('tile') ||
    s.includes('terrazzo') ||
    s.includes('travertine') ||
    s.includes('carpet') ||
    s.includes('slate') ||
    s.includes('stone')
  ) {
    return 'flooring';
  }
  return 'wallpaper';
}

function matchesCategoryFilter(item: OnlineLibraryItem, category: LibraryCategoryId): boolean {
  if (category === 'all') return true;
  if (category === 'models_3d') return item.kind === 'model';
  if (item.kind !== 'texture') return false;

  const hay = `${item.id} ${item.name} ${item.categories.join(' ')} ${item.tags.join(' ')}`.toLowerCase();
  switch (category) {
    case 'wallpaper_fabric':
      return /(fabric|cloth|linen|wool|carpet|rug|wallpaper|woven|cotton|velvet|leather|canvas|pattern)/.test(
        hay
      );
    case 'wood_parquet':
      return /(wood|parquet|plank|oak|walnut|laminate|timber|floor_wood|herringbone|lumber)/.test(
        hay
      );
    case 'marble_tile':
      return /(marble|tile|ceramic|porcelain|travertine|terrazzo|granite|stone|mosaic|slate)/.test(
        hay
      );
    case 'brick_plaster':
      return /(brick|plaster|stucco|concrete|wall|cement|mortar|gypsum)/.test(hay);
    default:
      return true;
  }
}

function isInteriorRelevantModel(id: string, asset: PolyHavenRawAsset): boolean {
  const hay = `${id} ${asset.name || ''} ${(asset.categories || []).join(' ')} ${(asset.tags || []).join(' ')}`.toLowerCase();
  return /(furniture|chair|sofa|couch|table|lamp|light|plant|pot|shelf|cabinet|desk|bed|vase|clock|frame|mirror|decor|appliance|indoor|interior|armchair|stool|bench|rug|curtain)/.test(
    hay
  );
}

async function fetchPolyHavenItems(
  kind: 'textures' | 'models',
  category: LibraryCategoryId,
  q: string,
  limit: number
): Promise<OnlineLibraryItem[]> {
  const raw = await cachedJson<Record<string, PolyHavenRawAsset>>(
    `ph_${kind}`,
    `https://api.polyhaven.com/assets?type=${kind}`,
    12000
  );

  const query = q.trim().toLowerCase();
  const entries = Object.entries(raw);
  const scored: Array<{ item: OnlineLibraryItem; score: number }> = [];

  for (const [id, info] of entries) {
    if (kind === 'models' && !query && !isInteriorRelevantModel(id, info)) {
      continue;
    }

    const name = info.name || id.replace(/_/g, ' ');
    const cats = info.categories || [];
    const tags = info.tags || [];
    const item: OnlineLibraryItem = {
      id,
      source: 'polyhaven',
      kind: kind === 'models' ? 'model' : 'texture',
      name,
      categories: cats,
      tags,
      previewUrl: `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?height=220`,
      suggestedMaterialCategory:
        kind === 'textures' ? inferMaterialCategory(`${id} ${name} ${cats.join(' ')}`) : undefined,
    };

    if (!matchesCategoryFilter(item, category)) continue;

    if (query) {
      const hay = `${id} ${name} ${cats.join(' ')} ${tags.join(' ')}`.toLowerCase();
      if (!hay.includes(query)) continue;
    }

    scored.push({
      item,
      score: info.download_count || 0,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

interface AmbientCgAssetRaw {
  assetId?: string;
  displayName?: string;
  displayCategory?: string;
  tags?: string[];
  previewImage?: Record<string, string>;
  downloadFolders?: {
    default?: {
      downloadFiletypeCategories?: {
        zip?: {
          downloads?: Array<{
            attribute?: string;
            downloadLink?: string;
          }>;
        };
      };
    };
  };
}

function categoryToAmbientCgQuery(category: LibraryCategoryId, q: string): string {
  if (q.trim()) return q.trim();
  switch (category) {
    case 'wallpaper_fabric':
      return 'Fabric';
    case 'wood_parquet':
      return 'WoodFloor';
    case 'marble_tile':
      return 'Marble';
    case 'brick_plaster':
      return 'Plaster';
    default:
      return 'WoodFloor';
  }
}

async function fetchAmbientCgItems(
  category: LibraryCategoryId,
  q: string,
  limit: number
): Promise<OnlineLibraryItem[]> {
  if (category === 'models_3d') return [];
  const searchTerm = categoryToAmbientCgQuery(category, q);
  const url = `https://ambientcg.com/api/v2/full_json?type=Material&limit=${Math.min(
    30,
    limit
  )}&include=previewData,downloadData&q=${encodeURIComponent(searchTerm)}`;

  const raw = await cachedJson<{ foundAssets?: AmbientCgAssetRaw[] }>(
    `acg_${searchTerm.toLowerCase()}`,
    url,
    12000
  );

  const list = raw.foundAssets || [];
  return list
    .filter((a) => Boolean(a.assetId))
    .slice(0, limit)
    .map((a) => {
      const id = a.assetId as string;
      const previewMap = a.previewImage || {};
      const previewUrl =
        previewMap['256-JPG-242424'] ||
        previewMap['256-PNG'] ||
        previewMap['512-JPG-242424'] ||
        Object.values(previewMap)[0] ||
        `https://ambientcg.com/get?file=${id}_PREVIEW.jpg`;

      // AmbientCG serves high-res 1K preview / color images cleanly; also expose color JPG preview as instant diffuse
      const diffuseCandidate =
        previewMap['1024-JPG-FFFFFF'] ||
        previewMap['512-JPG-FFFFFF'] ||
        previewMap['512-JPG-242424'] ||
        previewUrl;

      const name = a.displayName || id;
      const cats = a.displayCategory ? [a.displayCategory] : [];
      return {
        id,
        source: 'ambientcg' as const,
        kind: 'texture' as const,
        name,
        categories: cats,
        tags: a.tags || [],
        previewUrl,
        diffuseUrl: diffuseCandidate,
        suggestedMaterialCategory: inferMaterialCategory(`${id} ${name} ${cats.join(' ')}`),
      };
    });
}

function extractUrlFromPolyHavenMap(node: unknown): string | undefined {
  if (!node || typeof node !== 'object') return undefined;
  const obj = node as Record<string, unknown>;
  // Prefer 1k -> jpg -> url, then png, then 2k
  for (const res of ['1k', '2k']) {
    const resNode = obj[res] as Record<string, unknown> | undefined;
    if (!resNode) continue;
    for (const fmt of ['jpg', 'png']) {
      const fmtNode = resNode[fmt] as { url?: string } | undefined;
      if (fmtNode?.url) return fmtNode.url;
    }
  }
  return undefined;
}

async function resolvePolyHavenAsset(
  id: string,
  kind: 'texture' | 'model'
): Promise<{
  id: string;
  kind: 'texture' | 'model';
  diffuseUrl?: string;
  normalUrl?: string;
  roughnessUrl?: string;
  modelUrl?: string;
  previewUrl: string;
}> {
  const files = await cachedJson<Record<string, unknown>>(
    `ph_files_${id}`,
    `https://api.polyhaven.com/files/${encodeURIComponent(id)}`,
    12000
  );

  const previewUrl = `https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?height=256`;

  if (kind === 'model') {
    // Prefer gltf -> 1k -> gltf -> url (or 2k), or glb if present
    const gltfNode = files.gltf as Record<string, unknown> | undefined;
    let modelUrl: string | undefined;
    if (gltfNode) {
      for (const res of ['1k', '2k']) {
        const resNode = gltfNode[res] as Record<string, { url?: string }> | undefined;
        if (resNode?.glb?.url) {
          modelUrl = resNode.glb.url;
          break;
        }
        if (resNode?.gltf?.url) {
          modelUrl = resNode.gltf.url;
          break;
        }
      }
    }
    return { id, kind, modelUrl, previewUrl };
  }

  const diffuseUrl =
    extractUrlFromPolyHavenMap(files.Diffuse) ||
    extractUrlFromPolyHavenMap(files.col_1) ||
    extractUrlFromPolyHavenMap(files.Albedo);
  const normalUrl =
    extractUrlFromPolyHavenMap(files.nor_gl) || extractUrlFromPolyHavenMap(files.Nor_gl);
  const roughnessUrl =
    extractUrlFromPolyHavenMap(files.Rough) || extractUrlFromPolyHavenMap(files.rough_ao);

  return {
    id,
    kind,
    diffuseUrl,
    normalUrl,
    roughnessUrl,
    previewUrl,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Mode 1: Allowlisted CORS proxy for Three.js TextureLoader / GLTFLoader
    const proxyUrl = searchParams.get('proxyUrl');
    if (proxyUrl) {
      let parsed: URL;
      try {
        parsed = new URL(proxyUrl);
      } catch {
        return NextResponse.json({ error: 'Invalid proxyUrl' }, { status: 400 });
      }
      if (parsed.protocol !== 'https:' || !isAllowedProxyHost(parsed.hostname)) {
        return NextResponse.json({ error: 'Host not allowlisted for CC0 asset proxy' }, { status: 403 });
      }
      const { buffer, contentType } = await httpsGetBinary(proxyUrl);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=86400',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    // Mode 2: Resolve verified 1K PBR map URLs or GLTF/GLB URL for a specific asset
    const resolveId = searchParams.get('resolveId');
    if (resolveId) {
      const source = (searchParams.get('source') || 'polyhaven') as 'polyhaven' | 'ambientcg';
      const kind = (searchParams.get('kind') === 'model' ? 'model' : 'texture') as
        | 'texture'
        | 'model';

      if (source === 'polyhaven') {
        const resolved = await resolvePolyHavenAsset(resolveId, kind);
        return NextResponse.json({ ok: true, resolved });
      }

      // AmbientCG resolve fallback
      return NextResponse.json({
        ok: true,
        resolved: {
          id: resolveId,
          kind: 'texture',
          diffuseUrl: `https://ambientcg.com/get?file=${encodeURIComponent(resolveId)}_PREVIEW.jpg`,
          previewUrl: `https://ambientcg.com/get?file=${encodeURIComponent(resolveId)}_PREVIEW.jpg`,
        },
      });
    }

    // Mode 3: Search / browse catalog
    const source = (searchParams.get('source') || 'all') as 'all' | 'polyhaven' | 'ambientcg';
    const kindParam = (searchParams.get('kind') || 'textures') as 'textures' | 'models';
    const category = (searchParams.get('category') ||
      (kindParam === 'models' ? 'models_3d' : 'all')) as LibraryCategoryId;
    const q = searchParams.get('q') || '';
    const limit = Math.min(36, Math.max(6, Number(searchParams.get('limit') || 24)));

    const items: OnlineLibraryItem[] = [];
    const warnings: string[] = [];

    const effectiveKind = category === 'models_3d' ? 'models' : kindParam;

    if (source === 'all' || source === 'polyhaven') {
      try {
        const phItems = await fetchPolyHavenItems(
          effectiveKind,
          category,
          q,
          source === 'all' && effectiveKind === 'textures' ? Math.ceil(limit * 0.65) : limit
        );
        items.push(...phItems);
      } catch (err) {
        warnings.push(`Poly Haven: ${(err as Error).message}`);
      }
    }

    if ((source === 'all' || source === 'ambientcg') && effectiveKind === 'textures') {
      try {
        const acgItems = await fetchAmbientCgItems(
          category,
          q,
          source === 'all' ? Math.ceil(limit * 0.45) : limit
        );
        items.push(...acgItems);
      } catch (err) {
        warnings.push(`AmbientCG: ${(err as Error).message}`);
      }
    }

    return NextResponse.json({
      ok: true,
      count: items.length,
      items,
      warnings,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: (err as Error).message || 'Failed to query CC0 asset library',
        items: [],
      },
      { status: 500 }
    );
  }
}
