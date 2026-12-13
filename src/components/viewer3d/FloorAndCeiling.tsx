'use client';

import React, { useMemo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { Wall, Room, Opening, Point2D } from '@/types/floorplan';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { getMaterialById, MaterialItem } from '@/data/materials';
import { usePbrMaterialMaps } from '@/lib/textures';
import {
  hydrateRoomsFloorTopology,
  findDoorThresholdTransitions,
} from '@/lib/roomTopology';
import { RoomLabelSprite } from './RoomLabelSprite';
import { CeilingMesh3D } from './CeilingMesh3D';

interface FloorAndCeilingProps {
  walls: Wall[];
  openings?: Opening[];
  rooms: Room[];
  ceilingHeight: number;
  showCeiling: boolean;
  showRoomLabels: boolean;
  isNight?: boolean;
  interiorLightIntensity?: number;
  onFloorTeleport?: (worldX: number, worldZ: number) => void;
}

/**
 * Independent 3D Floor Polygon Mesh for a single room with exact world-scale planar UVs.
 * Mapping: 2D (x, y) meters -> Shape(x, -y), rotated -PI/2 around X -> World (x, 0.001, y).
 */
interface RoomFloorMesh3DProps {
  room: Room;
  polygon: Point2D[];
  material: MaterialItem;
  isSelected: boolean;
  isWalkthrough: boolean;
  onSelectRoomFloor: (roomId: string) => void;
  onFloorTeleport?: (worldX: number, worldZ: number) => void;
}

const RoomFloorMesh3D: React.FC<RoomFloorMesh3DProps> = React.memo(
  ({
    room,
    polygon,
    material,
    isSelected,
    isWalkthrough,
    onSelectRoomFloor,
    onFloorTeleport,
  }) => {
    const { invalidate } = useThree();
    const matRef = useRef<THREE.MeshStandardMaterial | null>(null);
    const tileW = Math.max(0.2, material.tileSizeMeters || 1.0);
    const tileH = Math.max(0.2, material.tileHeightMeters || tileW);

    // Request 1x1 repeat on the texture itself; exact world-scale tiling is baked into geometry UVs
    const pbr = usePbrMaterialMaps(material, tileW, tileH);

    // Stage 18 Bug Fix #1: Explicitly recompile material shader & trigger immediate frame render
    // whenever map transitions between null <-> Texture or when swapping floor materials!
    useEffect(() => {
      if (matRef.current) {
        matRef.current.needsUpdate = true;
      }
      invalidate();
    }, [pbr.map, pbr.normalMap, pbr.bumpMap, pbr.roughnessMap, pbr.isRealPbr, material.id, invalidate]);

    // Build ShapeGeometry with exact real-world meter planar UVs (zero distortion on concave/L/C rooms)
    const { geometry, outlineGeometry } = useMemo(() => {
      const shape = new THREE.Shape();
      polygon.forEach((pt, idx) => {
        if (idx === 0) {
          shape.moveTo(pt.x, -pt.y);
        } else {
          shape.lineTo(pt.x, -pt.y);
        }
      });
      shape.closePath();

      const geom = new THREE.ShapeGeometry(shape);
      const posAttr = geom.attributes.position;
      const uvs = new Float32Array(posAttr.count * 2);

      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i); // world X
        const ly = posAttr.getY(i); // -world Z
        const worldZ = -ly;
        uvs[i * 2] = lx / tileW;
        uvs[i * 2 + 1] = worldZ / tileH;
      }
      geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geom.computeVertexNormals();

      // Outline geometry in world XZ for selected room floor highlight
      const pts3 = polygon.map((p) => new THREE.Vector3(p.x, 0.004, p.y));
      if (pts3.length > 0) pts3.push(pts3[0].clone());
      const lineGeom = new THREE.BufferGeometry().setFromPoints(pts3);

      return { geometry: geom, outlineGeometry: lineGeom };
    }, [polygon, tileW, tileH]);

    const outlineObject = useMemo(() => {
      const lineMat = new THREE.LineBasicMaterial({ color: '#06b6d4' });
      return new THREE.Line(outlineGeometry, lineMat);
    }, [outlineGeometry]);

    useEffect(() => {
      return () => {
        geometry.dispose();
        outlineGeometry.dispose();
        (outlineObject.material as THREE.Material).dispose();
      };
    }, [geometry, outlineGeometry, outlineObject]);

    return (
      <group>
        <mesh
          geometry={geometry}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.0, 0]}
          receiveShadow
          castShadow={false}
          onClick={(e) => {
            e.stopPropagation();
            if (isWalkthrough && e.shiftKey && onFloorTeleport) {
              onFloorTeleport(e.point.x, e.point.z);
              return;
            }
            onSelectRoomFloor(room.id);
          }}
          onDoubleClick={(e) => {
            if (isWalkthrough && onFloorTeleport) {
              e.stopPropagation();
              onFloorTeleport(e.point.x, e.point.z);
            }
          }}
        >
          <meshStandardMaterial
            ref={matRef}
            map={pbr.map}
            normalMap={pbr.normalMap}
            bumpMap={pbr.bumpMap}
            bumpScale={pbr.bumpScale}
            roughnessMap={pbr.roughnessMap}
            color={pbr.isRealPbr && pbr.map ? '#ffffff' : material.color}
            roughness={pbr.roughnessMap ? 1.0 : material.roughness}
            metalness={material.metalness}
            emissive={isSelected ? new THREE.Color('#0284c7') : new THREE.Color(0)}
            emissiveIntensity={isSelected ? 0.16 : 0}
          />
        </mesh>

        {/* Crisp cyan perimeter outline when this specific room's floor is selected */}
        {isSelected && <primitive object={outlineObject} />}
      </group>
    );
  }
);
RoomFloorMesh3D.displayName = 'RoomFloorMesh3D';

