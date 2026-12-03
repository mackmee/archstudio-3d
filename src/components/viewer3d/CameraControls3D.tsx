'use client';

import React, { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { OrbitControls as DreiOrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Wall, Room } from '@/types/floorplan';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import type { WalkthroughPose } from './WalkthroughMiniMap';

interface CameraControls3DProps {
  mode: 'orbit' | 'walkthrough';
  walls: Wall[];
  rooms: Room[];
  ceilingHeight: number;
  resetSignal?: number;
  walkthroughPoseRef?: React.MutableRefObject<WalkthroughPose>;
  teleportTargetRef?: React.MutableRefObject<{ x: number; z: number } | null>;
}

export const CameraControls3D: React.FC<CameraControls3DProps> = ({
  mode,
  walls,
  rooms,
  ceilingHeight = 2.8,
  resetSignal = 0,
  walkthroughPoseRef,
  teleportTargetRef,
}) => {
  const { gl } = useThree();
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

  // Walkthrough internal state
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const isDragging = useRef(false);
  const euler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const needsPositionInit = useRef(true);

  // Focused Room Animation state
  const prevFocusedRoom = useRef<string | null>(null);
  const isTransitioningToRoom = useRef(false);

  useEffect(() => {
    if (view3dSettings.focusedRoomId !== prevFocusedRoom.current) {
      prevFocusedRoom.current = view3dSettings.focusedRoomId;
      if (view3dSettings.focusedRoomId) {
        isTransitioningToRoom.current = true;
      } else {
        // Reset to whole apartment view
        needsPositionInit.current = true;
      }
    }
  }, [view3dSettings.focusedRoomId]);

  // Calculate center of walls
  const center = useRef<THREE.Vector3>(new THREE.Vector3(4, 1.4, 3));

  useEffect(() => {
    if (walls.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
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

  // Event listeners for Walkthrough Mode (Keyboard + Mouse Drag Look)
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

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        isDragging.current = true;
      }
    };

    const onMouseUp = () => {
      isDragging.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;

      const movementX = e.movementX || 0;
      const movementY = e.movementY || 0;

      // Sensitivity
      euler.current.y -= movementX * 0.0025;
      euler.current.x -= movementY * 0.0025;

      // Clamp vertical pitch to prevent flipping
      euler.current.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, euler.current.x));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    const canvas = gl.domElement;
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [mode, gl, setCameraMode3D]);

  // Frame Loop: Handles camera init & Walkthrough translation
  useFrame((state, delta) => {
    const activeCamera = state.camera;

    // Dynamic Continuous Architectural FOV (45° – 85°)
    if ('fov' in activeCamera && typeof (activeCamera as THREE.PerspectiveCamera).fov === 'number') {
      const pCam = activeCamera as THREE.PerspectiveCamera;
      const baseFov = view3dSettings.cameraFov ?? (view3dSettings.fovMode === 'wide' ? 72 : 55);
      const targetFov = mode === 'walkthrough' ? Math.max(baseFov, 70) : baseFov;

      if (Math.abs(pCam.fov - targetFov) > 0.1) {
        pCam.fov = THREE.MathUtils.lerp(pCam.fov, targetFov, 0.1);
        pCam.updateProjectionMatrix();
      }
    }

    // Handle initial placement on mode change or reset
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
        const startX = rooms.length > 0 ? rooms[0].x : c.x;
        const startZ = rooms.length > 0 ? rooms[0].y : c.z;
        activeCamera.position.set(startX, 1.65, startZ);
        euler.current.set(0, -Math.PI / 4, 0, 'YXZ');
        activeCamera.quaternion.setFromEuler(euler.current);
      }
      return;
    }

    // Smooth animated transition to focused room
    if (isTransitioningToRoom.current && view3dSettings.focusedRoomId) {
      const room = rooms.find((r) => r.id === view3dSettings.focusedRoomId);
      if (room) {
        if (mode === 'orbit') {
          // Calculate comfortable room-relative offset so camera is not trapped inside wall
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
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

          // Elevated 45° cutaway dollhouse inspection distance:
          // Pull back so entire room is visible without camera clipping into walls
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
        } else {
          const camPos = new THREE.Vector3(room.x, 1.65, room.y);
          activeCamera.position.lerp(camPos, 0.1);
          if (activeCamera.position.distanceTo(camPos) < 0.08) {
            isTransitioningToRoom.current = false;
          }
        }
      }
    }

    if (mode !== 'walkthrough') return;

    // Smooth click-to-teleport glide from 2D Mini-Map Radar
    if (teleportTargetRef?.current) {
      const dest = new THREE.Vector3(
        teleportTargetRef.current.x,
        1.65,
        teleportTargetRef.current.z
      );
      activeCamera.position.lerp(dest, 0.14);
      if (activeCamera.position.distanceTo(dest) < 0.08) {
        activeCamera.position.copy(dest);
        teleportTargetRef.current = null;
      }
    }

    // Apply rotation
    activeCamera.quaternion.setFromEuler(euler.current);

    const keys = keysPressed.current;
    const isSprint = keys['ShiftLeft'] || keys['ShiftRight'];
    const speed = (isSprint ? 5.5 : 3.0) * delta;

    // Movement direction in horizontal XZ plane
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(activeCamera.quaternion);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeCamera.quaternion);
    right.y = 0;
    right.normalize();

    const moveVector = new THREE.Vector3();

    if (keys['KeyW'] || keys['ArrowUp'] || keys['w']) moveVector.add(forward);
    if (keys['KeyS'] || keys['ArrowDown'] || keys['s']) moveVector.sub(forward);
    if (keys['KeyD'] || keys['ArrowRight'] || keys['d']) moveVector.add(right);
    if (keys['KeyA'] || keys['ArrowLeft'] || keys['a']) moveVector.sub(right);

    if (moveVector.lengthSq() > 0.001) {
      // Cancel radar teleport if user starts walking manually
      if (teleportTargetRef?.current) {
        teleportTargetRef.current = null;
      }
      moveVector.normalize().multiplyScalar(speed);
      activeCamera.position.add(moveVector);
    }

    // Lock camera height to human eye-level (1.65m)
    activeCamera.position.y = 1.65;

    // Publish live position & yaw to 2D Mini-Map Radar ref (zero React re-renders)
    if (walkthroughPoseRef) {
      walkthroughPoseRef.current.x = activeCamera.position.x;
      walkthroughPoseRef.current.z = activeCamera.position.z;
      walkthroughPoseRef.current.yaw = euler.current.y;
    }
  });

  if (mode === 'orbit') {
    return (
      <DreiOrbitControls
        ref={orbitRef}
        enabled={!orbitLocked}
        enableDamping
        dampingFactor={0.06}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minDistance={1.0}
        maxDistance={45.0}
      />
    );
  }

  return null;
};
