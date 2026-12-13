'use client';

import React, { useMemo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { Point2D, Room } from '@/types/floorplan';
import {
  CEILING_LED_PALETTE,
  CeilingCatalogItem,
  CeilingLedColor,
  getCeilingModelById,
  getDefaultCeilingModelForRoom,
} from '@/data/ceilingsCatalog';
import { useDoorLeafTexture } from '@/lib/textures';

interface CeilingMesh3DProps {
  room: Room;
  polygon: Point2D[];
  ceilingHeight: number;
  isSelected: boolean;
  isNight: boolean;
  interiorLightIntensity: number;
  onSelectRoomCeiling: (roomId: string) => void;
}

/**
 * Stage 20: Independent Per-Room Sculpted 3D Architectural Ceiling Engine.
 * Fits true extruded/recessed 3D gypsum soffits, 3D figures, baroque stucco,
 * magnetic track rails, linear LED light lines, starry sky, photo-print membranes,
 * and 3D wood/aluminum slats cleanly inside each room's exact polygon!
 */
export const CeilingMesh3D: React.FC<CeilingMesh3DProps> = React.memo(
  ({
    room,
    polygon,
    ceilingHeight,
    isSelected,
    isNight,
    interiorLightIntensity,
    onSelectRoomCeiling,
  }) => {
    const { invalidate } = useThree();
    const baseMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

    const modelId = room.ceilingModelId || getDefaultCeilingModelForRoom(room.name);
    const model: CeilingCatalogItem = useMemo(() => getCeilingModelById(modelId), [modelId]);
    const ledColorKey: CeilingLedColor =
      room.ceilingLedColor || model.defaultLedColor || 'warm';
    const ledSpec = CEILING_LED_PALETTE[ledColorKey];
    const ledActive = ledColorKey !== 'off';

    const effectiveCeilY = room.ceilingHeightOverride || ceilingHeight;
    const activeTextureUrl = room.customCeilingTextureUrl || model.textureUrl;
    const tex = useDoorLeafTexture(activeTextureUrl, model.thumbnailUrl);

    useEffect(() => {
      if (baseMatRef.current) {
        baseMatRef.current.needsUpdate = true;
      }
      invalidate();
    }, [tex.map, tex.isLoaded, model.id, ledColorKey, activeTextureUrl, invalidate]);

    // Compute room polygon bounds + base ShapeGeometry with planar 0..1 UVs (for photo-print/baroque)
    const { baseGeometry, outlineGeometry, bounds } = useMemo(() => {
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const p of polygon) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minZ) minZ = p.y;
        if (p.y > maxZ) maxZ = p.y;
      }
      const rw = Math.max(0.8, maxX - minX);
      const rd = Math.max(0.8, maxZ - minZ);
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;

      const shape = new THREE.Shape();
      polygon.forEach((pt, idx) => {
        // Shape in XY mapped with rotation [PI/2, 0, 0] -> World (x, ceilY, y) facing DOWN (-Y)
        if (idx === 0) shape.moveTo(pt.x, pt.y);
        else shape.lineTo(pt.x, pt.y);
      });
      shape.closePath();

      const geom = new THREE.ShapeGeometry(shape);
      const posAttr = geom.attributes.position;
      const uvs = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i);
        const ly = posAttr.getY(i);
        uvs[i * 2] = (lx - minX) / rw;
        uvs[i * 2 + 1] = 1 - (ly - minZ) / rd;
      }
      geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geom.computeVertexNormals();

      // Cyan highlight perimeter slightly below ceiling when selected
      const pts3 = polygon.map((p) => new THREE.Vector3(p.x, effectiveCeilY - 0.03, p.y));
      if (pts3.length > 0) pts3.push(pts3[0].clone());
      const lineGeom = new THREE.BufferGeometry().setFromPoints(pts3);

      return {
        baseGeometry: geom,
        outlineGeometry: lineGeom,
        bounds: { minX, maxX, minZ, maxZ, rw, rd, cx, cz },
      };
    }, [polygon, effectiveCeilY]);

    const outlineObject = useMemo(() => {
      const lineMat = new THREE.LineBasicMaterial({ color: '#06b6d4' });
      return new THREE.Line(outlineGeometry, lineMat);
    }, [outlineGeometry]);

    // Extruded 3D Star Geometry for fig_3d_star
    const starGeometry = useMemo(() => {
      if (model.geometryKind !== 'fig_3d_star') return null;
      const rOuter = Math.min(bounds.rw, bounds.rd) * 0.36;
      const rInner = rOuter * 0.44;
      const s = new THREE.Shape();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const r = k % 2 === 0 ? rOuter : rInner;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (k === 0) s.moveTo(px, py);
        else s.lineTo(px, py);
      }
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: false });
    }, [model.geometryKind, bounds.rw, bounds.rd]);

    // Extruded S-Wave Geometry for gyp_wave_curve
    const waveGeometry = useMemo(() => {
      if (model.geometryKind !== 'gyp_wave_curve') return null;
      const hw = Math.max(0.4, bounds.rw / 2 - 0.12);
      const hd = Math.max(0.4, bounds.rd / 2 - 0.12);
      const s = new THREE.Shape();
      s.moveTo(-hw, -hd);
      s.lineTo(hw * 0.15, -hd);
      s.bezierCurveTo(hw * 0.55, -hd * 0.35, -hw * 0.45, hd * 0.35, hw * 0.15, hd);
      s.lineTo(-hw, hd);
      s.closePath();
      return new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false });
    }, [model.geometryKind, bounds.rw, bounds.rd]);

    useEffect(() => {
      return () => {
        baseGeometry.dispose();
        outlineGeometry.dispose();
        (outlineObject.material as THREE.Material).dispose();
        starGeometry?.dispose();
        waveGeometry?.dispose();
      };
    }, [baseGeometry, outlineGeometry, outlineObject, starGeometry, waveGeometry]);

    // Safe inner dimensions inset cleanly inside walls so zero sculpted geometry clips exterior walls
    const iw = Math.max(0.65, bounds.rw - 0.16);
    const id = Math.max(0.65, bounds.rd - 0.16);
    const minDim = Math.min(iw, id);
    const dropM = Math.min(0.18, Math.max(0.06, model.dropCm / 100));

    // Dynamic emissive glow boosts cleanly during Sunset/Night!
    const ledBoost = isNight
      ? 2.25
      : interiorLightIntensity > 0.35
      ? 1.75
      : 1.35;
    const ledEmissiveInt = ledActive ? ledBoost : 0;

    const gypsumColor = model.baseColor;
    const kind = model.geometryKind;

    // Reusable Recessed Spot Downlight (cylindrical bezel + warm glowing lens)
    const renderSpot = (sx: number, sy: number, sz: number, key: string, ip65 = false) => (
      <group key={key} position={[sx, sy, sz]}>
        <mesh>
          <cylinderGeometry args={[0.052, 0.052, 0.014, 16]} />
          <meshStandardMaterial
            color={ip65 ? '#cbd5e1' : '#e2e8f0'}
            metalness={ip65 ? 0.85 : 0.35}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, -0.008, 0]}>
          <cylinderGeometry args={[0.036, 0.036, 0.006, 16]} />
          <meshStandardMaterial
            color={ledActive ? ledSpec.hex : '#f1f5f9'}
            emissive={ledActive ? new THREE.Color(ledSpec.emissive) : new THREE.Color(0)}
            emissiveIntensity={ledActive ? ledBoost * 1.05 : 0}
            toneMapped={!ledActive}
          />
        </mesh>
      </group>
    );

    // Reusable 4-Wall Perimeter Soffit Box (true extruded 3D dropped border tray + inner hidden LED cove!)
    const renderPerimeterBox = (
      bandW: number,
      boxH: number,
      withInnerLed: boolean,
      withSpots: boolean,
      boxCol = gypsumColor
    ) => {
      const bw = Math.min(bandW, minDim * 0.28);
      const yMid = effectiveCeilY - boxH / 2;
      const ledY = effectiveCeilY - boxH + 0.028;
      const spotY = effectiveCeilY - boxH - 0.004;
      const innerSpanX = Math.max(0.2, iw - bw * 2);
      const innerSpanZ = Math.max(0.2, id - bw * 2);

      return (
        <group position={[bounds.cx, 0, bounds.cz]}>
          {/* Front & Back Soffit Beams */}
          <mesh position={[0, yMid, -id / 2 + bw / 2]} castShadow receiveShadow>
            <boxGeometry args={[iw, boxH, bw]} />
            <meshStandardMaterial color={boxCol} roughness={model.roughness} />
          </mesh>
          <mesh position={[0, yMid, id / 2 - bw / 2]} castShadow receiveShadow>
            <boxGeometry args={[iw, boxH, bw]} />
            <meshStandardMaterial color={boxCol} roughness={model.roughness} />
          </mesh>
          {/* Left & Right Soffit Beams */}
          <mesh position={[-iw / 2 + bw / 2, yMid, 0]} castShadow receiveShadow>
            <boxGeometry args={[bw, boxH, innerSpanZ]} />
            <meshStandardMaterial color={boxCol} roughness={model.roughness} />
          </mesh>
          <mesh position={[iw / 2 - bw / 2, yMid, 0]} castShadow receiveShadow>
            <boxGeometry args={[bw, boxH, innerSpanZ]} />
            <meshStandardMaterial color={boxCol} roughness={model.roughness} />
          </mesh>

          {/* Hidden LED Cove Strips tucked inside all 4 inner edges! */}
          {withInnerLed && ledActive && (
            <>
              <mesh position={[0, ledY, -innerSpanZ / 2 - 0.008]}>
                <boxGeometry args={[innerSpanX, 0.016, 0.016]} />
                <meshStandardMaterial
                  color={ledSpec.hex}
                  emissive={new THREE.Color(ledSpec.emissive)}
                  emissiveIntensity={ledEmissiveInt}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0, ledY, innerSpanZ / 2 + 0.008]}>
                <boxGeometry args={[innerSpanX, 0.016, 0.016]} />
                <meshStandardMaterial
                  color={ledSpec.hex}
                  emissive={new THREE.Color(ledSpec.emissive)}
                  emissiveIntensity={ledEmissiveInt}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[-innerSpanX / 2 - 0.008, ledY, 0]}>
                <boxGeometry args={[0.016, 0.016, innerSpanZ]} />
                <meshStandardMaterial
                  color={ledSpec.hex}
                  emissive={new THREE.Color(ledSpec.emissive)}
                  emissiveIntensity={ledEmissiveInt}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[innerSpanX / 2 + 0.008, ledY, 0]}>
                <boxGeometry args={[0.016, 0.016, innerSpanZ]} />
                <meshStandardMaterial
                  color={ledSpec.hex}
                  emissive={new THREE.Color(ledSpec.emissive)}
                  emissiveIntensity={ledEmissiveInt}
                  toneMapped={false}
                />
              </mesh>
            </>
          )}

          {/* Recessed Corner & Mid-Span Downlight Spots */}
          {withSpots && (
            <>
              {renderSpot(-iw / 2 + bw / 2, spotY, -id / 2 + bw / 2, 'sp-tl')}
              {renderSpot(iw / 2 - bw / 2, spotY, -id / 2 + bw / 2, 'sp-tr')}
              {renderSpot(-iw / 2 + bw / 2, spotY, id / 2 - bw / 2, 'sp-bl')}
              {renderSpot(iw / 2 - bw / 2, spotY, id / 2 - bw / 2, 'sp-br')}
              {iw > 3.2 && (
                <>
                  {renderSpot(0, spotY, -id / 2 + bw / 2, 'sp-tm')}
                  {renderSpot(0, spotY, id / 2 - bw / 2, 'sp-bm')}
                </>
              )}
            </>
          )}
        </group>
      );
    };

    // Reusable 3D Perimeter Baget Crown Molding + Central Sculpted Plaster Rozetka
    const renderBagetAndRosette = (goldAccent: boolean) => {
      const bagetH = 0.075;
      const bagetW = 0.065;
      const by = effectiveCeilY - bagetH / 2;
      const moldCol = goldAccent ? '#d4af37' : '#f1ede4';
      const moldMetal = goldAccent ? 0.65 : 0.05;
      const rozR = Math.min(0.42, minDim * 0.16);

      return (
        <group position={[bounds.cx, 0, bounds.cz]}>
          {/* 4 Perimeter Crown Cornice Rails (Baget) */}
          <mesh position={[0, by, -id / 2 + bagetW / 2]} castShadow>
            <boxGeometry args={[iw, bagetH, bagetW]} />
            <meshStandardMaterial color={moldCol} metalness={moldMetal} roughness={0.38} />
          </mesh>
          <mesh position={[0, by, id / 2 - bagetW / 2]} castShadow>
            <boxGeometry args={[iw, bagetH, bagetW]} />
            <meshStandardMaterial color={moldCol} metalness={moldMetal} roughness={0.38} />
          </mesh>
          <mesh position={[-iw / 2 + bagetW / 2, by, 0]} castShadow>
            <boxGeometry args={[bagetW, bagetH, id - bagetW * 2]} />
            <meshStandardMaterial color={moldCol} metalness={moldMetal} roughness={0.38} />
          </mesh>
          <mesh position={[iw / 2 - bagetW / 2, by, 0]} castShadow>
            <boxGeometry args={[bagetW, bagetH, id - bagetW * 2]} />
            <meshStandardMaterial color={moldCol} metalness={moldMetal} roughness={0.38} />
          </mesh>

          {/* Central Sculpted 3D Plaster / Gold Medallion (Rozetka) */}
          {model.hasRosette && (
            <group position={[0, effectiveCeilY - 0.022, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[rozR, rozR * 0.92, 0.032, 32]} />
                <meshStandardMaterial color="#f5f0e4" roughness={0.55} />
              </mesh>
              <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[rozR * 0.78, 0.018, 12, 32]} />
                <meshStandardMaterial color={moldCol} metalness={moldMetal} roughness={0.32} />
              </mesh>
              <mesh position={[0, -0.022, 0]}>
                <cylinderGeometry args={[rozR * 0.32, rozR * 0.28, 0.024, 24]} />
                <meshStandardMaterial color={moldCol} metalness={moldMetal} roughness={0.32} />
              </mesh>
            </group>
          )}
        </group>
      );
    };

    const handleClickCeiling = (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onSelectRoomCeiling(room.id);
    };

    return (
      <group onClick={handleClickCeiling}>
        {/* 1. Base Room Ceiling Polygon (Exact room.polygon, facing down into room!) */}
        <mesh
          geometry={baseGeometry}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, effectiveCeilY, 0]}
          receiveShadow
        >
          <meshStandardMaterial
            ref={baseMatRef}
            map={tex.map}
            color={tex.isLoaded && tex.map ? '#ffffff' : model.baseColor}
            roughness={model.roughness}
            metalness={model.metalness}
            emissive={
              kind === 'translucent_glow' && ledActive
                ? new THREE.Color(ledSpec.emissive)
                : isSelected
                ? new THREE.Color('#0284c7')
                : new THREE.Color(0)
            }
            emissiveIntensity={
              kind === 'translucent_glow' && ledActive ? 0.85 : isSelected ? 0.14 : 0
            }
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* 2. True Sculpted 3D Relief Elements Based on Selected Ceiling Archetype */}

        {/* A. Kaskadli 2-Darajali LED */}
        {kind === 'gyp_cascade_2level' && renderPerimeterBox(0.42, dropM, true, true)}

        {/* B. Geometrik 4-Seksiyali LED (Photo 5.38.33 PM: 4 recessed wells + center boss!) */}
        {kind === 'gyp_geo_4zone' && (
          <>
            {renderPerimeterBox(0.32, dropM, true, true)}
            <group position={[bounds.cx, effectiveCeilY - dropM / 2, bounds.cz]}>
              {/* Cross-Beams Splitting Room into 4 Recessed Wells */}
              <mesh castShadow receiveShadow>
                <boxGeometry args={[iw - 0.5, dropM * 0.85, 0.24]} />
                <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
              </mesh>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.24, dropM * 0.85, id - 0.5]} />
                <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
              </mesh>
              {/* Glowing LED Strips along Cross-Beams */}
              {ledActive && (
                <>
                  <mesh position={[0, -dropM * 0.28, 0.125]}>
                    <boxGeometry args={[iw - 0.65, 0.015, 0.014]} />
                    <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                  </mesh>
                  <mesh position={[0, -dropM * 0.28, -0.125]}>
                    <boxGeometry args={[iw - 0.65, 0.015, 0.014]} />
                    <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                  </mesh>
                </>
              )}
              {/* Central Circular Chandelier Podium Boss */}
              <mesh position={[0, -0.01, 0]} castShadow>
                <cylinderGeometry args={[Math.min(0.46, minDim * 0.18), Math.min(0.46, minDim * 0.18), dropM * 0.92, 32]} />
                <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
              </mesh>
            </group>
          </>
        )}

        {/* C. Doiraviy 3D Kaskad / Gumbazli 3D / Spiral 3D */}
        {(kind === 'gyp_circle_cascade' || kind === 'fig_3d_dome' || kind === 'gyp_spiral_3d') && (
          <>
            {renderPerimeterBox(0.24, dropM * 0.55, false, model.hasSpots)}
            <group position={[bounds.cx, effectiveCeilY, bounds.cz]}>
              {[
                { r: minDim * 0.39, tube: 0.095, y: -dropM * 0.45 },
                { r: minDim * 0.26, tube: 0.075, y: -dropM * 0.78 },
                ...(kind === 'fig_3d_dome' ? [{ r: minDim * 0.14, tube: 0.055, y: -dropM * 0.95 }] : []),
              ].map((ring, ri) => (
                <group key={`cring-${ri}`} position={[0, ring.y, 0]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
                    <torusGeometry
                      args={[
                        ring.r,
                        ring.tube,
                        12,
                        48,
                        kind === 'gyp_spiral_3d' ? Math.PI * 1.55 : Math.PI * 2,
                      ]}
                    />
                    <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
                  </mesh>
                  {ledActive && (
                    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
                      <torusGeometry
                        args={[
                          ring.r - ring.tube * 0.82,
                          0.014,
                          10,
                          48,
                          kind === 'gyp_spiral_3d' ? Math.PI * 1.55 : Math.PI * 2,
                        ]}
                      />
                      <meshStandardMaterial
                        color={ledSpec.hex}
                        emissive={new THREE.Color(ledSpec.emissive)}
                        emissiveIntensity={ledEmissiveInt}
                        toneMapped={false}
                      />
                    </mesh>
                  )}
                </group>
              ))}
            </group>
          </>
        )}

        {/* D. Kessonli Klassik 3D Grid */}
        {kind === 'gyp_coffered_grid' && (
          <group position={[bounds.cx, effectiveCeilY - dropM / 2, bounds.cz]}>
            {renderPerimeterBox(0.22, dropM, true, false)}
            {[-0.18, 0.18].map((frac, bi) => (
              <mesh key={`cofx-${bi}`} position={[frac * iw, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.14, dropM, id - 0.1]} />
                <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
              </mesh>
            ))}
            <mesh position={[0, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[iw - 0.1, dropM, 0.14]} />
              <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
            </mesh>
          </group>
        )}

        {/* E. To'lqinsimon Egri 3D (Extruded Bezier S-Wave Soffit) */}
        {kind === 'gyp_wave_curve' && waveGeometry && (
          <group position={[bounds.cx, effectiveCeilY, bounds.cz]}>
            <mesh
              geometry={waveGeometry}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
            </mesh>
            {ledActive && (
              <mesh position={[0.04, -0.1, 0]}>
                <boxGeometry args={[0.024, 0.018, id * 0.92]} />
                <meshStandardMaterial
                  color={ledSpec.hex}
                  emissive={new THREE.Color(ledSpec.emissive)}
                  emissiveIntensity={ledEmissiveInt}
                  toneMapped={false}
                />
              </mesh>
            )}
            {renderSpot(-iw * 0.28, -0.132, -id * 0.25, 'wsp-1')}
            {renderSpot(-iw * 0.28, -0.132, id * 0.25, 'wsp-2')}
            {renderSpot(iw * 0.25, -0.01, 0, 'wsp-3')}
          </group>
        )}

        {/* F. Suzuvchi Perimetr LED & EuroKraab Soyali Profil (2.5cm Shadow Gap!) */}
        {(kind === 'gyp_floating_perimeter' || kind === 'eurokraab_shadow' || kind === 'translucent_glow') && (
          <group position={[bounds.cx, 0, bounds.cz]}>
            {/* Dark Shadow Channel Perimeter Frame */}
            {kind === 'eurokraab_shadow' || kind === 'translucent_glow' ? (
              <>
                <mesh position={[0, effectiveCeilY - 0.03, -id / 2]}>
                  <boxGeometry args={[iw + 0.08, 0.06, 0.035]} />
                  <meshStandardMaterial color="#111318" roughness={0.5} />
                </mesh>
                <mesh position={[0, effectiveCeilY - 0.03, id / 2]}>
                  <boxGeometry args={[iw + 0.08, 0.06, 0.035]} />
                  <meshStandardMaterial color="#111318" roughness={0.5} />
                </mesh>
                <mesh position={[-iw / 2, effectiveCeilY - 0.03, 0]}>
                  <boxGeometry args={[0.035, 0.06, id + 0.08]} />
                  <meshStandardMaterial color="#111318" roughness={0.5} />
                </mesh>
                <mesh position={[iw / 2, effectiveCeilY - 0.03, 0]}>
                  <boxGeometry args={[0.035, 0.06, id + 0.08]} />
                  <meshStandardMaterial color="#111318" roughness={0.5} />
                </mesh>
              </>
            ) : (
              /* Floating Recessed Main Drop Panel with Glowing Perimeter Gap */
              <mesh position={[0, effectiveCeilY - 0.055, 0]} castShadow receiveShadow>
                <boxGeometry args={[iw - 0.09, 0.065, id - 0.09]} />
                <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
              </mesh>
            )}

            {/* Continuous Wall-Wash Perimeter LED Glow */}
            {ledActive && kind !== 'translucent_glow' && (
              <>
                <mesh position={[0, effectiveCeilY - 0.032, -id / 2 + 0.03]}>
                  <boxGeometry args={[iw - 0.08, 0.016, 0.016]} />
                  <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                </mesh>
                <mesh position={[0, effectiveCeilY - 0.032, id / 2 - 0.03]}>
                  <boxGeometry args={[iw - 0.08, 0.016, 0.016]} />
                  <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                </mesh>
                <mesh position={[-iw / 2 + 0.03, effectiveCeilY - 0.032, 0]}>
                  <boxGeometry args={[0.016, 0.016, id - 0.08]} />
                  <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                </mesh>
                <mesh position={[iw / 2 - 0.03, effectiveCeilY - 0.032, 0]}>
                  <boxGeometry args={[0.016, 0.016, id - 0.08]} />
                  <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                </mesh>
              </>
            )}

            {model.hasSpots && (
              <>
                {renderSpot(-iw * 0.28, effectiveCeilY - (kind === 'gyp_floating_perimeter' ? 0.09 : 0.01), -id * 0.25, 'fl-1')}
                {renderSpot(iw * 0.28, effectiveCeilY - (kind === 'gyp_floating_perimeter' ? 0.09 : 0.01), -id * 0.25, 'fl-2')}
                {renderSpot(-iw * 0.28, effectiveCeilY - (kind === 'gyp_floating_perimeter' ? 0.09 : 0.01), id * 0.25, 'fl-3')}
                {renderSpot(iw * 0.28, effectiveCeilY - (kind === 'gyp_floating_perimeter' ? 0.09 : 0.01), id * 0.25, 'fl-4')}
              </>
            )}
          </group>
        )}

        {/* G. 3D Bo'rtma Kvadrat / Labirint Romb */}
        {(kind === 'fig_3d_square' || kind === 'gyp_labyrinth_rhombus') && (
          <group
            position={[bounds.cx, effectiveCeilY, bounds.cz]}
            rotation={[0, kind === 'gyp_labyrinth_rhombus' ? Math.PI / 4 : 0, 0]}
          >
            {[0.68, 0.44].map((scaleF, ti) => {
              const sw = minDim * scaleF;
              const sd = kind === 'gyp_labyrinth_rhombus' ? sw : id * scaleF;
              const bh = 0.055 + ti * 0.045;
              const barW = 0.14;
              return (
                <group key={`sqtier-${ti}`} position={[0, -bh / 2, 0]}>
                  <mesh position={[0, 0, -sd / 2]} castShadow>
                    <boxGeometry args={[sw, bh, barW]} />
                    <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
                  </mesh>
                  <mesh position={[0, 0, sd / 2]} castShadow>
                    <boxGeometry args={[sw, bh, barW]} />
                    <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
                  </mesh>
                  <mesh position={[-sw / 2, 0, 0]} castShadow>
                    <boxGeometry args={[barW, bh, sd]} />
                    <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
                  </mesh>
                  <mesh position={[sw / 2, 0, 0]} castShadow>
                    <boxGeometry args={[barW, bh, sd]} />
                    <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
                  </mesh>
                  {ledActive && (
                    <mesh position={[0, -bh / 2 + 0.012, -sd / 2 + barW / 2 + 0.008]}>
                      <boxGeometry args={[sw - barW, 0.014, 0.014]} />
                      <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                    </mesh>
                  )}
                </group>
              );
            })}
          </group>
        )}

        {/* H. 3D Bo'rtma Yulduz Figura */}
        {kind === 'fig_3d_star' && starGeometry && (
          <group position={[bounds.cx, effectiveCeilY, bounds.cz]}>
            {renderPerimeterBox(0.24, 0.08, false, true)}
            <mesh geometry={starGeometry} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
            </mesh>
            {ledActive && (
              <mesh position={[0, -0.095, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[minDim * 0.24, 0.014, 10, 32]} />
                <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
              </mesh>
            )}
          </group>
        )}

        {/* I. 3D Bo'rtma Gul Figura (6 Sculpted 3D Petals + Center Glowing Boss) */}
        {kind === 'fig_3d_flower' && (
          <group position={[bounds.cx, effectiveCeilY, bounds.cz]}>
            {renderPerimeterBox(0.22, 0.08, false, true)}
            {Array.from({ length: 6 }).map((_, pi) => {
              const ang = (pi * Math.PI) / 3;
              const pr = minDim * 0.2;
              return (
                <group
                  key={`petal-${pi}`}
                  position={[Math.cos(ang) * pr, -0.055, Math.sin(ang) * pr]}
                >
                  <mesh castShadow receiveShadow>
                    <cylinderGeometry args={[pr * 0.85, pr * 0.88, 0.09, 24]} />
                    <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
                  </mesh>
                  {ledActive && (
                    <mesh position={[0, -0.032, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[pr * 0.82, 0.011, 8, 24]} />
                      <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                    </mesh>
                  )}
                </group>
              );
            })}
            <mesh position={[0, -0.08, 0]} castShadow>
              <cylinderGeometry args={[minDim * 0.12, minDim * 0.12, 0.12, 24]} />
              <meshStandardMaterial color={gypsumColor} roughness={model.roughness} />
            </mesh>
          </group>
        )}

        {/* J. Classic Baroque Gold, Black-Gold Royal Frame & Neoclassic Baget */}
        {(kind === 'classic_baroque_gold' ||
          kind === 'classic_black_gold_frame' ||
          kind === 'classic_neoclassic_baget') && (
          <>
            {kind !== 'classic_neoclassic_baget' &&
              renderPerimeterBox(
                0.32,
                0.13,
                true,
                true,
                kind === 'classic_black_gold_frame' ? '#231f1c' : '#f5efe2'
              )}
            {renderBagetAndRosette(kind !== 'classic_neoclassic_baget')}
          </>
        )}

        {/* K. POTOLOK.UZ Magnetic Track Systems (U-Shape & Parallel with 3D Cylindrical Track Spots!) */}
        {(kind === 'magnetic_track_u' || kind === 'magnetic_track_parallel') && (
          <group position={[bounds.cx, effectiveCeilY - 0.018, bounds.cz]}>
            {(() => {
              const tw = iw * 0.72;
              const td = id * 0.72;
              const railW = 0.048;
              const railH = 0.036;
              const spotNodes: Array<[number, number]> =
                kind === 'magnetic_track_u'
                  ? [
                      [-tw / 2, -td * 0.22],
                      [-tw / 2, td * 0.22],
                      [-tw * 0.2, td / 2],
                      [tw * 0.2, td / 2],
                      [tw / 2, -td * 0.22],
                      [tw / 2, td * 0.22],
                    ]
                  : [
                      [-tw * 0.3, -td * 0.32],
                      [0, -td * 0.32],
                      [tw * 0.3, -td * 0.32],
                      [-tw * 0.3, td * 0.32],
                      [0, td * 0.32],
                      [tw * 0.3, td * 0.32],
                    ];

              return (
                <>
                  {kind === 'magnetic_track_u' ? (
                    <>
                      <mesh position={[-tw / 2, 0, 0]} castShadow>
                        <boxGeometry args={[railW, railH, td]} />
                        <meshStandardMaterial color="#14171c" metalness={0.55} roughness={0.35} />
                      </mesh>
                      <mesh position={[tw / 2, 0, 0]} castShadow>
                        <boxGeometry args={[railW, railH, td]} />
                        <meshStandardMaterial color="#14171c" metalness={0.55} roughness={0.35} />
                      </mesh>
                      <mesh position={[0, 0, td / 2]} castShadow>
                        <boxGeometry args={[tw + railW, railH, railW]} />
                        <meshStandardMaterial color="#14171c" metalness={0.55} roughness={0.35} />
                      </mesh>
                    </>
                  ) : (
                    <>
                      <mesh position={[0, 0, -td * 0.32]} castShadow>
                        <boxGeometry args={[tw, railH, railW]} />
                        <meshStandardMaterial color="#14171c" metalness={0.55} roughness={0.35} />
                      </mesh>
                      <mesh position={[0, 0, td * 0.32]} castShadow>
                        <boxGeometry args={[tw, railH, railW]} />
                        <meshStandardMaterial color="#14171c" metalness={0.55} roughness={0.35} />
                      </mesh>
                    </>
                  )}

                  {/* 3D Directional Cylindrical Magnetic Track Spotlights */}
                  {spotNodes.map(([sx, sz], si) => (
                    <group key={`tspot-${si}`} position={[sx, -0.055, sz]}>
                      <mesh rotation={[0.25, si * 0.8, 0]} castShadow>
                        <cylinderGeometry args={[0.032, 0.032, 0.1, 16]} />
                        <meshStandardMaterial color="#181b20" metalness={0.62} roughness={0.3} />
                      </mesh>
                      <mesh position={[0, -0.052, 0]} rotation={[0.25, si * 0.8, 0]}>
                        <cylinderGeometry args={[0.025, 0.025, 0.008, 14]} />
                        <meshStandardMaterial
                          color={ledActive ? ledSpec.hex : '#e2e8f0'}
                          emissive={ledActive ? new THREE.Color(ledSpec.emissive) : new THREE.Color(0)}
                          emissiveIntensity={ledActive ? ledBoost * 1.1 : 0}
                          toneMapped={!ledActive}
                        />
                      </mesh>
                    </group>
                  ))}
                </>
              );
            })()}
          </group>
        )}

        {/* L. POTOLOK.UZ Linear LED Light Lines (Intersecting / Double Square / Nested Frames) */}
        {(kind === 'linear_intersect' ||
          kind === 'linear_double_square' ||
          kind === 'linear_nested_frames') && (
          <group position={[bounds.cx, effectiveCeilY - 0.012, bounds.cz]}>
            {(() => {
              const barW = 0.044;
              const barH = 0.018;
              const renderGlowBar = (bx: number, bz: number, lenX: number, lenZ: number, rotY: number, k: string) => (
                <mesh key={k} position={[bx, 0, bz]} rotation={[0, rotY, 0]}>
                  <boxGeometry args={[lenX, barH, lenZ]} />
                  <meshStandardMaterial
                    color={ledActive ? ledSpec.hex : '#e2e8f0'}
                    emissive={ledActive ? new THREE.Color(ledSpec.emissive) : new THREE.Color(0)}
                    emissiveIntensity={ledActive ? ledBoost * 1.2 : 0}
                    toneMapped={!ledActive}
                  />
                </mesh>
              );

              if (kind === 'linear_intersect') {
                const diag = Math.hypot(iw * 0.78, id * 0.78);
                const ang = Math.atan2(id, iw);
                return (
                  <>
                    {renderGlowBar(0, 0, diag, barW, ang, 'li-1')}
                    {renderGlowBar(0, 0, diag, barW, -ang, 'li-2')}
                  </>
                );
              }

              if (kind === 'linear_double_square') {
                const s1 = minDim * 0.56;
                const s2 = minDim * 0.44;
                const off = minDim * 0.14;
                const drawRect = (cxR: number, czR: number, rwR: number, rdR: number, pfx: string) => (
                  <group key={pfx} position={[cxR, 0, czR]}>
                    {renderGlowBar(0, -rdR / 2, rwR, barW, 0, `${pfx}-t`)}
                    {renderGlowBar(0, rdR / 2, rwR, barW, 0, `${pfx}-b`)}
                    {renderGlowBar(-rwR / 2, 0, barW, rdR, 0, `${pfx}-l`)}
                    {renderGlowBar(rwR / 2, 0, barW, rdR, 0, `${pfx}-r`)}
                  </group>
                );
                return (
                  <>
                    {drawRect(-off, -off * 0.7, s1, s1 * 0.85, 'sq1')}
                    {drawRect(off, off * 0.7, s2, s2 * 0.85, 'sq2')}
                  </>
                );
              }

              // linear_nested_frames
              return (
                <>
                  {[0.74, 0.46].map((f, fi) => {
                    const rwR = iw * f;
                    const rdR = id * f;
                    return (
                      <group key={`nf-${fi}`}>
                        {renderGlowBar(0, -rdR / 2, rwR, barW, 0, `nf-${fi}-t`)}
                        {renderGlowBar(0, rdR / 2, rwR, barW, 0, `nf-${fi}-b`)}
                        {renderGlowBar(-rwR / 2, 0, barW, rdR, 0, `nf-${fi}-l`)}
                        {renderGlowBar(rwR / 2, 0, barW, rdR, 0, `nf-${fi}-r`)}
                      </group>
                    );
                  })}
                </>
              );
            })()}
          </group>
        )}

        {/* M. Oriental Starry Dome Raised Golden Ring + Starry Sky LED Cove */}
        {kind === 'photo_oriental_dome' && (
          <>
            {renderPerimeterBox(0.28, 0.13, true, true, '#1c2440')}
            <group position={[bounds.cx, effectiveCeilY - 0.05, bounds.cz]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[minDim * 0.36, 0.048, 12, 36]} />
                <meshStandardMaterial color="#d4af37" metalness={0.78} roughness={0.26} />
              </mesh>
              {ledActive && (
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                  <torusGeometry args={[minDim * 0.33, 0.014, 10, 36]} />
                  <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                </mesh>
              )}
            </group>
          </>
        )}

        {/* N. 3D Wood Slats (Reyka + LED) & Aluminum Grilyato */}
        {kind === 'slat_wood_led' && (
          <group position={[bounds.cx, effectiveCeilY - 0.036, bounds.cz]}>
            {/* Dark Acoustic Felt Backing */}
            <mesh position={[0, 0.028, 0]}>
              <boxGeometry args={[iw, 0.012, id]} />
              <meshStandardMaterial color="#181a1f" roughness={0.92} />
            </mesh>
            {(() => {
              const slatStep = 0.14;
              const count = Math.min(28, Math.max(4, Math.floor(iw / slatStep)));
              const startX = -((count - 1) * slatStep) / 2;
              return Array.from({ length: count }).map((_, si) => {
                const sx = startX + si * slatStep;
                const isLedSlot = si === Math.floor(count * 0.33) || si === Math.floor(count * 0.67);
                if (isLedSlot && ledActive) {
                  return (
                    <mesh key={`wled-${si}`} position={[sx, -0.01, 0]}>
                      <boxGeometry args={[0.032, 0.022, id - 0.12]} />
                      <meshStandardMaterial color={ledSpec.hex} emissive={new THREE.Color(ledSpec.emissive)} emissiveIntensity={ledEmissiveInt} toneMapped={false} />
                    </mesh>
                  );
                }
                return (
                  <mesh key={`wslat-${si}`} position={[sx, 0, 0]} castShadow receiveShadow>
                    <boxGeometry args={[0.055, 0.052, id - 0.06]} />
                    <meshStandardMaterial color="#a47548" roughness={0.52} />
                  </mesh>
                );
              });
            })()}
          </group>
        )}

        {kind === 'slat_aluminum' && (
          <group position={[bounds.cx, effectiveCeilY - 0.035, bounds.cz]}>
            {(() => {
              const step = 0.32;
              const nx = Math.min(14, Math.max(3, Math.floor(iw / step)));
              const nz = Math.min(14, Math.max(3, Math.floor(id / step)));
              return (
                <>
                  {Array.from({ length: nx }).map((_, xi) => (
                    <mesh key={`gx-${xi}`} position={[-((nx - 1) * step) / 2 + xi * step, 0, 0]}>
                      <boxGeometry args={[0.018, 0.045, id - 0.06]} />
                      <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.28} />
                    </mesh>
                  ))}
                  {Array.from({ length: nz }).map((_, zi) => (
                    <mesh key={`gz-${zi}`} position={[0, 0, -((nz - 1) * step) / 2 + zi * step]}>
                      <boxGeometry args={[iw - 0.06, 0.045, 0.018]} />
                      <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.28} />
                    </mesh>
                  ))}
                </>
              );
            })()}
            {renderSpot(-iw * 0.25, -0.025, -id * 0.25, 'al-1', true)}
            {renderSpot(iw * 0.25, -0.025, -id * 0.25, 'al-2', true)}
            {renderSpot(-iw * 0.25, -0.025, id * 0.25, 'al-3', true)}
            {renderSpot(iw * 0.25, -0.025, id * 0.25, 'al-4', true)}
          </group>
        )}

        {/* O. Wet-Room GKLV + Waterproof IP65 Chrome Spots / Stretch Spots */}
        {(kind === 'wet_gklv_spots' ||
          kind === 'stretch_satin_cream' ||
          kind === 'stretch_gloss_white' ||
          kind === 'stretch_anthracite' ||
          kind === 'photo_blue_floral') && (
          <group position={[bounds.cx, effectiveCeilY - 0.008, bounds.cz]}>
            {renderSpot(-iw * 0.28, 0, -id * 0.25, 'gs-1', kind === 'wet_gklv_spots')}
            {renderSpot(iw * 0.28, 0, -id * 0.25, 'gs-2', kind === 'wet_gklv_spots')}
            {renderSpot(-iw * 0.28, 0, id * 0.25, 'gs-3', kind === 'wet_gklv_spots')}
            {renderSpot(iw * 0.28, 0, id * 0.25, 'gs-4', kind === 'wet_gklv_spots')}
          </group>
        )}

        {/* 3. Subtle Ceiling Room-Wash Point Light (Responds Live to LED Color & Night Mode!) */}
        {ledActive && (model.hasLedCove || model.hasTrack) && (
          <pointLight
            position={[bounds.cx, effectiveCeilY - 0.28, bounds.cz]}
            color={ledSpec.lightHex}
            intensity={isNight ? 1.85 : 0.65}
            distance={Math.max(5.5, Math.max(bounds.rw, bounds.rd) * 1.45)}
            decay={2.0}
          />
        )}

        {/* 4. Crisp Cyan Selection Outline when This Room's Ceiling is Selected */}
        {isSelected && <primitive object={outlineObject} />}
      </group>
    );
  }
);
CeilingMesh3D.displayName = 'CeilingMesh3D';
