'use client';

import { useEffect, useState } from 'react';

export interface ManifestTextureEntry {
  polyHavenId: string;
  diffuseUrl: string;
  normalUrl?: string;
  roughnessUrl?: string;
}

export interface ManifestModelEntry {
  polyHavenId: string;
  modelUrl: string;
}

export interface LocalAssetManifest {
  generatedAt?: string;
  source?: string;
  textures: Record<string, ManifestTextureEntry>;
  models: Record<string, ManifestModelEntry>;
}

const EMPTY_MANIFEST: LocalAssetManifest = {
  textures: {},
  models: {},
};

let cachedManifest: LocalAssetManifest | null = null;
let loadPromise: Promise<LocalAssetManifest> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

/**
 * Loads /assets/manifest.json once if the user ran `node scripts/download-assets.mjs`.
 * Fails silently to an empty manifest so procedural fallbacks remain 100% seamless.
 */
export function ensureAssetManifestLoaded(): Promise<LocalAssetManifest> {
  if (cachedManifest) return Promise.resolve(cachedManifest);
  if (loadPromise) return loadPromise;

  if (typeof window === 'undefined') {
    return Promise.resolve(EMPTY_MANIFEST);
  }

  loadPromise = fetch('/assets/manifest.json', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return EMPTY_MANIFEST;
      const parsed = (await res.json()) as Partial<LocalAssetManifest>;
      return {
        generatedAt: parsed.generatedAt,
        source: parsed.source,
        textures: parsed.textures || {},
        models: parsed.models || {},
      };
    })
    .catch(() => EMPTY_MANIFEST)
    .then((manifest) => {
      cachedManifest = manifest;
      notifyListeners();
      return manifest;
    });

  return loadPromise;
}

export function getManifestTextureMaps(materialId: string): ManifestTextureEntry | null {
  if (!cachedManifest) return null;
  return cachedManifest.textures[materialId] || null;
}

export function getManifestModelUrl(catalogId: string): string | null {
  if (!cachedManifest) return null;
  return cachedManifest.models[catalogId]?.modelUrl || null;
}

export function useAssetManifest(): LocalAssetManifest {
  const [manifest, setManifest] = useState<LocalAssetManifest>(cachedManifest || EMPTY_MANIFEST);

  useEffect(() => {
    const onUpdate = () => {
      if (cachedManifest) setManifest(cachedManifest);
    };
    listeners.add(onUpdate);
    ensureAssetManifestLoaded();
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  return manifest;
}
