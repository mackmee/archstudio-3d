'use client';

import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls as DreiOrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Wall, Opening, Room } from '@/types/floorplan';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import type { WalkthroughPose } from './WalkthroughMiniMap';

export interface WalkthroughInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
}

interface CameraControls3DProps {
  mode: 'orbit' | 'walkthrough';
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  ceilingHeight: number;
  resetSignal?: number;
  walkthroughPoseRef?: React.MutableRefObject<WalkthroughPose>;
  teleportTargetRef?: React.MutableRefObject<{ x: number; z: number } | null>;
  walkInputRef?: React.MutableRefObject<WalkthroughInputState>;
}

const EYE_HEIGHT = 1.65;
const LOOK_OFFSET_DIST = 0.05;
const WALL_COLLISION_MARGIN = 0.35;

/**
 * Checks whether a candidate 2D walk point (x, z) collides with any solid wall segment,
 * allowing smooth passage through doorway openings along that wall.
 */
function collidesWithWalls(
  px: number,
  pz: number,
  walls: Wall[],
  openings: Opening[]
): boolean {
  for (const w of walls) {
    const ax = w.start.x;
    const az = w.start.y;
    const bx = w.end.x;
    const bz = w.end.y;
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.0001) continue;

    const len = Math.sqrt(lenSq);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    const cx = ax + t * dx;
    const cz = az + t * dz;
    const dist = Math.hypot(px - cx, pz - cz);

    const clearance = WALL_COLLISION_MARGIN + (w.thickness || 0.16) * 0.5;
    if (dist < clearance) {
      // Allow passage if the user is aligned with a doorway opening on this wall
      const uPos = t * len;
      let insideDoorway = false;
      for (const op of openings) {
        if (op.wallId !== w.id || op.type !== 'door') continue;
        const doorCenter = op.positionRatio * len;
        const doorHalf = op.width * 0.5 + 0.18;
        if (Math.abs(uPos - doorCenter) <= doorHalf) {
          insideDoorway = true;
          break;
        }
      }
      if (!insideDoorway) {
        return true;
      }
    }
  }
  return false;
}

