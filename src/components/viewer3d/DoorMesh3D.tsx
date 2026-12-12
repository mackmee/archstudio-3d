'use client';

import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Opening } from '@/types/floorplan';
import { MaterialItem } from '@/data/materials';
import {
  DoorCatalogItem,
  DoorHandleFinish,
  getDoorById,
} from '@/data/doorsCatalog';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { useDoorLeafTexture, usePbrMaterialMaps } from '@/lib/textures';

interface DoorMesh3DProps {
  opening: Opening;
  x: number;
  worldX: number;
  worldZ: number;
  width: number;
  height: number;
  wallThickness: number;
  isExteriorWall: boolean;
  matA: MaterialItem;
  matB: MaterialItem;
  opacity?: number;
  cameraMode: 'orbit' | 'walkthrough';
}

const HANDLE_COLORS: Record<DoorHandleFinish, { color: string; metalness: number; roughness: number }> = {
  black: { color: '#1a1d24', metalness: 0.45, roughness: 0.42 },
  gold: { color: '#d4af37', metalness: 0.88, roughness: 0.22 },
  chrome: { color: '#e2e8f0', metalness: 0.92, roughness: 0.16 },
};

/**
 * Stage 18: True Interactive 3D Swinging Architectural Door
 * - Supports Solid, Glazed (real semi-transparent glass panes + muntins),
 *   Hidden Invisible (wall-matched paint/wallpaper + 3mm aluminum shadow-gap reveal),
 *   and Armored Exterior Entrance doors.
 * - True hinge-edge pivot animation (0° <-> 85°), single-click select, double-click swing,
 *   and automatic proximity open/close in Walkthrough mode.
 */
