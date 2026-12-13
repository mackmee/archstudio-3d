'use client';

import React from 'react';
import * as THREE from 'three';
import { Room, PlacedFurniture } from '@/types/floorplan';
import { getCeilingModelById, getDefaultCeilingModelForRoom } from '@/data/ceilingsCatalog';

interface CeilingFixtures3DProps {
  rooms: Room[];
  ceilingHeight: number;
  interiorLightIntensity: number;
  furniture: PlacedFurniture[];
}

export const CeilingFixtures3D: React.FC<CeilingFixtures3DProps> = ({
  rooms,
  ceilingHeight,
  interiorLightIntensity,
  furniture,
}) => {
  const isGlowing = interiorLightIntensity > 0.05;
  const fixtureY = Math.max(1.8, ceilingHeight - 0.24);
  // HDR emissive intensity (> 1.05 threshold) triggers selective Bloom ONLY on fixtures
  const ringEmissiveIntensity = isGlowing
    ? Math.min(1.85, 1.15 + interiorLightIntensity * 0.32)
    : 0.08;
  const capsuleEmissiveIntensity = isGlowing
    ? Math.min(2.1, 1.3 + interiorLightIntensity * 0.35)
    : 0.05;

  return (
    <group>
      {/* 1. Room Ceiling Chandeliers / Pendant Halos (Skipped automatically when sculpted ceiling has Track/Linear/Starry/IP65 lighting) */}
      {rooms
        .filter((room) => {
          const cModel = getCeilingModelById(
            room.ceilingModelId || getDefaultCeilingModelForRoom(room.name)
          );
          return !cModel.hideGenericChandelier;
        })
        .map((room) => (
        <group key={`ch_${room.id}`} position={[room.x, fixtureY, room.y]}>
          {/* Suspension wire / thin matte black-brass rod */}
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
          </mesh>

          {/* Ceiling canopy mount plate */}
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.015, 16]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.3} />
          </mesh>

          {/* Outer Brushed Brass Housing Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
            <torusGeometry args={[0.325, 0.014, 12, 32]} />
            <meshStandardMaterial color="#b48a4e" metalness={0.85} roughness={0.28} />
          </mesh>

          {/* Modern Architectural Warm 3000K Halo Diffuser Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.32, 0.018, 16, 32]} />
            <meshStandardMaterial
              color={isGlowing ? '#fff3cc' : '#cbd5e1'}
              emissive={isGlowing ? new THREE.Color('#ffcf70') : new THREE.Color('#334155')}
              emissiveIntensity={ringEmissiveIntensity}
              toneMapped={!isGlowing}
              roughness={0.2}
              metalness={0.1}
            />
          </mesh>

          {/* Central Inner Warm Light Capsule */}
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.028, 16]} />
            <meshStandardMaterial
              color="#fff8dc"
              emissive={isGlowing ? new THREE.Color('#ffd27d') : new THREE.Color('#1e293b')}
              emissiveIntensity={capsuleEmissiveIntensity}
              toneMapped={!isGlowing}
              roughness={0.15}
            />
          </mesh>

          {/* Cozy 3000K Point Light (non-shadow-casting for smooth 60fps) */}
          {isGlowing && (
            <pointLight
              position={[0, -0.1, 0]}
              color="#ffe4a3"
              intensity={interiorLightIntensity * 1.85}
              distance={9.5}
              decay={2.0}
            />
          )}
        </group>
      ))}

      {/* 2. Placed Floor Lamp Illumination */}
      {isGlowing &&
        furniture
          .filter((f) => f.catalogId === 'furn_floor_lamp')
          .map((lamp) => (
            <group key={`lamp_light_${lamp.id}`} position={[lamp.position[0], 1.65, lamp.position[2]]}>
              <pointLight
                color="#ffe8b5"
                intensity={interiorLightIntensity * 2.1}
                distance={6.5}
                decay={2.0}
              />
            </group>
          ))}
    </group>
  );
};