export const CameraControls3D: React.FC<CameraControls3DProps> = ({
  mode,
  walls,
  openings,
  rooms,
  ceilingHeight = 2.8,
  resetSignal = 0,
  walkthroughPoseRef,
  teleportTargetRef,
  walkInputRef,
}) => {
  const { isTransformDragging, isDraggingFurniture3D, view3dSettings, setCameraMode3D } =
    useFloorplanStore();
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const orbitLocked = isTransformDragging || isDraggingFurniture3D;

  // Immediately lock/unlock OrbitControls imperatively on the same tick when furniture drag starts
  useEffect(() => {
    if (orbitRef.current) {
      orbitRef.current.enabled = !orbitLocked;
    }
  }, [orbitLocked]);

  // Walkthrough keyboard state
  const keysPressed = useRef<Record<string, boolean>>({});
  const needsPositionInit = useRef(true);

  // Focused Room Animation state
  const prevFocusedRoom = useRef<string | null>(null);
  const isTransitioningToRoom = useRef(false);

  // Reusable scratch vectors (zero allocations inside useFrame)
  const lookDirRef = useRef(new THREE.Vector3());
  const forwardRef = useRef(new THREE.Vector3());
  const rightRef = useRef(new THREE.Vector3());
  const moveRef = useRef(new THREE.Vector3());

  useEffect(() => {
    if (view3dSettings.focusedRoomId !== prevFocusedRoom.current) {
      prevFocusedRoom.current = view3dSettings.focusedRoomId;
      if (view3dSettings.focusedRoomId) {
        isTransitioningToRoom.current = true;
      } else {
        needsPositionInit.current = true;
      }
    }
  }, [view3dSettings.focusedRoomId]);

  // Calculate house footprint center
  const center = useRef<THREE.Vector3>(new THREE.Vector3(4, 1.4, 3));
  useEffect(() => {
    if (walls.length === 0) return;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    walls.forEach((w) => {
      minX = Math.min(minX, w.start.x, w.end.x);
      maxX = Math.max(maxX, w.start.x, w.end.x);
      minZ = Math.min(minZ, w.start.y, w.end.y);
      maxZ = Math.max(maxZ, w.start.y, w.end.y);
    });
    center.current.set((minX + maxX) / 2, 1.4, (minZ + maxZ) / 2);
  }, [walls]);

  // Request camera repositioning when mode changes or reset clicked
  useEffect(() => {
    needsPositionInit.current = true;
  }, [mode, resetSignal]);

  // Keyboard listeners for Walkthrough Mode (WASD / Arrow keys / Shift sprint / ESC exit)
  useEffect(() => {
    if (mode !== 'walkthrough') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setCameraMode3D('orbit');
        return;
      }
      keysPressed.current[e.code] = true;
      keysPressed.current[e.key.toLowerCase()] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
      keysPressed.current[e.key.toLowerCase()] = false;
    };

    const onBlur = () => {
      keysPressed.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      keysPressed.current = {};
    };
  }, [mode, setCameraMode3D]);

  // Helper to place camera + tiny 0.05m forward look target in Walkthrough mode
  const placeWalkthroughAt = (
    activeCamera: THREE.Camera,
    x: number,
    z: number,
    yawRad = -Math.PI / 4
  ) => {
    activeCamera.position.set(x, EYE_HEIGHT, z);
    const tx = x + Math.sin(yawRad) * LOOK_OFFSET_DIST;
    const tz = z - Math.cos(yawRad) * LOOK_OFFSET_DIST;
    if (orbitRef.current) {
      orbitRef.current.target.set(tx, EYE_HEIGHT, tz);
      orbitRef.current.update();
    } else {
      activeCamera.lookAt(tx, EYE_HEIGHT, tz);
    }
  };

  // Frame Loop: Handles FOV, init, focused room glide, and Matterport-style 360° Walkthrough
  useFrame((state, delta) => {
    const activeCamera = state.camera;

    // 1. Dynamic Continuous Architectural FOV (45° – 85°)
    if ('fov' in activeCamera && typeof (activeCamera as THREE.PerspectiveCamera).fov === 'number') {
      const pCam = activeCamera as THREE.PerspectiveCamera;
      const baseFov = view3dSettings.cameraFov ?? (view3dSettings.fovMode === 'wide' ? 72 : 55);
      const targetFov = mode === 'walkthrough' ? Math.max(baseFov, 70) : baseFov;

      if (Math.abs(pCam.fov - targetFov) > 0.1) {
        pCam.fov = THREE.MathUtils.lerp(pCam.fov, targetFov, 0.1);
        pCam.updateProjectionMatrix();
      }
    }

    // 2. Initial camera placement on mode switch or reset
    if (needsPositionInit.current) {
      needsPositionInit.current = false;
      const c = center.current;

      if (mode === 'orbit') {
        activeCamera.position.set(c.x + 8, 9, c.z + 9);
        activeCamera.lookAt(c.x, 1.0, c.z);
        if (orbitRef.current) {
          orbitRef.current.target.set(c.x, 1.0, c.z);
          orbitRef.current.update();
        }
      } else {
        const focusedRoom = view3dSettings.focusedRoomId
          ? rooms.find((r) => r.id === view3dSettings.focusedRoomId)
          : null;
        const startRoom = focusedRoom || rooms[0];
        const startX = startRoom ? startRoom.x : c.x;
        const startZ = startRoom ? startRoom.y : c.z;
        placeWalkthroughAt(activeCamera, startX, startZ, -Math.PI / 4);
      }
      return;
    }

    // 3. Smooth animated transition to focused room
    if (isTransitioningToRoom.current && view3dSettings.focusedRoomId) {
      const room = rooms.find((r) => r.id === view3dSettings.focusedRoomId);
      if (room) {
        if (mode === 'orbit') {
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
          walls.forEach((w) => {
            const midX = (w.start.x + w.end.x) / 2;
            const midY = (w.start.y + w.end.y) / 2;
            if (Math.hypot(room.x - midX, room.y - midY) < 5.0) {
              minX = Math.min(minX, w.start.x, w.end.x);
              maxX = Math.max(maxX, w.start.x, w.end.x);
              minY = Math.min(minY, w.start.y, w.end.y);
              maxY = Math.max(maxY, w.start.y, w.end.y);
            }
          });
          const spanX = isFinite(minX) && isFinite(maxX) ? maxX - minX : 4.0;
          const spanZ = isFinite(minY) && isFinite(maxY) ? maxY - minY : 4.0;
          const roomSpan = Math.max(spanX, spanZ);

          const inspectDist = Math.max(4.8, roomSpan * 1.35);
          const targetPos = new THREE.Vector3(room.x, 0.8, room.y);
          const camPos = new THREE.Vector3(
            room.x + inspectDist * 0.707,
            Math.max(3.8, ceilingHeight * 1.35),
            room.y + inspectDist * 0.707
          );

          if (orbitRef.current) {
            orbitRef.current.target.lerp(targetPos, 0.08);
            activeCamera.position.lerp(camPos, 0.08);
            orbitRef.current.update();

            if (activeCamera.position.distanceTo(camPos) < 0.1) {
              isTransitioningToRoom.current = false;
            }
          }
        } else if (orbitRef.current) {
          // Walkthrough room jump: glide camera + target together so look direction stays smooth
          const curX = activeCamera.position.x;
          const curZ = activeCamera.position.z;
          const nextX = THREE.MathUtils.lerp(curX, room.x, 0.12);
          const nextZ = THREE.MathUtils.lerp(curZ, room.y, 0.12);
          const dx = nextX - curX;
          const dz = nextZ - curZ;
          activeCamera.position.x += dx;
          activeCamera.position.z += dz;
          orbitRef.current.target.x += dx;
          orbitRef.current.target.z += dz;
          if (Math.hypot(room.x - activeCamera.position.x, room.y - activeCamera.position.z) < 0.08) {
            isTransitioningToRoom.current = false;
          }
        }
      }
    }

    if (mode !== 'walkthrough' || !orbitRef.current) return;

    // 4. Smooth click / double-click / radar floor glide (moves camera & look target together)
    if (teleportTargetRef?.current) {
      const destX = teleportTargetRef.current.x;
      const destZ = teleportTargetRef.current.z;
      const curX = activeCamera.position.x;
      const curZ = activeCamera.position.z;
      const nextX = THREE.MathUtils.lerp(curX, destX, 0.14);
      const nextZ = THREE.MathUtils.lerp(curZ, destZ, 0.14);
      const dx = nextX - curX;
      const dz = nextZ - curZ;
      activeCamera.position.x += dx;
      activeCamera.position.z += dz;
      orbitRef.current.target.x += dx;
      orbitRef.current.target.z += dz;

      if (Math.hypot(destX - activeCamera.position.x, destZ - activeCamera.position.z) < 0.06) {
        const finalDx = destX - activeCamera.position.x;
        const finalDz = destZ - activeCamera.position.z;
        activeCamera.position.x = destX;
        activeCamera.position.z = destZ;
        orbitRef.current.target.x += finalDx;
        orbitRef.current.target.z += finalDz;
        teleportTargetRef.current = null;
      }
    }

    // 5. Horizontal look direction derived from OrbitControls (camera -> 0.05m look target)
    const lookDir = lookDirRef.current
      .copy(orbitRef.current.target)
      .sub(activeCamera.position);
    const forward = forwardRef.current.set(lookDir.x, 0, lookDir.z);
    if (forward.lengthSq() < 1e-6) {
      forward.set(0, 0, -1);
    } else {
      forward.normalize();
    }
    const right = rightRef.current.set(-forward.z, 0, forward.x).normalize();

    // 6. Combine keyboard (WASD / Arrows) + on-screen D-Pad input
    const keys = keysPressed.current;
    const pad = walkInputRef?.current;
    const isSprint = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
    const speed = (isSprint ? 5.2 : 2.9) * Math.min(delta, 0.05);

    const move = moveRef.current.set(0, 0, 0);
    if (keys['KeyW'] || keys['ArrowUp'] || keys['w'] || pad?.forward) move.add(forward);
    if (keys['KeyS'] || keys['ArrowDown'] || keys['s'] || pad?.backward) move.sub(forward);
    if (keys['KeyD'] || keys['ArrowRight'] || keys['d'] || pad?.right) move.add(right);
    if (keys['KeyA'] || keys['ArrowLeft'] || keys['a'] || pad?.left) move.sub(right);

    if (move.lengthSq() > 0.0001) {
      if (teleportTargetRef?.current) {
        teleportTargetRef.current = null;
      }
      move.normalize().multiplyScalar(speed);

      const curX = activeCamera.position.x;
      const curZ = activeCamera.position.z;

      // Axis-separated wall collision sliding (0.35m margin, doorways passable)
      let appliedDx = 0;
      let appliedDz = 0;
      if (!collidesWithWalls(curX + move.x, curZ, walls, openings)) {
        appliedDx = move.x;
      }
      if (!collidesWithWalls(curX + appliedDx, curZ + move.z, walls, openings)) {
        appliedDz = move.z;
      }

      if (appliedDx !== 0 || appliedDz !== 0) {
        activeCamera.position.x += appliedDx;
        activeCamera.position.z += appliedDz;
        orbitRef.current.target.x += appliedDx;
        orbitRef.current.target.z += appliedDz;
      }
    }

    // 7. Keep camera locked cleanly at eye height (1.65m) while preserving vertical pitch look angle
    const pitchDy = orbitRef.current.target.y - activeCamera.position.y;
    activeCamera.position.y = EYE_HEIGHT;
    orbitRef.current.target.y = EYE_HEIGHT + pitchDy;

    // Re-normalize tiny 0.05m look offset distance so OrbitControls rotation stays crisp
    const curOffset = lookDirRef.current
      .copy(orbitRef.current.target)
      .sub(activeCamera.position);
    const offsetLen = curOffset.length();
    if (offsetLen > 0.001 && Math.abs(offsetLen - LOOK_OFFSET_DIST) > 0.005) {
      curOffset.multiplyScalar(LOOK_OFFSET_DIST / offsetLen);
      orbitRef.current.target.copy(activeCamera.position).add(curOffset);
    }

    // 8. Publish live position & yaw to 2D Mini-Map Radar ref (zero React re-renders)
    if (walkthroughPoseRef) {
      walkthroughPoseRef.current.x = activeCamera.position.x;
      walkthroughPoseRef.current.z = activeCamera.position.z;
      walkthroughPoseRef.current.yaw = Math.atan2(-forward.x, -forward.z);
    }
  });

  if (mode === 'walkthrough') {
    return (
      <DreiOrbitControls
        key="walkthrough-orbit"
        ref={orbitRef}
        enabled={!orbitLocked}
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={-0.55}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI - 0.28}
        minDistance={LOOK_OFFSET_DIST * 0.8}
        maxDistance={LOOK_OFFSET_DIST * 1.2}
      />
    );
  }

  return (
    <DreiOrbitControls
      key="dollhouse-orbit"
      ref={orbitRef}
      enabled={!orbitLocked}
      enableDamping
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={1.0}
      maxDistance={45.0}
    />
  );
};
