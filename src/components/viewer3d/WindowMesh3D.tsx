'use client';

import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Opening } from '@/types/floorplan';
import {
  WINDOW_FRAME_PALETTE,
  WindowFrameColor,
  getWindowById,
} from '@/data/windowsCatalog';
import { useFloorplanStore } from '@/store/useFloorplanStore';

interface WindowMesh3DProps {
  opening: Opening;
  x: number;
  sillHeight: number;
  width: number;
  height: number;
  wallThickness: number;
  opacity?: number;
}

/**
 * Stage 19: Parametric Interactive 3D IMZO Architectural Window
 * Supports all 40 IMZO Uzbekistan models:
 * - Multi-chamber outer frame, mullions (impost), movable sash frame
 * - Interior Podokonnik sill & exterior sloped Otliv drip ledge
 * - Shpros / Loft decorative muntin grids, Vitraj stained-glass color accents, Arka arched top headers
 * - Smooth damped sash opening animation: Swing (65°), Tilt-and-Turn (15°), and Horizontal Slide!
 */
export const WindowMesh3D: React.FC<WindowMesh3DProps> = ({
  opening,
  x,
  sillHeight,
  width,
  height,
  wallThickness,
  opacity = 1.0,
}) => {
  const { invalidate } = useThree();
  const isOpen = useFloorplanStore((s) => Boolean(s.openWindows[opening.id] ?? opening.isOpen3D));
  const toggleWindowOpen = useFloorplanStore((s) => s.toggleWindowOpen);
  const selected3DTarget = useFloorplanStore((s) => s.selected3DTarget);
  const setSelected3DTarget = useFloorplanStore((s) => s.setSelected3DTarget);
  const setSelectedId = useFloorplanStore((s) => s.setSelectedId);

  const isSelected = selected3DTarget?.type === 'window' && selected3DTarget.id === opening.id;
  const [hovered, setHovered] = useState(false);

  const sashPivotRef = useRef<THREE.Group | null>(null);
  const animProgressRef = useRef(0);

  const model = useMemo(() => getWindowById(opening.windowModelId), [opening.windowModelId]);
  const frameColorKey: WindowFrameColor = opening.frameColor || model.defaultFrameColor;
  const frameSpec = WINDOW_FRAME_PALETTE[frameColorKey];
  const openStyle = opening.openStyle || model.openStyle;

  const frameT = model.profileMaterial === 'thermal_aluminum' ? 0.045 : 0.055;
  const frameD = wallThickness + 0.015;
  const innerW = Math.max(0.35, width - frameT * 2);
  const innerH = Math.max(0.45, height - frameT * 2);
  const centerY = sillHeight + height / 2;

  // Transom split (for Arka & tall classic/modern windows)
  const transomH = model.hasTransom ? Math.min(0.42, innerH * 0.27) : 0;
  const mainH = Math.max(0.35, innerH - transomH - (model.hasTransom ? frameT * 0.7 : 0));
  const mainCenterY = -innerH / 2 + mainH / 2;
  const transomCenterY = innerH / 2 - transomH / 2;

  // Decide pane columns cleanly based on opening width & catalog model
  const paneCols = width < 0.85 ? 1 : width < 1.15 ? Math.min(2, model.paneColumns) : model.paneColumns;
  const colW = innerW / paneCols;
  const activeColIdx = paneCols === 1 ? 0 : paneCols === 2 ? 1 : Math.floor(paneCols / 2);

  // Smooth damped animation for Swing (65°), Tilt (15°), or Slide!
  useFrame((_, delta) => {
    const target = isOpen ? 1 : 0;
    const diff = target - animProgressRef.current;
    if (Math.abs(diff) > 0.002) {
      const factor = 1 - Math.exp(-10 * Math.min(delta, 0.05));
      animProgressRef.current += diff * factor;
      invalidate();
    } else if (animProgressRef.current !== target) {
      animProgressRef.current = target;
      invalidate();
    }

    const p = animProgressRef.current;
    const grp = sashPivotRef.current;
    if (!grp) return;

    if (openStyle === 'swing') {
      grp.rotation.set(0, -p * ((65 * Math.PI) / 180), 0);
      grp.position.set(0, 0, 0);
    } else if (openStyle === 'tilt') {
      grp.rotation.set(p * ((15 * Math.PI) / 180), 0, 0);
      grp.position.set(0, 0, 0);
    } else {
      // Slide horizontally smoothly inside frame
      grp.rotation.set(0, 0, 0);
      const slideDist = Math.min(colW * 0.82, Math.max(0.28, innerW - colW));
      const slideDir = activeColIdx > 0 ? -1 : 1;
      grp.position.set(p * slideDir * slideDist, 0, p * 0.022);
    }
  });

  const highlightEmissive = useMemo(
    () =>
      isSelected
        ? new THREE.Color('#0284c7')
        : hovered
        ? new THREE.Color('#38bdf8')
        : new THREE.Color(0),
    [isSelected, hovered]
  );
  const highlightIntensity = isSelected ? 0.34 : hovered ? 0.18 : 0;

  const handleSelectClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setSelected3DTarget({ type: 'window', id: opening.id });
    setSelectedId(opening.id);
  };

  const handleToggleDoubleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    toggleWindowOpen(opening.id);
  };

  const handleMetalColor = frameColorKey === 'white' ? '#f8fafc' : frameColorKey === 'wood_oak' ? '#d4af37' : '#cbd5e1';

  // Helper to render one glass pane (with optional Shpros / Loft muntins or Vitraj stained glass!)
  const renderPaneGlass = (pw: number, ph: number, paneIdx: number) => {
    const gw = Math.max(0.12, pw - 0.05);
    const gh = Math.max(0.15, ph - 0.05);
    const muntinColor = model.isLoftGrid ? '#14171c' : frameSpec.hex;
    const muntinW = model.isLoftGrid ? 0.018 : 0.012;

    return (
      <group>
        {/* Main Double/Triple Glazed Architectural Glass */}
        <mesh>
          <boxGeometry args={[gw, gh, 0.014]} />
          <meshPhysicalMaterial
            color={model.isVitraj ? '#fef3c7' : model.glazingLayers === 3 ? '#bfdbfe' : '#bae6fd'}
            transparent
            opacity={(model.isVitraj ? 0.54 : 0.36) * opacity}
            roughness={0.07}
            metalness={0.14}
            reflectivity={0.78}
            clearcoat={0.85}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Decorative Vitraj Stained-Glass Tinted Mosaic Accents */}
        {model.isVitraj && (
          <>
            {[
              { y: gh * 0.22, col: '#38bdf8' },
              { y: 0, col: '#f59e0b' },
              { y: -gh * 0.22, col: '#10b981' },
            ].map((st, si) => (
              <mesh key={`vit-${paneIdx}-${si}`} position={[0, st.y, 0.008]} rotation={[0, 0, Math.PI / 4]}>
                <boxGeometry args={[Math.min(gw * 0.45, 0.16), Math.min(gw * 0.45, 0.16), 0.003]} />
                <meshPhysicalMaterial color={st.col} transparent opacity={0.48 * opacity} roughness={0.12} />
              </mesh>
            ))}
          </>
        )}

        {/* Decorative Shpros or Industrial Loft Muntin Grid */}
        {(model.shprosGrid || model.isLoftGrid) && (
          <>
            {/* Horizontal Muntins */}
            {[-0.25, 0, 0.25].map((frac, mi) => (
              <mesh key={`hm-${paneIdx}-${mi}`} position={[0, frac * gh, 0]}>
                <boxGeometry args={[gw, muntinW, 0.02]} />
                <meshStandardMaterial color={muntinColor} roughness={0.36} metalness={model.isLoftGrid ? 0.45 : 0.08} />
              </mesh>
            ))}
            {/* Vertical Center Muntin */}
            {gw > 0.32 && (
              <mesh position={[0, 0, 0]}>
                <boxGeometry args={[muntinW, gh, 0.02]} />
                <meshStandardMaterial color={muntinColor} roughness={0.36} metalness={model.isLoftGrid ? 0.45 : 0.08} />
              </mesh>
            )}
          </>
        )}
      </group>
    );
  };

  return (
    <group
      position={[x, centerY, 0]}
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
      {/* 1. Outer Window Frame Profile (Left, Right, Top, Bottom Jambs) */}
      <mesh position={[-width / 2 + frameT / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[frameT, height, frameD]} />
        <meshStandardMaterial
          color={frameSpec.hex}
          roughness={frameSpec.roughness}
          metalness={frameSpec.metalness}
          emissive={highlightEmissive}
          emissiveIntensity={highlightIntensity}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[width / 2 - frameT / 2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[frameT, height, frameD]} />
        <meshStandardMaterial
          color={frameSpec.hex}
          roughness={frameSpec.roughness}
          metalness={frameSpec.metalness}
          emissive={highlightEmissive}
          emissiveIntensity={highlightIntensity}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, height / 2 - frameT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, frameT, frameD]} />
        <meshStandardMaterial
          color={frameSpec.hex}
          roughness={frameSpec.roughness}
          metalness={frameSpec.metalness}
          emissive={highlightEmissive}
          emissiveIntensity={highlightIntensity}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>
      <mesh position={[0, -height / 2 + frameT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, frameT, frameD]} />
        <meshStandardMaterial
          color={frameSpec.hex}
          roughness={frameSpec.roughness}
          metalness={frameSpec.metalness}
          emissive={highlightEmissive}
          emissiveIntensity={highlightIntensity}
          transparent={opacity < 0.98}
          opacity={opacity}
        />
      </mesh>

      {/* 2. Interior Window Sill (Podokonnik) + Exterior Rain Drip Ledge (Otliv) */}
      {!model.isBalconyDoor && (
        <>
          {/* Interior Podokonnik (+Z face) */}
          <mesh position={[0, -height / 2 + 0.014, wallThickness / 2 + 0.045]} castShadow receiveShadow>
            <boxGeometry args={[width + 0.12, 0.028, 0.095]} />
            <meshStandardMaterial
              color={frameColorKey === 'white' ? '#f8fafc' : frameSpec.hex}
              roughness={0.28}
              metalness={0.05}
              transparent={opacity < 0.98}
              opacity={opacity}
            />
          </mesh>
          {/* Exterior Sloped Otliv (-Z face) */}
          <mesh
            position={[0, -height / 2 + 0.008, -(wallThickness / 2 + 0.04)]}
            rotation={[0.14, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[width + 0.08, 0.012, 0.085]} />
            <meshStandardMaterial
              color={frameColorKey === 'white' ? '#e2e8f0' : '#334155'}
              roughness={0.35}
              metalness={0.55}
              transparent={opacity < 0.98}
              opacity={opacity}
            />
          </mesh>
        </>
      )}

      {/* 3. Arched Architectural Header Crown (Arka models #4, #23, #39) */}
      {model.isArched && (
        <group position={[0, height / 2 - 0.02, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry
              args={[width * 0.48, width * 0.48, frameD + 0.02, 28, 1, false, 0, Math.PI]}
            />
            <meshStandardMaterial
              color={frameSpec.hex}
              roughness={frameSpec.roughness}
              metalness={frameSpec.metalness}
              transparent={opacity < 0.98}
              opacity={opacity}
            />
          </mesh>
          {/* Inner Arch Glass Fanlight */}
          <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[width * 0.41, width * 0.41, 0.018, 24, 1, false, 0, Math.PI]}
            />
            <meshPhysicalMaterial
              color="#bae6fd"
              transparent
              opacity={0.4 * opacity}
              roughness={0.08}
              metalness={0.14}
            />
          </mesh>
        </group>
      )}

      {/* 4. Horizontal Transom Bar & Upper Fanlight Glass (when hasTransom) */}
      {model.hasTransom && transomH > 0.08 && (
        <>
          <mesh position={[0, innerH / 2 - transomH - frameT * 0.35, 0]} castShadow>
            <boxGeometry args={[innerW, frameT * 0.72, frameD * 0.92]} />
            <meshStandardMaterial
              color={frameSpec.hex}
              roughness={frameSpec.roughness}
              metalness={frameSpec.metalness}
              transparent={opacity < 0.98}
              opacity={opacity}
            />
          </mesh>
          <group position={[0, transomCenterY, 0]}>
            {renderPaneGlass(innerW, transomH, 99)}
          </group>
        </>
      )}

      {/* 5. Vertical Structural Mullions (Impost) between Panes */}
      {Array.from({ length: paneCols - 1 }).map((_, mi) => {
        const mx = -innerW / 2 + (mi + 1) * colW;
        return (
          <mesh key={`impost-${mi}`} position={[mx, mainCenterY, 0]} castShadow>
            <boxGeometry args={[frameT * 0.78, mainH, frameD * 0.92]} />
            <meshStandardMaterial
              color={frameSpec.hex}
              roughness={frameSpec.roughness}
              metalness={frameSpec.metalness}
              transparent={opacity < 0.98}
              opacity={opacity}
            />
          </mesh>
        );
      })}

      {/* 6. Fixed Panes + One Interactive Animated Movable Sash */}
      {Array.from({ length: paneCols }).map((_, ci) => {
        const cx = -innerW / 2 + (ci + 0.5) * colW;
        const isMovable = ci === activeColIdx;

        if (!isMovable) {
          return (
            <group key={`pane-fixed-${ci}`} position={[cx, mainCenterY, 0]}>
              {renderPaneGlass(colW - frameT * 0.4, mainH, ci)}
            </group>
          );
        }

        // Movable Sash Pivot Anchor:
        // - swing: left edge of sash
        // - tilt: bottom edge of sash
        // - slide: center of sash
        const sashW = Math.max(0.24, colW - 0.028);
        const sashH = Math.max(0.32, mainH - 0.028);
        const sashT = 0.036;
        const sashD = 0.044;

        const pivotPos: [number, number, number] =
          openStyle === 'swing'
            ? [cx - sashW / 2, mainCenterY, 0]
            : openStyle === 'tilt'
            ? [cx, mainCenterY - sashH / 2, 0]
            : [cx, mainCenterY, 0];

        const innerOffset: [number, number, number] =
          openStyle === 'swing'
            ? [sashW / 2, 0, 0]
            : openStyle === 'tilt'
            ? [0, sashH / 2, 0]
            : [0, 0, 0];

        return (
          <group key={`pane-active-${ci}`} position={pivotPos}>
            <group ref={sashPivotRef}>
              <group position={innerOffset}>
                {/* 4 Sash Frame Rails */}
                <mesh position={[-sashW / 2 + sashT / 2, 0, 0]} castShadow>
                  <boxGeometry args={[sashT, sashH, sashD]} />
                  <meshStandardMaterial
                    color={frameSpec.hex}
                    roughness={frameSpec.roughness}
                    metalness={frameSpec.metalness}
                    emissive={highlightEmissive}
                    emissiveIntensity={highlightIntensity}
                  />
                </mesh>
                <mesh position={[sashW / 2 - sashT / 2, 0, 0]} castShadow>
                  <boxGeometry args={[sashT, sashH, sashD]} />
                  <meshStandardMaterial
                    color={frameSpec.hex}
                    roughness={frameSpec.roughness}
                    metalness={frameSpec.metalness}
                    emissive={highlightEmissive}
                    emissiveIntensity={highlightIntensity}
                  />
                </mesh>
                <mesh position={[0, sashH / 2 - sashT / 2, 0]} castShadow>
                  <boxGeometry args={[sashW, sashT, sashD]} />
                  <meshStandardMaterial
                    color={frameSpec.hex}
                    roughness={frameSpec.roughness}
                    metalness={frameSpec.metalness}
                    emissive={highlightEmissive}
                    emissiveIntensity={highlightIntensity}
                  />
                </mesh>
                <mesh position={[0, -sashH / 2 + sashT / 2, 0]} castShadow>
                  <boxGeometry args={[sashW, sashT, sashD]} />
                  <meshStandardMaterial
                    color={frameSpec.hex}
                    roughness={frameSpec.roughness}
                    metalness={frameSpec.metalness}
                    emissive={highlightEmissive}
                    emissiveIntensity={highlightIntensity}
                  />
                </mesh>

                {/* Movable Sash Glass */}
                {renderPaneGlass(sashW - sashT * 1.4, sashH - sashT * 1.4, ci)}

                {/* 3D Window Handle on Interior Side (+Z) */}
                <group position={[sashW / 2 - sashT * 0.5, 0, sashD / 2 + 0.012]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.018, 0.055, 0.014]} />
                    <meshStandardMaterial color={handleMetalColor} metalness={0.75} roughness={0.25} />
                  </mesh>
                  <mesh position={[0, -0.042, 0.016]} castShadow>
                    <boxGeometry args={[0.014, 0.095, 0.014]} />
                    <meshStandardMaterial color={handleMetalColor} metalness={0.75} roughness={0.25} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
};
