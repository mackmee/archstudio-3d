'use client';

import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { CabinetConfig } from '@/data/cabinetsCatalog';

interface CabinetMesh3DProps {
  dimensions: { width: number; height: number; depth: number };
  config: CabinetConfig;
  overrideColor?: string;
  doorsOpen?: boolean;
  ledOn?: boolean;
}

/**
 * Stage 19: 1:1 Parametric Modular 3D Shkaflar & Stenkalar Engine
 * Renders all 14 real Uzbekistan catalog archetypes cleanly at 60 FPS:
 * - Sliding Kupe & Hinged Wardrobes with interior clothes rails, mirrors, antresol bridges, L-corner & desk-combo
 * - Classic Glass Bookcases, Luxury 3000K LED Modular Vitrine Cabinets, Loft Steel X-Brace Racks, Open Garderobnaya
 * - Living-room TV Stenkalar (Modern, Asymmetric, Classic Vitrine, Luxury Modular) with built-in 55"-65" TV & LED glow
 */
export const CabinetMesh3D: React.FC<CabinetMesh3DProps> = ({
  dimensions,
  config,
  overrideColor,
  doorsOpen = false,
  ledOn = true,
}) => {
  const { invalidate } = useThree();
  const animRef = useRef(0);
  const doorRefs = useRef<Array<THREE.Group | null>>([]);

  const W = dimensions.width;
  const H = dimensions.height;
  const D = dimensions.depth;

  const bodyColor = config.colorBody;
  const facadeColor =
    overrideColor && overrideColor !== config.colorFacade ? overrideColor : config.colorFacade;
  const accentColor = config.colorAccent;
  const facadeRough = config.glossy ? 0.16 : config.woodGrain ? 0.54 : 0.44;
  const bodyRough = config.woodGrain ? 0.56 : 0.48;
  const isSliding = config.archetype === 'wardrobe_sliding';

  // Smooth damped door opening animation (sliding kupe tracks OR hinged 72° swing!)
  useFrame((_, delta) => {
    const target = doorsOpen ? 1 : 0;
    const diff = target - animRef.current;
    if (Math.abs(diff) > 0.002) {
      const f = 1 - Math.exp(-10 * Math.min(delta, 0.05));
      animRef.current += diff * f;
      invalidate();
    } else if (animRef.current !== target) {
      animRef.current = target;
      invalidate();
    }

    const p = animRef.current;
    const n = doorRefs.current.length;
    for (let i = 0; i < n; i++) {
      const grp = doorRefs.current[i];
      if (!grp) continue;
      if (isSliding) {
        // Alternate sliding panels glide sideways along track
        const dir = i % 2 === 0 ? 1 : -1;
        const slideSpan = (W / Math.max(2, n)) * 0.78;
        grp.position.x = dir * p * slideSpan;
        grp.rotation.y = 0;
      } else {
        // Hinged doors swing smoothly open outward (left doors open left, right doors open right)
        const opensLeft = i % 2 === 0;
        grp.rotation.y = opensLeft ? -p * ((72 * Math.PI) / 180) : p * ((72 * Math.PI) / 180);
      }
    }
  });

  const panelT = 0.022;
  const plinthH = 0.07;

  // =========================================================================
  // ARCHETYPE FAMILY A: LIVING ROOM TV STENKALAR (4 Archetypes)
  // =========================================================================
  if (
    config.archetype === 'stenka_modern_tv' ||
    config.archetype === 'stenka_asymmetric' ||
    config.archetype === 'stenka_classic_vitrine' ||
    config.archetype === 'stenka_modular_luxury'
  ) {
    const isAsym = config.archetype === 'stenka_asymmetric';
    const isLux = config.archetype === 'stenka_modular_luxury';
    const isClassic = config.archetype === 'stenka_classic_vitrine';

    const leftTowerW = W * (isAsym ? 0.24 : 0.26);
    const rightTowerW = W * (isAsym ? 0.16 : 0.26);
    const centerW = W - leftTowerW - rightTowerW;
    const centerX = -W / 2 + leftTowerW + centerW / 2;
    const consoleH = 0.44;
    const bridgeH = 0.34;
    const towerD = D * 0.88;
    const tvW = Math.min(1.42, centerW * 0.84);
    const tvH = tvW * 0.57;
    const tvCenterY = consoleH + 0.14 + tvH / 2;

    const renderTower = (
      tx: number,
      tw: number,
      th: number,
      idx: number,
      isGlassTower: boolean
    ) => {
      const doorW = tw - panelT * 2;
      const doorH = th - plinthH - panelT * 2;
      const hingeX = idx === 0 ? -doorW / 2 : doorW / 2;
      const leafOffX = idx === 0 ? doorW / 2 : -doorW / 2;
      const shelfCount = 4;

      return (
        <group key={`tower-${idx}`} position={[tx, 0, 0]}>
          {/* Carcass sides, top, bottom, back */}
          <mesh position={[-tw / 2 + panelT / 2, th / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[panelT, th, towerD]} />
            <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
          </mesh>
          <mesh position={[tw / 2 - panelT / 2, th / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[panelT, th, towerD]} />
            <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
          </mesh>
          <mesh position={[0, th - panelT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[tw, panelT, towerD]} />
            <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
          </mesh>
          <mesh position={[0, plinthH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[tw, plinthH, towerD - 0.02]} />
            <meshStandardMaterial color={accentColor} roughness={0.5} />
          </mesh>
          <mesh position={[0, th / 2, -towerD / 2 + 0.01]} receiveShadow>
            <boxGeometry args={[tw - panelT, th - plinthH, 0.016]} />
            <meshStandardMaterial color={bodyColor} roughness={0.62} />
          </mesh>

          {/* Interior Shelves + Warm 3000K LED Strips + Decor Vases/Books */}
          {Array.from({ length: shelfCount }).map((_, si) => {
            const sy = plinthH + ((si + 1) * (th - plinthH - 0.08)) / (shelfCount + 1);
            return (
              <group key={`ts-${idx}-${si}`}>
                <mesh position={[0, sy, -0.01]} castShadow receiveShadow>
                  <boxGeometry args={[tw - panelT * 2, 0.018, towerD - 0.04]} />
                  <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
                </mesh>
                {config.hasLedBacklight && ledOn && (
                  <mesh position={[0, sy - 0.012, -towerD / 2 + 0.045]}>
                    <boxGeometry args={[tw - panelT * 3, 0.008, 0.012]} />
                    <meshStandardMaterial
                      color="#fff3d6"
                      emissive="#fbbf24"
                      emissiveIntensity={2.1}
                      toneMapped={false}
                    />
                  </mesh>
                )}
                {/* Subtle Ceramic Vase / Book Decor inside Vitrine */}
                {isGlassTower && si % 2 === 0 && (
                  <mesh position={[-tw * 0.16, sy + 0.085, 0]} castShadow>
                    <cylinderGeometry args={[0.032, 0.042, 0.15, 12]} />
                    <meshStandardMaterial color={si === 0 ? '#e2e8f0' : '#d4af37'} roughness={0.32} metalness={0.25} />
                  </mesh>
                )}
                {isGlassTower && si % 2 === 1 && (
                  <mesh position={[tw * 0.12, sy + 0.075, 0]} castShadow>
                    <boxGeometry args={[0.14, 0.13, 0.1]} />
                    <meshStandardMaterial color="#64748b" roughness={0.65} />
                  </mesh>
                )}
              </group>
            );
          })}

          {/* Pivoting Front Door (Glass Vitrine OR Solid Gloss/Matte Facade) */}
          <group position={[hingeX, plinthH + panelT + doorH / 2, towerD / 2]}>
            <group
              ref={(el) => {
                doorRefs.current[idx] = el;
              }}
            >
              {isGlassTower ? (
                <group position={[leafOffX, 0, 0]}>
                  {/* Slim Vitrine Frame around Transparent Glass */}
                  <mesh position={[-doorW / 2 + 0.022, 0, 0]} castShadow>
                    <boxGeometry args={[0.044, doorH, 0.02]} />
                    <meshStandardMaterial color={isClassic ? bodyColor : accentColor} roughness={facadeRough} />
                  </mesh>
                  <mesh position={[doorW / 2 - 0.022, 0, 0]} castShadow>
                    <boxGeometry args={[0.044, doorH, 0.02]} />
                    <meshStandardMaterial color={isClassic ? bodyColor : accentColor} roughness={facadeRough} />
                  </mesh>
                  <mesh position={[0, doorH / 2 - 0.022, 0]} castShadow>
                    <boxGeometry args={[doorW, 0.044, 0.02]} />
                    <meshStandardMaterial color={isClassic ? bodyColor : accentColor} roughness={facadeRough} />
                  </mesh>
                  <mesh position={[0, -doorH / 2 + 0.022, 0]} castShadow>
                    <boxGeometry args={[doorW, 0.044, 0.02]} />
                    <meshStandardMaterial color={isClassic ? bodyColor : accentColor} roughness={facadeRough} />
                  </mesh>
                  {/* Lower Solid Kick Panel */}
                  <mesh position={[0, -doorH * 0.34, 0]} castShadow>
                    <boxGeometry args={[doorW - 0.04, doorH * 0.3, 0.018]} />
                    <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                  </mesh>
                  {/* Upper Smoked / Clear Glass Vitrine */}
                  <mesh position={[0, doorH * 0.15, 0]}>
                    <boxGeometry args={[doorW - 0.06, doorH * 0.66, 0.008]} />
                    <meshPhysicalMaterial
                      color={isLux ? '#cbd5e1' : '#e0f2fe'}
                      transparent
                      opacity={0.34}
                      roughness={0.08}
                      metalness={0.14}
                      clearcoat={0.8}
                    />
                  </mesh>
                  {/* Vertical Metal Handle */}
                  <mesh position={[idx === 0 ? doorW / 2 - 0.032 : -doorW / 2 + 0.032, 0, 0.022]} castShadow>
                    <boxGeometry args={[0.012, 0.22, 0.018]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.22} />
                  </mesh>
                </group>
              ) : (
                <group position={[leafOffX, 0, 0]}>
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[doorW - 0.006, doorH - 0.006, 0.02]} />
                    <meshStandardMaterial color={facadeColor} roughness={facadeRough} metalness={config.glossy ? 0.08 : 0.02} />
                  </mesh>
                  <mesh position={[idx === 0 ? doorW / 2 - 0.04 : -doorW / 2 + 0.04, 0, 0.02]} castShadow>
                    <boxGeometry args={[0.012, 0.26, 0.018]} />
                    <meshStandardMaterial color={accentColor} metalness={0.65} roughness={0.28} />
                  </mesh>
                </group>
              )}
            </group>
          </group>
        </group>
      );
    };

    return (
      <group>
        {/* 1. Lower Full-Width Media Console with Sleek Drawers */}
        <mesh position={[centerX, consoleH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[centerW + 0.02, consoleH, D]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        {[0, 1, 2].map((di) => {
          const dw = (centerW - 0.04) / 3;
          const dx = centerX - centerW / 2 + 0.02 + (di + 0.5) * dw;
          return (
            <group key={`drawer-${di}`} position={[dx, consoleH * 0.5, D / 2 + 0.011]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[dw - 0.014, consoleH - 0.08, 0.018]} />
                <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
              </mesh>
              <mesh position={[0, consoleH * 0.22, 0.014]} castShadow>
                <boxGeometry args={[0.14, 0.012, 0.014]} />
                <meshStandardMaterial color={accentColor} metalness={0.7} roughness={0.25} />
              </mesh>
            </group>
          );
        })}

        {/* 2. Left & Right Vertical Storage / Glass Vitrine Towers */}
        {renderTower(-W / 2 + leftTowerW / 2, leftTowerW, H, 0, Boolean(config.hasGlassVitrine))}
        {renderTower(
          W / 2 - rightTowerW / 2,
          rightTowerW,
          isAsym ? H * 0.72 : H,
          1,
          Boolean(config.hasGlassVitrine && !isAsym)
        )}

        {/* 3. Upper Floating Bridge Cabinet + Open Display Shelf */}
        <mesh position={[centerX, H - bridgeH / 2, -D * 0.14]} castShadow receiveShadow>
          <boxGeometry args={[centerW - 0.02, bridgeH, D * 0.62]} />
          <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
        </mesh>
        <mesh position={[centerX, H - bridgeH - 0.18, -D * 0.18]} castShadow receiveShadow>
          <boxGeometry args={[centerW - 0.06, 0.024, D * 0.44]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        {config.hasLedBacklight && ledOn && (
          <mesh position={[centerX, H - bridgeH - 0.012, -D * 0.16]}>
            <boxGeometry args={[centerW - 0.14, 0.01, 0.014]} />
            <meshStandardMaterial
              color="#fff3d6"
              emissive="#fbbf24"
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>
        )}

        {/* 4. Accent Back Panel Behind TV */}
        <mesh position={[centerX, consoleH + (H - consoleH - bridgeH) / 2, -D * 0.38]} receiveShadow>
          <boxGeometry args={[centerW, H - consoleH - bridgeH, 0.024]} />
          <meshStandardMaterial color={isLux ? accentColor : bodyColor} roughness={0.55} />
        </mesh>

        {/* 5. Built-in 55"-65" Ultra-Thin Matte Black TV Screen Centered in Niche */}
        {config.hasTvScreen !== false && (
          <group position={[centerX, tvCenterY, -D * 0.06]}>
            {/* Outer Sleek Matte Black Bezel */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[tvW, tvH, 0.028]} />
              <meshStandardMaterial color="#111318" roughness={0.28} metalness={0.45} />
            </mesh>
            {/* Glossy Dark Screen Glass */}
            <mesh position={[0, 0, 0.015]}>
              <planeGeometry args={[tvW - 0.032, tvH - 0.032]} />
              <meshPhysicalMaterial
                color="#090d16"
                roughness={0.08}
                metalness={0.25}
                clearcoat={0.9}
              />
            </mesh>
            {/* Minimalist TV Stand Neck & Foot */}
            <mesh position={[0, -tvH / 2 - 0.065, 0]} castShadow>
              <boxGeometry args={[0.08, 0.13, 0.03]} />
              <meshStandardMaterial color="#1f242d" metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[0, -tvH / 2 - 0.13, 0.02]} castShadow>
              <boxGeometry args={[0.38, 0.016, 0.18]} />
              <meshStandardMaterial color="#1f242d" metalness={0.65} roughness={0.3} />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  // =========================================================================
  // ARCHETYPE FAMILY B: LOFT STEEL X-BRACE RACKS
  // =========================================================================
  if (config.archetype === 'loft_rack') {
    const postT = 0.028;
    const shelfCount = 5;
    const lowerCabH = H * 0.28;
    return (
      <group>
        {/* 4 Powder-Coated Black Steel Corner Posts */}
        {[
          [-W / 2 + postT / 2, -D / 2 + postT / 2],
          [W / 2 - postT / 2, -D / 2 + postT / 2],
          [-W / 2 + postT / 2, D / 2 - postT / 2],
          [W / 2 - postT / 2, D / 2 - postT / 2],
        ].map(([px, pz], pi) => (
          <mesh key={`post-${pi}`} position={[px, H / 2, pz]} castShadow receiveShadow>
            <boxGeometry args={[postT, H, postT]} />
            <meshStandardMaterial color={bodyColor} metalness={0.65} roughness={0.35} />
          </mesh>
        ))}

        {/* Rear Steel X-Brace Struts */}
        {[-1, 1].map((s, si) => {
          const diagLen = Math.hypot(W - 0.06, H - 0.2);
          const ang = Math.atan2(W - 0.06, H - 0.2) * s;
          return (
            <mesh key={`xbrace-${si}`} position={[0, H / 2, -D / 2 + 0.015]} rotation={[0, 0, ang]} castShadow>
              <boxGeometry args={[0.014, diagLen, 0.012]} />
              <meshStandardMaterial color={bodyColor} metalness={0.65} roughness={0.35} />
            </mesh>
          );
        })}

        {/* Lower Enclosed Wood Storage Base */}
        <mesh position={[0, plinthH + lowerCabH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W - postT * 2, lowerCabH, D - 0.02]} />
          <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
        </mesh>

        {/* Warm Oak Open Shelves */}
        {Array.from({ length: shelfCount }).map((_, si) => {
          const sy = lowerCabH + plinthH + ((si + 1) * (H - lowerCabH - plinthH - 0.04)) / shelfCount;
          return (
            <group key={`lshelf-${si}`}>
              <mesh position={[0, sy, 0]} castShadow receiveShadow>
                <boxGeometry args={[W - postT, 0.028, D - 0.015]} />
                <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
              </mesh>
              {si < shelfCount - 1 && (
                <mesh position={[(si % 2 === 0 ? -1 : 1) * W * 0.22, sy + 0.11, 0]} castShadow>
                  <boxGeometry args={[0.16, 0.18, 0.14]} />
                  <meshStandardMaterial color={si % 2 === 0 ? '#334155' : '#94a3b8'} roughness={0.65} />
                </mesh>
              )}
            </group>
          );
        })}
      </group>
    );
  }

  // =========================================================================
  // ARCHETYPE FAMILY C: OPEN WALK-IN GARDEROBNAYA
  // =========================================================================
  if (config.archetype === 'garderob_open') {
    const bays = 3;
    const bayW = W / bays;
    return (
      <group>
        {/* Outer Carcass & Back */}
        <mesh position={[0, H / 2, -D / 2 + 0.01]} receiveShadow>
          <boxGeometry args={[W, H, 0.018]} />
          <meshStandardMaterial color={bodyColor} roughness={0.55} />
        </mesh>
        <mesh position={[0, H - panelT / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W, panelT, D]} />
          <meshStandardMaterial color={bodyColor} roughness={0.5} />
        </mesh>
        <mesh position={[0, plinthH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W, plinthH, D]} />
          <meshStandardMaterial color={bodyColor} roughness={0.5} />
        </mesh>

        {/* Vertical Dividers */}
        {Array.from({ length: bays + 1 }).map((_, bi) => (
          <mesh key={`gdiv-${bi}`} position={[-W / 2 + bi * bayW, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[panelT, H, D]} />
            <meshStandardMaterial color={bodyColor} roughness={0.5} />
          </mesh>
        ))}

        {/* Bay 0 & 2: Stacked Drawers + Open Shelves; Bay 1: Chrome Clothes Rail + Hanging Garments */}
        {[0, 2].map((bi) => {
          const bx = -W / 2 + (bi + 0.5) * bayW;
          return (
            <group key={`gbay-${bi}`} position={[bx, 0, 0]}>
              {[0.25, 0.45, 0.65, 1.05, 1.45, 1.85].map((sy, si) => (
                <mesh key={`gs-${si}`} position={[0, sy, 0]} castShadow receiveShadow>
                  <boxGeometry args={[bayW - panelT, 0.02, D - 0.04]} />
                  <meshStandardMaterial color={facadeColor} roughness={0.48} />
                </mesh>
              ))}
            </group>
          );
        })}

        {/* Center Hanging Rail & Garment Silhouettes */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, H * 0.72, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, bayW - 0.04, 12]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
          {[-0.22, -0.1, 0.02, 0.14, 0.24].map((gx, gi) => (
            <mesh key={`garment-${gi}`} position={[gx, H * 0.52, 0]} castShadow>
              <boxGeometry args={[0.055, 0.72, D * 0.65]} />
              <meshStandardMaterial
                color={['#475569', '#e2e8f0', '#94a3b8', '#78350f', '#1e293b'][gi]}
                roughness={0.85}
              />
            </mesh>
          ))}
          {ledOn && (
            <mesh position={[0, H - 0.04, 0.05]}>
              <boxGeometry args={[W - 0.12, 0.012, 0.016]} />
              <meshStandardMaterial
                color="#fff3d6"
                emissive="#fbbf24"
                emissiveIntensity={2.0}
                toneMapped={false}
              />
            </mesh>
          )}
        </group>
      </group>
    );
  }

  // =========================================================================
  // ARCHETYPE FAMILY D: LUXURY LED MODULAR CABINETS & CLASSIC BOOKCASES & MINI-BUFET
  // =========================================================================
  if (
    config.archetype === 'cabinet_luxury_led' ||
    config.archetype === 'bookcase_classic_glass' ||
    config.archetype === 'mini_bufet'
  ) {
    const isClassic = config.archetype === 'bookcase_classic_glass';
    const bays = Math.max(2, Math.min(4, config.doorCount || 3));
    const bayW = (W - panelT * 2) / bays;
    const shelfLevels = config.archetype === 'mini_bufet' ? 2 : 5;

    return (
      <group>
        {/* Outer Carcass */}
        <mesh position={[-W / 2 + panelT / 2, H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[panelT, H, D]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[W / 2 - panelT / 2, H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[panelT, H, D]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[0, H - panelT / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W + (isClassic ? 0.08 : 0), isClassic ? 0.06 : panelT, D + (isClassic ? 0.06 : 0)]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[0, plinthH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W, plinthH, D - 0.015]} />
          <meshStandardMaterial color={accentColor} roughness={0.48} />
        </mesh>
        <mesh position={[0, H / 2, -D / 2 + 0.01]} receiveShadow>
          <boxGeometry args={[W - panelT, H - plinthH, 0.016]} />
          <meshStandardMaterial color={bodyColor} roughness={0.62} />
        </mesh>

        {/* Interior Shelves + Warm 3000K Backlit LED Glow */}
        {Array.from({ length: shelfLevels }).map((_, si) => {
          const sy = plinthH + ((si + 1) * (H - plinthH - 0.08)) / (shelfLevels + 1);
          return (
            <group key={`cs-${si}`}>
              <mesh position={[0, sy, -0.01]} castShadow receiveShadow>
                <boxGeometry args={[W - panelT * 2, 0.02, D - 0.04]} />
                <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
              </mesh>
              {config.hasLedBacklight && ledOn && (
                <mesh position={[0, sy - 0.014, -D / 2 + 0.04]}>
                  <boxGeometry args={[W - panelT * 4, 0.01, 0.014]} />
                  <meshStandardMaterial
                    color="#fff4db"
                    emissive="#f59e0b"
                    emissiveIntensity={2.2}
                    toneMapped={false}
                  />
                </mesh>
              )}
            </group>
          );
        })}

        {/* Pivoting Front Doors (Glass Vitrine on Center Bays + Solid Side Panels) */}
        {Array.from({ length: bays }).map((_, bi) => {
          const bx = -W / 2 + panelT + (bi + 0.5) * bayW;
          const isGlassDoor =
            isClassic ||
            config.archetype === 'mini_bufet' ||
            (bays >= 3 ? bi > 0 && bi < bays - 1 : true);
          const doorH = H - plinthH - panelT * 2;
          const hingeX = bi % 2 === 0 ? -bayW / 2 : bayW / 2;
          const leafOffX = bi % 2 === 0 ? bayW / 2 : -bayW / 2;

          return (
            <group key={`cdoor-${bi}`} position={[bx + hingeX, plinthH + panelT + doorH / 2, D / 2]}>
              <group
                ref={(el) => {
                  doorRefs.current[bi] = el;
                }}
              >
                <group position={[leafOffX, 0, 0]}>
                  {isGlassDoor ? (
                    <>
                      <mesh position={[-bayW / 2 + 0.022, 0, 0]} castShadow>
                        <boxGeometry args={[0.044, doorH - 0.008, 0.02]} />
                        <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                      </mesh>
                      <mesh position={[bayW / 2 - 0.022, 0, 0]} castShadow>
                        <boxGeometry args={[0.044, doorH - 0.008, 0.02]} />
                        <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                      </mesh>
                      <mesh position={[0, doorH / 2 - 0.024, 0]} castShadow>
                        <boxGeometry args={[bayW - 0.006, 0.048, 0.02]} />
                        <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                      </mesh>
                      <mesh position={[0, -doorH / 2 + 0.024, 0]} castShadow>
                        <boxGeometry args={[bayW - 0.006, 0.048, 0.02]} />
                        <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                      </mesh>
                      <mesh position={[0, 0, 0]}>
                        <boxGeometry args={[bayW - 0.08, doorH - 0.09, 0.008]} />
                        <meshPhysicalMaterial
                          color={config.hasLedBacklight ? '#cbd5e1' : '#e0f2fe'}
                          transparent
                          opacity={0.32}
                          roughness={0.08}
                          clearcoat={0.85}
                        />
                      </mesh>
                    </>
                  ) : (
                    <mesh castShadow receiveShadow>
                      <boxGeometry args={[bayW - 0.008, doorH - 0.008, 0.02]} />
                      <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                    </mesh>
                  )}
                  {/* Door Pull Handle */}
                  <mesh position={[bi % 2 === 0 ? bayW / 2 - 0.036 : -bayW / 2 + 0.036, 0, 0.02]} castShadow>
                    <boxGeometry args={[0.012, 0.18, 0.016]} />
                    <meshStandardMaterial color={accentColor} metalness={0.78} roughness={0.22} />
                  </mesh>
                </group>
              </group>
            </group>
          );
        })}
      </group>
    );
  }

  // =========================================================================
  // ARCHETYPE FAMILY E: WARDROBES (Sliding Kupe, Hinged, Antresol, Corner L, Desk-Combo)
  // =========================================================================
  const isAntresol = config.archetype === 'wardrobe_antresol';
  const isCorner = config.archetype === 'wardrobe_corner';
  const isDeskCombo = config.archetype === 'wardrobe_desk_combo';

  const wardrobeW = isDeskCombo ? W * 0.56 : W;
  const wardrobeCenterX = isDeskCombo ? -W / 2 + wardrobeW / 2 : 0;
  const mainDoorH = isAntresol ? (H - plinthH) * 0.78 : H - plinthH - panelT * 2;
  const antresolH = isAntresol ? H - plinthH - mainDoorH - panelT * 2 : 0;
  const numDoors = Math.max(1, Math.min(4, config.doorCount || 2));
  const doorW = (wardrobeW - panelT * 2) / numDoors;

  return (
    <group>
      {/* Main Wardrobe Carcass (Hollow Inside with Hanging Rod & Shelves!) */}
      <group position={[wardrobeCenterX, 0, 0]}>
        <mesh position={[-wardrobeW / 2 + panelT / 2, H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[panelT, H, D]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[wardrobeW / 2 - panelT / 2, H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[panelT, H, D]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[0, H - panelT / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[wardrobeW, panelT, D]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[0, plinthH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[wardrobeW, plinthH, D - 0.02]} />
          <meshStandardMaterial color={accentColor} roughness={0.5} />
        </mesh>
        <mesh position={[0, H / 2, -D / 2 + 0.01]} receiveShadow>
          <boxGeometry args={[wardrobeW - panelT, H - plinthH, 0.016]} />
          <meshStandardMaterial color={bodyColor} roughness={0.62} />
        </mesh>

        {/* Interior Chrome Hanging Rod & Upper Hat Shelf (revealed when user clicks Open!) */}
        <mesh position={[0, plinthH + mainDoorH * 0.84, -0.02]} castShadow receiveShadow>
          <boxGeometry args={[wardrobeW - panelT * 2, 0.02, D - 0.06]} />
          <meshStandardMaterial color={bodyColor} roughness={bodyRough} />
        </mesh>
        <mesh position={[0, plinthH + mainDoorH * 0.72, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, wardrobeW - 0.08, 12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.18} />
        </mesh>

        {/* Brushed Aluminum Sliding Track for Kupe Wardrobes */}
        {isSliding && (
          <>
            <mesh position={[0, plinthH + 0.012, D / 2 - 0.015]}>
              <boxGeometry args={[wardrobeW - panelT * 2, 0.016, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, plinthH + mainDoorH - 0.01, D / 2 - 0.015]}>
              <boxGeometry args={[wardrobeW - panelT * 2, 0.016, 0.04]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
          </>
        )}

        {/* Pivoting OR Sliding Main Wardrobe Doors (with Full-Height Reflective Mirror Support!) */}
        {Array.from({ length: numDoors }).map((_, di) => {
          const dx = -wardrobeW / 2 + panelT + (di + 0.5) * doorW;
          const isMirroredDoor =
            Boolean(config.hasMirror) &&
            (numDoors === 2 ? di === 1 : di === Math.floor(numDoors / 2));
          const zTrackOffset = isSliding ? (di % 2 === 0 ? 0.016 : -0.012) : 0.008;
          const hingeX = isSliding ? 0 : di % 2 === 0 ? -doorW / 2 : doorW / 2;
          const leafOffX = isSliding ? 0 : di % 2 === 0 ? doorW / 2 : -doorW / 2;

          return (
            <group
              key={`wdoor-${di}`}
              position={[dx + hingeX, plinthH + panelT + mainDoorH / 2, D / 2 + zTrackOffset]}
            >
              <group
                ref={(el) => {
                  doorRefs.current[di] = el;
                }}
              >
                <group position={[leafOffX, 0, 0]}>
                  <mesh castShadow receiveShadow>
                    <boxGeometry args={[doorW - 0.006, mainDoorH - 0.008, 0.022]} />
                    <meshStandardMaterial
                      color={facadeColor}
                      roughness={facadeRough}
                      metalness={config.glossy ? 0.1 : 0.02}
                    />
                  </mesh>
                  {/* Full-Height Reflective Mirror Panel */}
                  {isMirroredDoor && (
                    <mesh position={[0, 0, 0.013]}>
                      <planeGeometry args={[doorW - 0.06, mainDoorH - 0.08]} />
                      <meshStandardMaterial
                        color="#e2e8f0"
                        metalness={0.92}
                        roughness={0.08}
                      />
                    </mesh>
                  )}
                  {/* Long Vertical Modern Metal Handle */}
                  {!isSliding && (
                    <mesh
                      position={[di % 2 === 0 ? doorW / 2 - 0.036 : -doorW / 2 + 0.036, 0, 0.022]}
                      castShadow
                    >
                      <boxGeometry args={[0.012, 0.42, 0.018]} />
                      <meshStandardMaterial color={accentColor} metalness={0.72} roughness={0.26} />
                    </mesh>
                  )}
                </group>
              </group>
            </group>
          );
        })}

        {/* Upper Antresol Doors (Full-Height Ceiling Storage) */}
        {isAntresol && antresolH > 0.15 && (
          <>
            {Array.from({ length: numDoors }).map((_, ai) => {
              const ax = -wardrobeW / 2 + panelT + (ai + 0.5) * doorW;
              return (
                <mesh
                  key={`ant-${ai}`}
                  position={[ax, plinthH + mainDoorH + panelT + antresolH / 2, D / 2 + 0.008]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[doorW - 0.008, antresolH - 0.008, 0.022]} />
                  <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
                </mesh>
              );
            })}
          </>
        )}
      </group>

      {/* Corner Return Wing for L-Shaped Wardrobes (e.g. «Humo» Burchak Shkafi) */}
      {isCorner && (
        <mesh position={[-W / 2 + 0.28, H / 2, D / 2 + 0.42]} castShadow receiveShadow>
          <boxGeometry args={[0.56, H, 0.84]} />
          <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
        </mesh>
      )}

      {/* Integrated Study Desk + Upper Cubbies for Desk-Combo Wardrobe */}
      {isDeskCombo && (
        <group position={[wardrobeW / 2, 0, 0]}>
          {/* Desk Tabletop */}
          <mesh position={[0, 0.75, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[W - wardrobeW, 0.032, D + 0.08]} />
            <meshStandardMaterial color={accentColor} roughness={0.42} />
          </mesh>
          {/* Right Side Desk Support Panel */}
          <mesh position={[(W - wardrobeW) / 2 - 0.02, 0.375, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[0.036, 0.75, D + 0.04]} />
            <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
          </mesh>
          {/* Upper Hanging Wall Shelf above Desk */}
          <mesh position={[0, H - 0.26, -0.06]} castShadow receiveShadow>
            <boxGeometry args={[W - wardrobeW, 0.36, D * 0.65]} />
            <meshStandardMaterial color={facadeColor} roughness={facadeRough} />
          </mesh>
        </group>
      )}
    </group>
  );
};
