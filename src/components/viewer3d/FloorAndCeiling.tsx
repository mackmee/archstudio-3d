'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Wall, Room } from '@/types/floorplan';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { getMaterialById } from '@/data/materials';
import { usePbrMaterialMaps } from '@/lib/textures';
import { RoomLabelSprite } from './RoomLabelSprite';

interface FloorAndCeilingProps {
  walls: Wall[];
  rooms: Room[];
  ceilingHeight: number;
  showCeiling: boolean;
  showRoomLabels: boolean;
  isNight?: boolean;
  onFloorTeleport?: (worldX: number, worldZ: number) => void;
}

export const FloorAndCeiling: React.FC<FloorAndCeilingProps> = ({
  walls,
  rooms,
  ceilingHeight,
  showCeiling,
  showRoomLabels,
  isNight = false,
  onFloorTeleport,
}) => {
  const {
    floorMaterialId,
    ceilingMaterialId,
    selected3DTarget,
    setSelected3DTarget,
    view3dSettings,
    customMaterials,
  } = useFloorplanStore();

  const isFloorSelected = selected3DTarget?.type === 'floor';
  const isCeilingSelected = selected3DTarget?.type === 'ceiling';

  // Compute bounding footprint of all walls
  const bounds = useMemo(() => {
    if (walls.length === 0) {
      return { minX: -5, maxX: 5, minZ: -5, maxZ: 5, centerX: 0, centerZ: 0, width: 10, depth: 10 };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    walls.forEach((w) => {
      minX = Math.min(minX, w.start.x, w.end.x);
      maxX = Math.max(maxX, w.start.x, w.end.x);
      minZ = Math.min(minZ, w.start.y, w.end.y);
      maxZ = Math.max(maxZ, w.start.y, w.end.y);
    });

    const padding = 0.8;
    minX -= padding;
    maxX += padding;
    minZ -= padding;
    maxZ += padding;

    const width = Math.max(4, maxX - minX);
    const depth = Math.max(4, maxZ - minZ);
    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;

    return { minX, maxX, minZ, maxZ, centerX, centerZ, width, depth };
  }, [walls]);

  // Floor Material with real PBR / procedural world-space tiling
  const floorMat = useMemo(
    () => getMaterialById(floorMaterialId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [floorMaterialId, customMaterials]
  );
  const floorPbr = usePbrMaterialMaps(floorMat, bounds.width, bounds.depth);

  // Ceiling Material with real PBR / procedural world-space tiling
  const ceilMat = useMemo(
    () => getMaterialById(ceilingMaterialId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ceilingMaterialId, customMaterials]
  );
  const ceilPbr = usePbrMaterialMaps(ceilMat, bounds.width, bounds.depth);

  return (
    <group>
      {/* 1. Floor Slab (Double-click or Shift+Click in Walkthrough glides to that exact spot) */}
      <mesh
        position={[bounds.centerX, -0.075, bounds.centerZ]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          if (
            view3dSettings.cameraMode === 'walkthrough' &&
            e.shiftKey &&
            onFloorTeleport
          ) {
            onFloorTeleport(e.point.x, e.point.z);
            return;
          }
          setSelected3DTarget({ type: 'floor' });
        }}
        onDoubleClick={(e) => {
          if (view3dSettings.cameraMode === 'walkthrough' && onFloorTeleport) {
            e.stopPropagation();
            onFloorTeleport(e.point.x, e.point.z);
          }
        }}
      >
        <boxGeometry args={[bounds.width, 0.15, bounds.depth]} />
        <meshStandardMaterial
          map={floorPbr.map}
          normalMap={floorPbr.normalMap}
          roughnessMap={floorPbr.roughnessMap}
          color={floorPbr.isRealPbr ? '#ffffff' : floorMat.color}
          roughness={floorPbr.roughnessMap ? 1.0 : floorMat.roughness}
          metalness={floorMat.metalness}
          emissive={isFloorSelected ? new THREE.Color('#0284c7') : new THREE.Color(0)}
          emissiveIntensity={isFloorSelected ? 0.3 : 0}
        />
      </mesh>

      {/* 2. Toggleable Ceiling Slab */}
      {showCeiling && !view3dSettings.cutawayMode && (
        <mesh
          position={[bounds.centerX, ceilingHeight + 0.05, bounds.centerZ]}
          castShadow
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            setSelected3DTarget({ type: 'ceiling' });
          }}
        >
          <boxGeometry args={[bounds.width, 0.1, bounds.depth]} />
          <meshStandardMaterial
            map={ceilPbr.map}
            normalMap={ceilPbr.normalMap}
            roughnessMap={ceilPbr.roughnessMap}
            color={ceilPbr.isRealPbr ? '#ffffff' : ceilMat.color}
            roughness={ceilPbr.roughnessMap ? 1.0 : ceilMat.roughness}
            metalness={ceilMat.metalness}
            emissive={isCeilingSelected ? new THREE.Color('#0284c7') : new THREE.Color(0)}
            emissiveIntensity={isCeilingSelected ? 0.3 : 0}
          />
        </mesh>
      )}

      {/* 2.5 Architectural Display Plinth (Dark Studio & Light Studio Modes) */}
      {(view3dSettings.backdropMode === 'dark_studio' ||
        view3dSettings.backdropMode === 'light_studio' ||
        view3dSettings.darkStudioMode) && (
        <group>
          {/* Upper Matte Plinth Slab */}
          <mesh
            position={[bounds.centerX, -0.21, bounds.centerZ]}
            receiveShadow
            castShadow
            onClick={() => setSelected3DTarget(null)}
          >
            <boxGeometry args={[bounds.width + 1.2, 0.12, bounds.depth + 1.2]} />
            <meshStandardMaterial
              color={
                view3dSettings.backdropMode === 'light_studio'
                  ? isNight
                    ? '#1e293b'
                    : '#f8fafc'
                  : '#1a1d24'
              }
              roughness={0.86}
              metalness={0.04}
            />
          </mesh>
          {/* Lower Pedestal Base */}
          <mesh
            position={[bounds.centerX, -0.32, bounds.centerZ]}
            receiveShadow
            onClick={() => setSelected3DTarget(null)}
          >
            <boxGeometry args={[bounds.width + 2.0, 0.1, bounds.depth + 2.0]} />
            <meshStandardMaterial
              color={
                view3dSettings.backdropMode === 'light_studio'
                  ? isNight
                    ? '#141c2b'
                    : '#e2e8f0'
                  : '#111318'
              }
              roughness={0.9}
              metalness={0.03}
            />
          </mesh>
        </group>
      )}

      {/* 3. Studio Ground Plane (Shadow Receiver & Backdrop) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[
          bounds.centerX,
          view3dSettings.backdropMode === 'dark_studio' ||
          view3dSettings.backdropMode === 'light_studio' ||
          view3dSettings.darkStudioMode
            ? -0.375
            : -0.16,
          bounds.centerZ,
        ]}
        receiveShadow
        onClick={() => setSelected3DTarget(null)}
      >
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial
          color={
            view3dSettings.backdropMode === 'light_studio'
              ? isNight
                ? '#111827'
                : '#eef2f6'
              : view3dSettings.backdropMode === 'dark_studio' || view3dSettings.darkStudioMode
              ? '#12151b'
              : isNight
              ? '#0b1120'
              : '#dce4ee'
          }
          roughness={0.95}
          metalness={
            view3dSettings.backdropMode === 'light_studio' ||
            view3dSettings.backdropMode === 'dark_studio' ||
            view3dSettings.darkStudioMode
              ? 0.04
              : 0.1
          }
        />
      </mesh>

      {/* 4. Floating 3D Room Label Sprites (Pure WebGL - Zero DOM / Portal memory leaks) */}
      {showRoomLabels &&
        rooms
          .filter(
            (room) =>
              !view3dSettings.focusedRoomId || room.id === view3dSettings.focusedRoomId
          )
          .map((room) => (
            <RoomLabelSprite
              key={room.id}
              name={room.name}
              position={[room.x, Math.max(2.0, ceilingHeight - 0.35), room.y]}
            />
          ))}
    </group>
  );
};