export const DoorMesh3D: React.FC<DoorMesh3DProps> = ({
  opening,
  x,
  worldX,
  worldZ,
  width,
  height,
  wallThickness,
  isExteriorWall,
  matA,
  matB,
  opacity = 1.0,
  cameraMode,
}) => {
  const { invalidate } = useThree();
  const isOpen = useFloorplanStore((s) => Boolean(s.openDoors[opening.id] ?? opening.isOpen3D));
  const toggleDoorOpen = useFloorplanStore((s) => s.toggleDoorOpen);
  const setDoorOpen = useFloorplanStore((s) => s.setDoorOpen);
  const selected3DTarget = useFloorplanStore((s) => s.selected3DTarget);
  const setSelected3DTarget = useFloorplanStore((s) => s.setSelected3DTarget);
  const setSelectedId = useFloorplanStore((s) => s.setSelectedId);

  const isSelected = selected3DTarget?.type === 'door' && selected3DTarget.id === opening.id;
  const [hovered, setHovered] = useState(false);

  const doorPivotRef = useRef<THREE.Group | null>(null);
  const currentAngleRef = useRef(0);
  const autoOpenedByWalkthroughRef = useRef(false);

  const doorModel: DoorCatalogItem = useMemo(
    () => getDoorById(opening.doorModelId, isExteriorWall),
    [opening.doorModelId, isExteriorWall]
  );

  const isHidden = doorModel.doorType === 'hidden';
  const isGlazed = doorModel.doorType === 'glazed';
  const isEntrance = doorModel.doorType === 'entrance';
  const flip = Boolean(opening.flip);

  const handleFinish: DoorHandleFinish = opening.handleFinish || (isEntrance ? 'black' : 'black');
  const handleMatSpec = HANDLE_COLORS[handleFinish];

  // Dimensions
  const frameThickness = isHidden ? 0.012 : isEntrance ? 0.055 : 0.04;
  const frameDepth = wallThickness + (isHidden ? 0.002 : isEntrance ? 0.03 : 0.02);
  const doorWidth = Math.max(0.45, width - frameThickness * 2);
  const doorHeight = Math.max(1.8, height - frameThickness);
  const doorThick = isEntrance ? 0.075 : 0.042;

  const openAngle = flip ? -(85 * Math.PI) / 180 : (85 * Math.PI) / 180;
  const hingeX = flip ? width / 2 - frameThickness : -width / 2 + frameThickness;
  const leafCenterX = flip ? -doorWidth / 2 : doorWidth / 2;
  const handleX = flip ? -doorWidth + 0.095 : doorWidth - 0.095;

  // Load real door-leaf texture for non-hidden doors (zero white flash, progressive thumb -> HD leaf)
  const leafTex = useDoorLeafTexture(
    isHidden ? undefined : doorModel.leafTextureUrl,
    isHidden ? undefined : doorModel.thumbnailUrl
  );

  // For Hidden (Invisible) doors, dynamically inherit the host wall's Side A & Side B materials
  // with exact world-aligned UV offset so damask wallpaper or paint continues seamlessly!
  const hiddenUvOffset = useMemo(
    () => ({
      uMeters: Math.max(0, x - doorWidth / 2),
      vMeters: 0,
    }),
    [x, doorWidth]
  );
  const wallPbrA = usePbrMaterialMaps(matA, doorWidth, doorHeight, hiddenUvOffset);
  const wallPbrB = usePbrMaterialMaps(matB, doorWidth, doorHeight, hiddenUvOffset);

  // Smooth frame-rate-independent hinge swing animation + Walkthrough proximity auto-open & auto-close
  useFrame((state, delta) => {
    if (cameraMode === 'walkthrough') {
      const cam = state.camera.position;
      const distXZ = Math.hypot(cam.x - worldX, cam.z - worldZ);
      if (!isOpen && distXZ < 1.4) {
        autoOpenedByWalkthroughRef.current = true;
        setDoorOpen(opening.id, true);
      } else if (isOpen && autoOpenedByWalkthroughRef.current && distXZ > 2.55) {
        autoOpenedByWalkthroughRef.current = false;
        setDoorOpen(opening.id, false);
      }
    }

    const targetAngle = isOpen ? openAngle : 0;
    if (doorPivotRef.current) {
      const diff = targetAngle - currentAngleRef.current;
      if (Math.abs(diff) > 0.0015) {
        const factor = 1 - Math.exp(-11 * Math.min(delta, 0.05));
        currentAngleRef.current += diff * factor;
        doorPivotRef.current.rotation.y = currentAngleRef.current;
        invalidate();
      } else if (currentAngleRef.current !== targetAngle) {
        currentAngleRef.current = targetAngle;
        doorPivotRef.current.rotation.y = targetAngle;
        invalidate();
      }
    }
  });

  // Emissive selection / hover highlight
  const highlightColor = useMemo(
    () =>
      isSelected
        ? new THREE.Color('#0284c7')
        : hovered
        ? new THREE.Color('#38bdf8')
        : new THREE.Color(0),
    [isSelected, hovered]
  );
  const highlightIntensity = isSelected ? 0.34 : hovered ? 0.18 : 0;

  // Build 6-material array for Solid / Entrance / Hidden door leaf
  const leafMaterials = useMemo(() => {
    if (isHidden) {
      const edgeMat = new THREE.MeshStandardMaterial({
        color: '#27272a',
        roughness: 0.45,
        metalness: 0.35,
        transparent: opacity < 0.98,
        opacity,
      });
      const sideAMat = new THREE.MeshStandardMaterial({
        map: wallPbrA.map,
        normalMap: wallPbrA.normalMap,
        roughnessMap: wallPbrA.roughnessMap,
        bumpMap: wallPbrA.bumpMap,
        bumpScale: wallPbrA.bumpScale,
        color: wallPbrA.isRealPbr && wallPbrA.map ? '#ffffff' : matA.color,
        roughness: wallPbrA.roughnessMap ? 1.0 : matA.roughness,
        metalness: matA.metalness,
        emissive: highlightColor,
        emissiveIntensity: highlightIntensity,
        transparent: opacity < 0.98,
        opacity,
      });
      const sideBMat = new THREE.MeshStandardMaterial({
        map: wallPbrB.map,
        normalMap: wallPbrB.normalMap,
        roughnessMap: wallPbrB.roughnessMap,
        bumpMap: wallPbrB.bumpMap,
        bumpScale: wallPbrB.bumpScale,
        color: wallPbrB.isRealPbr && wallPbrB.map ? '#ffffff' : matB.color,
        roughness: wallPbrB.roughnessMap ? 1.0 : matB.roughness,
        metalness: matB.metalness,
        emissive: highlightColor,
        emissiveIntensity: highlightIntensity,
        transparent: opacity < 0.98,
        opacity,
      });
      return [edgeMat, edgeMat, edgeMat, edgeMat, sideAMat, sideBMat];
    }

    const edgeMat = new THREE.MeshStandardMaterial({
      color: doorModel.baseColorHex,
      roughness: isEntrance ? 0.38 : 0.46,
      metalness: isEntrance ? 0.25 : 0.05,
      emissive: highlightColor,
      emissiveIntensity: highlightIntensity * 0.6,
      transparent: opacity < 0.98,
      opacity,
    });

    const faceMat = new THREE.MeshStandardMaterial({
      map: leafTex.map,
      color: leafTex.isLoaded && leafTex.map ? '#ffffff' : doorModel.baseColorHex,
      roughness: isEntrance ? 0.38 : 0.42,
      metalness: isEntrance ? 0.16 : 0.05,
      emissive: highlightColor,
      emissiveIntensity: highlightIntensity,
      transparent: opacity < 0.98,
      opacity,
    });

    return [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat];
  }, [
    isHidden,
    isEntrance,
    doorModel.baseColorHex,
    leafTex.map,
    leafTex.isLoaded,
    wallPbrA,
    wallPbrB,
    matA.color,
    matA.roughness,
    matA.metalness,
    matB.color,
    matB.roughness,
    matB.metalness,
    highlightColor,
    highlightIntensity,
    opacity,
  ]);

  useEffect(() => {
    return () => {
      leafMaterials[0]?.dispose();
      leafMaterials[4]?.dispose();
      if (leafMaterials[5] !== leafMaterials[4]) {
        leafMaterials[5]?.dispose();
      }
    };
  }, [leafMaterials]);

  // Frame & Casing dimensions
  const casingWidth = isEntrance ? 0.075 : 0.062;
  const casingThickness = isEntrance ? 0.018 : 0.013;
  const casingZOffset = wallThickness / 2 + 0.0025;
  const frameColor = isHidden ? '#27272a' : doorModel.frameColorHex;

  // Glazed door inset proportions by glassLayout
  const glassSpec = useMemo(() => {
    if (!isGlazed) return null;
    const layout = doorModel.glassLayout || 'upper_grid';
    switch (layout) {
      case 'full_clear':
      case 'full_vertical':
        return {
          stileW: doorWidth * 0.16,
          topRailH: doorHeight * 0.08,
          botRailH: doorHeight * 0.13,
          cols: layout === 'full_clear' ? 1 : 2,
          rows: layout === 'full_clear' ? 1 : 4,
          frosted: layout === 'full_vertical',
          diamond: false,
        };
      case 'partition_grid':
        return {
          stileW: doorWidth * 0.07,
          topRailH: doorHeight * 0.04,
          botRailH: doorHeight * 0.06,
          cols: 2,
          rows: 4,
          frosted: false,
          diamond: false,
        };
      case 'diamond_upper':
        return {
          stileW: doorWidth * 0.17,
          topRailH: doorHeight * 0.09,
          botRailH: doorHeight * 0.36,
          cols: 1,
          rows: 1,
          frosted: true,
          diamond: true,
        };
      case 'narrow_upper':
        return {
          stileW: doorWidth * 0.24,
          topRailH: doorHeight * 0.11,
          botRailH: doorHeight * 0.42,
          cols: 1,
          rows: 1,
          frosted: true,
          diamond: false,
        };
      case 'upper_grid':
      default:
        return {
          stileW: doorWidth * 0.17,
          topRailH: doorHeight * 0.09,
          botRailH: doorHeight * 0.36,
          cols: 2,
          rows: 3,
          frosted: true,
          diamond: false,
        };
    }
  }, [isGlazed, doorModel.glassLayout, doorWidth, doorHeight]);

  // Unified click handlers: Single-click selects door; Double-click swings open/closed!
  const handleSelectClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setSelected3DTarget({ type: 'door', id: opening.id });
    setSelectedId(opening.id);
  };

  const handleToggleDoubleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    autoOpenedByWalkthroughRef.current = false;
    toggleDoorOpen(opening.id);
  };

  return (
    <group position={[x, 0, 0]}>
      {/* 1. Door Frame Jambs & Header (Korobka — flush 3mm shadow reveal for Hidden doors!) */}
      <mesh
        position={[-width / 2 + frameThickness / 2, height / 2, 0]}
        castShadow
        receiveShadow
        onClick={handleSelectClick}
      >
        <boxGeometry args={[frameThickness, height, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          roughness={isHidden ? 0.35 : 0.48}
          metalness={isHidden || isEntrance ? 0.45 : 0.06}
          emissive={highlightColor}
          emissiveIntensity={highlightIntensity * 0.5}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>

      <mesh
        position={[width / 2 - frameThickness / 2, height / 2, 0]}
        castShadow
        receiveShadow
        onClick={handleSelectClick}
      >
        <boxGeometry args={[frameThickness, height, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          roughness={isHidden ? 0.35 : 0.48}
          metalness={isHidden || isEntrance ? 0.45 : 0.06}
          emissive={highlightColor}
          emissiveIntensity={highlightIntensity * 0.5}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>

      <mesh
        position={[0, height - frameThickness / 2, 0]}
        castShadow
        receiveShadow
        onClick={handleSelectClick}
      >
        <boxGeometry args={[width, frameThickness, frameDepth]} />
        <meshStandardMaterial
          color={frameColor}
          roughness={isHidden ? 0.35 : 0.48}
          metalness={isHidden || isEntrance ? 0.45 : 0.06}
          emissive={highlightColor}
          emissiveIntensity={highlightIntensity * 0.5}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>

      {/* Entrance door bottom stainless steel threshold sill */}
      {isEntrance && (
        <mesh position={[0, 0.012, 0]} receiveShadow>
          <boxGeometry args={[width, 0.024, frameDepth + 0.01]} />
          <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.32} />
        </mesh>
      )}

      {/* 2. Dual-Sided Casings (Nalichnik) — omitted on Hidden Invisible doors! */}
      {!isHidden && (
        <>
          {[1, -1].map((sideSign) => (
            <group key={`casing-${sideSign}`} position={[0, 0, sideSign * casingZOffset]}>
              <mesh
                position={[
                  -width / 2 - casingWidth / 2 + 0.006,
                  height / 2,
                  (sideSign * casingThickness) / 2,
                ]}
                onClick={handleSelectClick}
              >
                <boxGeometry args={[casingWidth, height, casingThickness]} />
                <meshStandardMaterial
                  color={frameColor}
                  roughness={0.44}
                  metalness={isEntrance ? 0.35 : 0.05}
                  emissive={highlightColor}
                  emissiveIntensity={highlightIntensity * 0.4}
                  transparent={opacity < 0.98}
                  opacity={opacity}
                />
              </mesh>
              <mesh
                position={[
                  width / 2 + casingWidth / 2 - 0.006,
                  height / 2,
                  (sideSign * casingThickness) / 2,
                ]}
                onClick={handleSelectClick}
              >
                <boxGeometry args={[casingWidth, height, casingThickness]} />
                <meshStandardMaterial
                  color={frameColor}
                  roughness={0.44}
                  metalness={isEntrance ? 0.35 : 0.05}
                  emissive={highlightColor}
                  emissiveIntensity={highlightIntensity * 0.4}
                  transparent={opacity < 0.98}
                  opacity={opacity}
                />
              </mesh>
              <mesh
                position={[
                  0,
                  height + casingWidth / 2 - 0.006,
                  (sideSign * casingThickness) / 2,
                ]}
                onClick={handleSelectClick}
              >
                <boxGeometry
                  args={[width + casingWidth * 2 - 0.012, casingWidth, casingThickness]}
                />
                <meshStandardMaterial
                  color={frameColor}
                  roughness={0.44}
                  metalness={isEntrance ? 0.35 : 0.05}
                  emissive={highlightColor}
                  emissiveIntensity={highlightIntensity * 0.4}
                  transparent={opacity < 0.98}
                  opacity={opacity}
                />
              </mesh>

              {/* Arched decorative header molding for arched models (e.g., Palazzo 8-25) */}
              {doorModel.isArched && (
                <mesh
                  position={[0, height - 0.01, (sideSign * (casingThickness + 0.006)) / 2]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry
                    args={[width * 0.48, width * 0.48, casingThickness + 0.006, 24, 1, false, 0, Math.PI]}
                  />
                  <meshStandardMaterial color={frameColor} roughness={0.44} />
                </mesh>
              )}
            </group>
          ))}
        </>
      )}

      {/* Subtle 3mm dark shadow-gap reveal trim around Hidden Invisible doors */}
      {isHidden && (
        <>
          {[1, -1].map((sideSign) => (
            <group key={`hidden-reveal-${sideSign}`} position={[0, 0, sideSign * (wallThickness / 2 + 0.001)]}>
              <mesh position={[-width / 2 + 0.003, height / 2, 0]}>
                <boxGeometry args={[0.005, height, 0.004]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} metalness={0.4} />
              </mesh>
              <mesh position={[width / 2 - 0.003, height / 2, 0]}>
                <boxGeometry args={[0.005, height, 0.004]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} metalness={0.4} />
              </mesh>
              <mesh position={[0, height - 0.003, 0]}>
                <boxGeometry args={[width, 0.005, 0.004]} />
                <meshStandardMaterial color="#18181b" roughness={0.5} metalness={0.4} />
              </mesh>
            </group>
          ))}
        </>
      )}

      {/* 3. True Hinge-Edge Pivoting Door Leaf Group (rotates smoothly 0° <-> 85° around hingeX!) */}
      <group
        ref={doorPivotRef}
        position={[hingeX, 0, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onClick={handleSelectClick}
        onDoubleClick={handleToggleDoubleClick}
      >
        {/* A. Glazed Door Construction (Solid Stiles + Rails + Semi-Transparent Architectural Glass Panes) */}
        {isGlazed && glassSpec ? (
          <group position={[leafCenterX, 0, 0]}>
            {(() => {
              const { stileW, topRailH, botRailH, cols, rows, frosted, diamond } = glassSpec;
              const glassW = Math.max(0.2, doorWidth - stileW * 2);
              const glassH = Math.max(0.4, doorHeight - topRailH - botRailH);
              const glassCenterY = botRailH + glassH / 2;

              return (
                <>
                  {/* Left Stile */}
                  <mesh position={[-doorWidth / 2 + stileW / 2, doorHeight / 2, 0]} castShadow receiveShadow>
                    <boxGeometry args={[stileW, doorHeight, doorThick]} />
                    <meshStandardMaterial
                      color={doorModel.baseColorHex}
                      roughness={0.42}
                      emissive={highlightColor}
                      emissiveIntensity={highlightIntensity}
                      transparent={opacity < 0.98}
                      opacity={opacity}
                    />
                  </mesh>
                  {/* Right Stile */}
                  <mesh position={[doorWidth / 2 - stileW / 2, doorHeight / 2, 0]} castShadow receiveShadow>
                    <boxGeometry args={[stileW, doorHeight, doorThick]} />
                    <meshStandardMaterial
                      color={doorModel.baseColorHex}
                      roughness={0.42}
                      emissive={highlightColor}
                      emissiveIntensity={highlightIntensity}
                      transparent={opacity < 0.98}
                      opacity={opacity}
                    />
                  </mesh>
                  {/* Top Rail */}
                  <mesh position={[0, doorHeight - topRailH / 2, 0]} castShadow receiveShadow>
                    <boxGeometry args={[glassW + 0.004, topRailH, doorThick]} />
                    <meshStandardMaterial
                      color={doorModel.baseColorHex}
                      roughness={0.42}
                      emissive={highlightColor}
                      emissiveIntensity={highlightIntensity}
                      transparent={opacity < 0.98}
                      opacity={opacity}
                    />
                  </mesh>
                  {/* Bottom Kick Panel */}
                  <mesh position={[0, botRailH / 2, 0]} castShadow receiveShadow>
                    <boxGeometry args={[glassW + 0.004, botRailH, doorThick]} />
                    <meshStandardMaterial
                      color={doorModel.baseColorHex}
                      roughness={0.42}
                      emissive={highlightColor}
                      emissiveIntensity={highlightIntensity}
                      transparent={opacity < 0.98}
                      opacity={opacity}
                    />
                  </mesh>

                  {/* Semi-Transparent Architectural Glass Pane */}
                  <mesh position={[0, glassCenterY, 0]}>
                    <boxGeometry args={[glassW, glassH, 0.01]} />
                    <meshPhysicalMaterial
                      color={frosted ? '#eef6fb' : '#dbeafe'}
                      transparent
                      opacity={frosted ? 0.52 * opacity : 0.34 * opacity}
                      roughness={frosted ? 0.28 : 0.08}
                      metalness={0.08}
                      reflectivity={0.65}
                      clearcoat={0.7}
                      clearcoatRoughness={0.12}
                    />
                  </mesh>

                  {/* Vertical Muntin Bars */}
                  {cols > 1 &&
                    Array.from({ length: cols - 1 }).map((_, ci) => {
                      const mx = -glassW / 2 + ((ci + 1) * glassW) / cols;
                      return (
                        <mesh key={`mv-${ci}`} position={[mx, glassCenterY, 0]} castShadow>
                          <boxGeometry args={[0.022, glassH, doorThick * 0.72]} />
                          <meshStandardMaterial color={doorModel.baseColorHex} roughness={0.42} />
                        </mesh>
                      );
                    })}

                  {/* Horizontal Muntin Bars */}
                  {rows > 1 &&
                    Array.from({ length: rows - 1 }).map((_, ri) => {
                      const my = botRailH + ((ri + 1) * glassH) / rows;
                      return (
                        <mesh key={`mh-${ri}`} position={[0, my, 0]} castShadow>
                          <boxGeometry args={[glassW, 0.022, doorThick * 0.72]} />
                          <meshStandardMaterial color={doorModel.baseColorHex} roughness={0.42} />
                        </mesh>
                      );
                    })}

                  {/* White Crystal Diamond Lattice Accent */}
                  {diamond && (
                    <>
                      {[-0.25, 0.25].map((off, di) => (
                        <React.Fragment key={`dia-${di}`}>
                          <mesh
                            position={[0, glassCenterY + off * glassH * 0.5, 0]}
                            rotation={[0, 0, Math.PI / 4]}
                          >
                            <boxGeometry args={[glassW * 0.85, 0.012, 0.016]} />
                            <meshStandardMaterial color="#e2dcd0" roughness={0.35} metalness={0.18} />
                          </mesh>
                          <mesh
                            position={[0, glassCenterY + off * glassH * 0.5, 0]}
                            rotation={[0, 0, -Math.PI / 4]}
                          >
                            <boxGeometry args={[glassW * 0.85, 0.012, 0.016]} />
                            <meshStandardMaterial color="#e2dcd0" roughness={0.35} metalness={0.18} />
                          </mesh>
                        </React.Fragment>
                      ))}
                    </>
                  )}
                </>
              );
            })()}
          </group>
        ) : (
          /* B. Solid, Entrance, or Hidden (Wall-Matched) Full Leaf Box */
          <mesh
            position={[leafCenterX, doorHeight / 2, 0]}
            material={leafMaterials}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[doorWidth, doorHeight, doorThick]} />
          </mesh>
        )}

        {/* 4. 3D Lever Handles (Ruchka) + Rosettes on Both Sides (+Z and -Z faces) */}
        {[1, -1].map((sideSign) => {
          const zBase = sideSign * (doorThick / 2 + 0.006);
          const zLever = sideSign * (doorThick / 2 + 0.048);
          const leverDir = flip ? 1 : -1; // Point handle lever inward toward door center
          return (
            <group key={`handle-side-${sideSign}`} position={[handleX, 0.96, 0]}>
              {/* Escutcheon Rosette */}
              <mesh position={[0, 0, zBase]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.026, 0.026, 0.01, 16]} />
                <meshStandardMaterial
                  color={handleMatSpec.color}
                  metalness={handleMatSpec.metalness}
                  roughness={handleMatSpec.roughness}
                />
              </mesh>
              {/* Handle Neck */}
              <mesh position={[0, 0, sideSign * (doorThick / 2 + 0.027)]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.009, 0.009, 0.042, 12]} />
                <meshStandardMaterial
                  color={handleMatSpec.color}
                  metalness={handleMatSpec.metalness}
                  roughness={handleMatSpec.roughness}
                />
              </mesh>
              {/* Sleek Horizontal Lever Bar */}
              <mesh position={[leverDir * 0.055, 0, zLever]} castShadow>
                <boxGeometry args={[0.125, 0.016, 0.014]} />
                <meshStandardMaterial
                  color={handleMatSpec.color}
                  metalness={handleMatSpec.metalness}
                  roughness={handleMatSpec.roughness}
                />
              </mesh>
              {/* Keyhole Lock Plate below Handle */}
              <mesh position={[0, -0.075, zBase]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.018, 0.018, 0.008, 12]} />
                <meshStandardMaterial
                  color={handleMatSpec.color}
                  metalness={handleMatSpec.metalness}
                  roughness={handleMatSpec.roughness}
                />
              </mesh>
            </group>
          );
        })}

        {/* 5. 3D Barrel Hinges (visible on standard/glazed/entrance doors, concealed on Hidden doors) */}
        {!isHidden &&
          [0.26, doorHeight * 0.5, doorHeight - 0.26].map((hy, hi) => (
            <mesh
              key={`hinge-${hi}`}
              position={[0, hy, (flip ? -1 : 1) * (doorThick / 2 + 0.005)]}
              castShadow
            >
              <cylinderGeometry args={[0.009, 0.009, 0.085, 10]} />
              <meshStandardMaterial
                color={handleMatSpec.color}
                metalness={handleMatSpec.metalness}
                roughness={handleMatSpec.roughness}
              />
            </mesh>
          ))}
      </group>
    </group>
  );
};
