#!/usr/bin/env node
/**
 * ArchStudio 3D — Local CC0 Asset Auto-Downloader (Zero Dependencies)
 *
 * Run once from your terminal:
 *   node scripts/download-assets.mjs
 *
 * Queries the live Poly Haven CC0 API (api.polyhaven.com), downloads lightweight
 * 1K JPG PBR maps (diffuse, normal, roughness) and self-contained GLTF/GLB
 * interior models into public/assets/, and writes public/assets/manifest.json.
 * ArchStudio 3D automatically reads manifest.json on startup and upgrades
 * matching materials and 3D furniture items seamlessly.
 */

import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { URL } from 'node:url';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // ignore
}

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'public', 'assets');
const TEXTURES_DIR = path.join(ASSETS_DIR, 'textures');
const MODELS_DIR = path.join(ASSETS_DIR, 'models');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'manifest.json');

fs.mkdirSync(TEXTURES_DIR, { recursive: true });
fs.mkdirSync(MODELS_DIR, { recursive: true });

function httpsGet(urlString, asBuffer = false, redirects = 4) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: 'GET',
        family: 4,
        timeout: 25000,
        headers: {
          'User-Agent': 'ArchStudio-3D-Downloader/1.0',
        },
      },
      (res) => {
        const status = res.statusCode || 200;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && redirects > 0) {
          const next = new URL(res.headers.location, urlString).toString();
          res.resume();
          httpsGet(next, asBuffer, redirects - 1).then(resolve).catch(reject);
          return;
        }
        if (status >= 400) {
          res.resume();
          reject(new Error(`HTTP ${status} for ${urlString}`));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          resolve(asBuffer ? buf : buf.toString('utf8'));
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout: ${urlString}`));
    });
    req.on('error', reject);
    req.end();
  });
}

async function fetchJson(url) {
  const txt = await httpsGet(url, false);
  return JSON.parse(txt);
}

async function downloadFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const buf = await httpsGet(url, true);
  fs.writeFileSync(destPath, buf);
}

function pickBestAsset(catalog, matchers, usedIds) {
  let bestId = null;
  let bestScore = -1;

  for (const [id, info] of Object.entries(catalog)) {
    if (usedIds.has(id)) continue;
    const hay = `${id} ${info.name || ''} ${(info.categories || []).join(' ')} ${(info.tags || []).join(' ')}`.toLowerCase();
    const matched = matchers.every((rx) => rx.test(hay));
    if (!matched) continue;
    const score = info.download_count || 0;
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

function extract1kJpg(node) {
  if (!node || typeof node !== 'object') return null;
  for (const res of ['1k', '2k']) {
    const r = node[res];
    if (!r) continue;
    if (r.jpg?.url) return r.jpg.url;
    if (r.png?.url) return r.png.url;
  }
  return null;
}

// Curated interior texture mappings -> app built-in MaterialItem IDs
const TEXTURE_TARGETS = [
  { materialIds: ['floor_natural_oak', 'floor_oak_chevron'], matchers: [/wood/, /plank|floor/] },
  { materialIds: ['floor_walnut_herringbone'], matchers: [/herringbone|parquet|laminate|wood_floor/] },
  { materialIds: ['floor_carrara_marble', 'floor_calacatta_gold'], matchers: [/marble/] },
  { materialIds: ['floor_warm_travertine'], matchers: [/travertine|limestone|sandstone|tile/] },
  { materialIds: ['floor_light_concrete', 'wp_concrete_loft'], matchers: [/concrete/] },
  { materialIds: ['wp_exposed_brick'], matchers: [/brick/] },
  { materialIds: ['wp_venetian_plaster', 'wp_linen_beige'], matchers: [/plaster|stucco/] },
  { materialIds: ['floor_warm_carpet'], matchers: [/fabric|wool|carpet|woven/] },
  { materialIds: ['floor_terrazzo_bath', 'floor_mosaic_hex'], matchers: [/tile|terrazzo/] },
  { materialIds: ['floor_slate_tile'], matchers: [/slate|stone_tile|dark.*tile/] },
];

// Curated interior 3D model mappings -> app built-in FurnitureCatalogItem IDs
const MODEL_TARGETS = [
  { catalogIds: ['furn_armchair'], matchers: [/armchair|chair/] },
  { catalogIds: ['furn_sofa_3seater'], matchers: [/sofa|couch/] },
  { catalogIds: ['furn_coffee_table'], matchers: [/coffee_table|table/] },
  { catalogIds: ['furn_floor_lamp'], matchers: [/lamp|light/] },
  { catalogIds: ['furn_potted_plant', 'furn_olive_tree'], matchers: [/plant|potted|tree/] },
  { catalogIds: ['furn_bookshelf'], matchers: [/shelf|bookcase|cabinet/] },
];

async function main() {
  console.log('\n🏛️  ArchStudio 3D — CC0 Poly Haven Asset Auto-Downloader');
  console.log('========================================================\n');

  const manifest = {
    generatedAt: new Date().toISOString(),
    source: 'Poly Haven CC0 (https://polyhaven.com)',
    textures: {},
    models: {},
  };

  // 1. Download curated 1K PBR textures
  console.log('1) Fetching Poly Haven texture catalog...');
  const textureCatalog = await fetchJson('https://api.polyhaven.com/assets?type=textures');
  const usedTex = new Set();

  for (const target of TEXTURE_TARGETS) {
    const id = pickBestAsset(textureCatalog, target.matchers, usedTex);
    if (!id) {
      console.log(`   ⚠ No match for ${target.materialIds.join(', ')}`);
      continue;
    }
    usedTex.add(id);

    try {
      const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
      const diffUrl = extract1kJpg(files.Diffuse) || extract1kJpg(files.col_1) || extract1kJpg(files.Albedo);
      const normUrl = extract1kJpg(files.nor_gl) || extract1kJpg(files.Nor_gl);
      const roughUrl = extract1kJpg(files.Rough) || extract1kJpg(files.rough_ao);

      if (!diffUrl) {
        console.log(`   ⚠ Skipping ${id} (no 1k diffuse map)`);
        continue;
      }

      const outDir = path.join(TEXTURES_DIR, id);
      console.log(`   ↓ Texture [${id}] → ${target.materialIds.join(', ')}`);
      await downloadFile(diffUrl, path.join(outDir, 'diffuse.jpg'));

      const entry = {
        polyHavenId: id,
        diffuseUrl: `/assets/textures/${id}/diffuse.jpg`,
      };

      if (normUrl) {
        await downloadFile(normUrl, path.join(outDir, 'normal.jpg'));
        entry.normalUrl = `/assets/textures/${id}/normal.jpg`;
      }
      if (roughUrl) {
        await downloadFile(roughUrl, path.join(outDir, 'roughness.jpg'));
        entry.roughnessUrl = `/assets/textures/${id}/roughness.jpg`;
      }

      for (const matId of target.materialIds) {
        manifest.textures[matId] = entry;
      }
    } catch (err) {
      console.log(`   ✗ Failed texture ${id}: ${err.message}`);
    }
  }

  // 2. Download curated 3D GLTF/GLB models
  console.log('\n2) Fetching Poly Haven 3D models catalog...');
  const modelCatalog = await fetchJson('https://api.polyhaven.com/assets?type=models');
  const usedModels = new Set();

  for (const target of MODEL_TARGETS) {
    const id = pickBestAsset(modelCatalog, target.matchers, usedModels);
    if (!id) {
      console.log(`   ⚠ No model match for ${target.catalogIds.join(', ')}`);
      continue;
    }
    usedModels.add(id);

    try {
      const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
      const gltfRoot = files.gltf?.['1k'] || files.gltf?.['2k'];
      const gltfEntry = gltfRoot?.gltf;

      if (!gltfEntry?.url) {
        console.log(`   ⚠ Skipping model ${id} (no 1k gltf bundle)`);
        continue;
      }

      const outDir = path.join(MODELS_DIR, id);
      const gltfFilename = path.basename(new URL(gltfEntry.url).pathname);
      console.log(`   ↓ 3D Model [${id}] → ${target.catalogIds.join(', ')}`);
      await downloadFile(gltfEntry.url, path.join(outDir, gltfFilename));

      // Download included .bin and texture files referenced by the gltf bundle
      if (gltfEntry.include && typeof gltfEntry.include === 'object') {
        for (const [relPath, incInfo] of Object.entries(gltfEntry.include)) {
          if (incInfo?.url) {
            await downloadFile(incInfo.url, path.join(outDir, relPath));
          }
        }
      }

      const modelUrl = `/assets/models/${id}/${gltfFilename}`;
      for (const catId of target.catalogIds) {
        manifest.models[catId] = { polyHavenId: id, modelUrl };
      }
    } catch (err) {
      console.log(`   ✗ Failed model ${id}: ${err.message}`);
    }
  }

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\n✅ Done! Written manifest to public/assets/manifest.json');
  console.log(
    `   Textures upgraded: ${Object.keys(manifest.textures).length} | 3D Models upgraded: ${
      Object.keys(manifest.models).length
    }\n`
  );
}

main().catch((err) => {
  console.error('\n❌ Downloader failed:', err.message);
  process.exit(1);
});