export const FloorAndCeiling: React.FC<FloorAndCeilingProps> = ({
  walls,
  openings = [],
  rooms,
  ceilingHeight,
  showCeiling,
  showRoomLabels,
  isNight = false,
  interiorLightIntensity = 0.5,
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

  const isGlobalFloorSelected =
    selected3DTarget?.type === 'floor' && !selected3DTarget.roomId;
  const isCeilingSelected = selected3DTarget?.type === 'ceiling';
  const isWalkthrough = view3dSettings.cameraMode === 'walkthrough';

  // Compute bounding footprint of all walls
  const bounds = useMemo(() => {
    if (walls.length === 0) {
      return {
        minX: -5,
        maxX: 5,
        minZ: -5,
        maxZ: 5,
        centerX: 0,
        centerZ: 0,
        width: 10,
        depth: 10,
      };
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

  // Hydrate live room polygons + per-room floor material IDs
  const hydratedRooms = useMemo(
    () => hydrateRoomsFloorTopology(walls, rooms, floorMaterialId),
    [walls, rooms, floorMaterialId]
  );

  const renderableRoomFloors = useMemo(
    () => hydratedRooms.filter((r) => r.polygon && r.polygon.length >= 3),
    [hydratedRooms]
  );

  // Automatic door threshold transition strips (Porojek) between differing room floors
  const doorThresholds = useMemo(
    () => findDoorThresholdTransitions(walls, openings, hydratedRooms, floorMaterialId),
    [walls, openings, hydratedRooms, floorMaterialId]
  );

  // Fallback global floor material (used if user has open walls with zero closed room polygons yet)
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

  const { invalidate } = useThree();
  const fallbackFloorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ceilMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Stage 20: Smart Camera-Angle Auto-Hide for Sculpted 3D Ceilings!
  // - In Walkthrough: 100% visible when !cutawayMode (so looking up always reveals sculpted ceilings!)
  // - In Orbit: hidden when looking down from above (polarAngle < 62°) unless user toggled showCeiling ON,
  //   and visible automatically at low interior camera angles (polarAngle >= 62°)!
  const [orbitLowAngle, setOrbitLowAngle] = useState(false);
  const orbitLowRef = useRef(false);

  useFrame(({ camera }) => {
    if (isWalkthrough) return;
    const dx = camera.position.x - bounds.centerX;
    const dy = camera.position.y - ceilingHeight * 0.5;
    const dz = camera.position.z - bounds.centerZ;
    const dist = Math.max(0.01, Math.hypot(dx, dy, dz));
    const cosPolar = Math.max(-1, Math.min(1, dy / dist));
    const polarDeg = (Math.acos(cosPolar) * 180) / Math.PI;
    const shouldShowLow = polarDeg >= 62;
    if (shouldShowLow !== orbitLowRef.current) {
      orbitLowRef.current = shouldShowLow;
      setOrbitLowAngle(shouldShowLow);
    }
  });

  const hasPerRoomFloors = renderableRoomFloors.length > 0;
  const shouldRenderPerRoomCeilings =
    !view3dSettings.cutawayMode && (isWalkthrough || showCeiling || orbitLowAngle);

  useEffect(() => {
    if (fallbackFloorMatRef.current) fallbackFloorMatRef.current.needsUpdate = true;
    invalidate();
  }, [floorPbr.map, floorPbr.isRealPbr, floorMaterialId, invalidate]);

  useEffect(() => {
    if (ceilMatRef.current) ceilMatRef.current.needsUpdate = true;
    invalidate();
  }, [ceilPbr.map, ceilPbr.isRealPbr, ceilingMaterialId, invalidate]);

  return (
    <group>
      {/* 1. Structural Base Concrete Sub-Slab (Top strictly at y=-0.015m when per-room floors exist -> zero z-fighting) */}
      <mesh
        position={[bounds.centerX, hasPerRoomFloors ? -0.09 : -0.075, bounds.centerZ]}
        receiveShadow
        castShadow={false}
        onClick={(e) => {
          e.stopPropagation();
          if (isWalkthrough && e.shiftKey && onFloorTeleport) {
            onFloorTeleport(e.point.x, e.point.z);
            return;
          }
          setSelected3DTarget({ type: 'floor' });
        }}
        onDoubleClick={(e) => {
          if (isWalkthrough && onFloorTeleport) {
            e.stopPropagation();
            onFloorTeleport(e.point.x, e.point.z);
          }
        }}
      >
        <boxGeometry args={[bounds.width, 0.15, bounds.depth]} />
        {hasPerRoomFloors ? (
          <meshStandardMaterial
            color={isNight ? '#334155' : '#d6d3cd'}
            roughness={0.88}
            metalness={0.02}
            emissive={isGlobalFloorSelected ? new THREE.Color('#0284c7') : new THREE.Color(0)}
            emissiveIntensity={isGlobalFloorSelected ? 0.2 : 0}
          />
        ) : (
          <meshStandardMaterial
            ref={fallbackFloorMatRef}
            map={floorPbr.map}
            normalMap={floorPbr.normalMap}
            bumpMap={floorPbr.bumpMap}
            bumpScale={pbrFallbackBump(floorPbr.bumpScale)}
            roughnessMap={floorPbr.roughnessMap}
            color={floorPbr.isRealPbr && floorPbr.map ? '#ffffff' : floorMat.color}
            roughness={floorPbr.roughnessMap ? 1.0 : floorMat.roughness}
            metalness={floorMat.metalness}
            emissive={isGlobalFloorSelected ? new THREE.Color('#0284c7') : new THREE.Color(0)}
            emissiveIntensity={isGlobalFloorSelected ? 0.3 : 0}
          />
        )}
      </mesh>

      {/* 1.5 Independent Per-Room 3D Floor Polygons (Stable key={room.id} for zero-flash instant swapping!) */}
      {renderableRoomFloors.map((room) => {
        const roomMatId = room.floorMaterialId || floorMaterialId;
        const roomMat = getMaterialById(roomMatId);
        const isRoomFloorSelected =
          selected3DTarget?.type === 'floor' && selected3DTarget.roomId === room.id;

        return (
          <RoomFloorMesh3D
            key={room.id}
            room={room}
            polygon={room.polygon!}
            material={roomMat}
            isSelected={isRoomFloorSelected}
            isWalkthrough={isWalkthrough}
            onSelectRoomFloor={(rid) =>
              setSelected3DTarget({ type: 'floor', roomId: rid })
            }
            onFloorTeleport={onFloorTeleport}
          />
        );
      })}

      {/* 1.6 Automatic Door Threshold Transition Strips (Porojek) between differing room floors */}
      {doorThresholds.map((tr) => (
        <mesh
          key={`threshold_${tr.openingId}`}
          position={[tr.centerX, 0.003, tr.centerZ]}
          rotation={[0, -tr.angleRad, 0]}
          receiveShadow
          castShadow={false}
        >
          <boxGeometry args={[Math.max(0.55, tr.width - 0.04), 0.005, 0.042]} />
          <meshStandardMaterial
            color="#c7b299"
            roughness={0.32}
            metalness={0.72}
          />
        </mesh>
      ))}

      {/* 2. Independent Per-Room Sculpted 3D Ceilings (or Fallback Global Slab when zero closed rooms) */}
      {shouldRenderPerRoomCeilings &&
        (hasPerRoomFloors ? (
          renderableRoomFloors.map((room) => {
            const isRoomCeilingSelected =
              selected3DTarget?.type === 'ceiling' && selected3DTarget.roomId === room.id;
            return (
              <CeilingMesh3D
                key={`ceil_${room.id}`}
                room={room}
                polygon={room.polygon!}
                ceilingHeight={ceilingHeight}
                isSelected={isRoomCeilingSelected}
                isNight={isNight}
                interiorLightIntensity={interiorLightIntensity}
                onSelectRoomCeiling={(rid) =>
                  setSelected3DTarget({ type: 'ceiling', roomId: rid })
                }
              />
            );
          })
        ) : (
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
              ref={ceilMatRef}
              map={ceilPbr.map}
              normalMap={ceilPbr.normalMap}
              roughnessMap={ceilPbr.roughnessMap}
              color={ceilPbr.isRealPbr && ceilPbr.map ? '#ffffff' : ceilMat.color}
              roughness={ceilPbr.roughnessMap ? 1.0 : ceilMat.roughness}
              metalness={ceilMat.metalness}
              emissive={isCeilingSelected ? new THREE.Color('#0284c7') : new THREE.Color(0)}
              emissiveIntensity={isCeilingSelected ? 0.3 : 0}
            />
          </mesh>
        ))}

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

function pbrFallbackBump(scale?: number): number {
  return typeof scale === 'number' ? scale : 0.01;
}
