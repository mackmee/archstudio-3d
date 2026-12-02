'use client';

import React from 'react';
import { EffectComposer, N8AO, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';

interface PostProcessingEffectsProps {
  enabled: boolean;
}

/**
 * Studio-Grade ArchViz Post-Processing Pipeline:
 * - N8AO: Crisp architectural ambient occlusion in wall corners & furniture contacts
 * - Bloom: Selective HDR warm glow ONLY on emissive fixtures & 3000K LED coves (threshold > 1.05)
 * - ToneMapping: ACES Filmic color grading matching the base WebGLRenderer
 */
export const PostProcessingEffects: React.FC<PostProcessingEffectsProps> = ({ enabled }) => {
  if (!enabled) return null;

  return (
    <EffectComposer multisampling={0}>
      <N8AO
        aoRadius={0.6}
        intensity={1.6}
        distanceFalloff={0.8}
        halfRes
        quality="medium"
      />
      <Bloom
        mipmapBlur
        luminanceThreshold={1.05}
        luminanceSmoothing={0.2}
        intensity={0.35}
        radius={0.65}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
};
