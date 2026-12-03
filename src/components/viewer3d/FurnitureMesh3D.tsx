'use client';

import React, { Suspense, useMemo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { PlacedFurniture } from '@/types/floorplan';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { getFurnitureCatalogItem } from '@/data/furniture';
import { ProceduralFurnitureModel } from './ProceduralFurnitureModels';

interface FurnitureMesh3DProps {
  item: PlacedFurniture;
}

export const FurnitureMesh3D: React.FC<FurnitureMesh3DProps> = ({ item }) => {
  const { camera, gl } = useThree();
  const {
    selected3DTarget,
    setSelected3DTarget,
    updateFurniture,
    removeFurniture,
    setIsTransformDragging,
    walls,
  } = useFloorplanStore();

  const isSelected =
    selected3DTarget?.type === 'furniture' && selected3DTarget.id === item.id;

  const isDraggingRef = useRef(false);
  const grabOffsetRef = useRef<{ dx: number; dz: number }>({ dx: 0, dz: 0 });
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const raycasterRef = useRef(new THREE.Raycaster());
  const hitPointRef = useRef(new THREE.Vector3());
  const ndcRef = useRef(new THREE.Vector2());

  const catalogItem = useMemo(
    () => getFurnitureCatalogItem(item.catalogId),
    [item.catalogId]
  );

  // Compute outer bounding box from walls to keep furniture inside the floorplan bounds
  const outerBounds = useMemo(() => {
    if (!walls || walls.length === 0) return null;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const w of walls) {
      minX = Math.min(minX, w.start.x, w.end.x);
      maxX = Math.max(maxX, w.start.x, w.end.x);
      minZ = Math.min(minZ, w.start.y, w.end.y);
      maxZ = Math.max(maxZ, w.start.y, w.end.y);
    }
    return {
      minX: minX - 0.6,
      maxX: maxX + 0.6,
      minZ: minZ - 0.6,
      maxZ: maxZ + 0.6,
    };
  }, [walls]);

  // Selection ring radius based on item footprint
  const ringRadius = useMemo(() => {
    const w = catalogItem.dimensions.width;
    const d = catalogItem.dimensions.depth;
    return Math.max(0.55, Math.sqrt(w * w + d * d) / 2 + 0.14);
  }, [catalogItem.dimensions]);

  // Direct y=0 floor-plane raycast dragging listeners
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;

      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      ndcRef.current.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      raycasterRef.current.setFromCamera(ndcRef.current, camera);
      const hit = raycasterRef.current.ray.intersectPlane(
        dragPlaneRef.current,
        hitPointRef.current
      );
      if (!hit) return;

      let nextX = hit.x + grabOffsetRef.current.dx;
      let nextZ = hit.z + grabOffsetRef.current.dz;

      if (outerBounds) {
        nextX = Math.max(outerBounds.minX, Math.min(outerBounds.maxX, nextX));
        nextZ = Math.max(outerBounds.minZ, Math.min(outerBounds.maxZ, nextZ));
      }

      updateFurniture(item.id, {
        position: [
          Number(nextX.toFixed(3)),
          item.position[1],
          Number(nextZ.toFixed(3)),
        ],
      });
    };

    const onPointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsTransformDragging(false);
      document.body.style.cursor = 'auto';
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsTransformDragging(false);
        document.body.style.cursor = 'auto';
      }
    };
  }, [camera, gl, item.id, item.position, outerBounds, setIsTransformDragging, updateFurniture]);

  // Keyboard shortcuts when selected: R rotates cleanly in 15° increments, Delete removes
  useEffect(() => {
    if (!isSelected) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        // Snap cleanly to 15° (PI / 12) increments
        const step = Math.PI / 12;
        const delta = e.shiftKey ? -step : step;
        let nextRot = Math.round((item.rotationY + delta) / step) * step;
        nextRot = ((nextRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        updateFurniture(item.id, { rotationY: Number(nextRot.toFixed(4)) });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeFurniture(item.id);
      } else if (e.key === 'Escape') {
        setSelected3DTarget(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSelected, item.id, item.rotationY, updateFurniture, removeFurniture, setSelected3DTarget]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    // Only drag with primary mouse button / touch
    if (e.button !== 0) return;
    e.stopPropagation();

    setSelected3DTarget({ type: 'furniture', id: item.id });

    // Set horizontal drag plane at item's Y elevation
    dragPlaneRef.current.set(new THREE.Vector3(0, 1, 0), -item.position[1]);
    const hit = e.ray.intersectPlane(dragPlaneRef.current, hitPointRef.current);
    if (hit) {
      grabOffsetRef.current = {
        dx: item.position[0] - hit.x,
        dz: item.position[2] - hit.z,
      };
    } else {
      grabOffsetRef.current = { dx: 0, dz: 0 };
    }

    isDraggingRef.current = true;
    setIsTransformDragging(true);
    document.body.style.cursor = 'grabbing';
  };

  return (
    <group
      position={item.position}
      rotation={[0, item.rotationY, 0]}
      scale={[item.scale, item.scale, item.scale]}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (!isDraggingRef.current) {
          document.body.style.cursor = 'grab';
        }
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (!isDraggingRef.current) {
          document.body.style.cursor = 'auto';
        }
      }}
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        e.stopPropagation();
        setSelected3DTarget({ type: 'furniture', id: item.id });
      }}
    >
      {/* Render Model: Custom GLB or Procedural Geometry */}
      {item.customGlbUrl ? (
        <Suspense fallback={<DefaultFallbackBox dimensions={catalogItem.dimensions} />}>
          <CustomGlbModel url={item.customGlbUrl} />
        </Suspense>
      ) : (
        <ProceduralFurnitureModel
          modelType={catalogItem.modelType}
          color={item.color || catalogItem.defaultColor}
        />
      )}

      {/* Selection Glowing Footprint Halo on Floor */}
      {isSelected && (
        <group position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <circleGeometry args={[ringRadius * 0.9, 32]} />
            <meshBasicMaterial
              color="#0284c7"
              side={THREE.DoubleSide}
              transparent
              opacity={0.18}
            />
          </mesh>
          <mesh>
            <ringGeometry args={[ringRadius * 0.92, ringRadius, 48]} />
            <meshBasicMaterial
              color="#38bdf8"
              side={THREE.DoubleSide}
              transparent
              opacity={0.9}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};

// -------------------------------------------------------------
// Custom User-Uploaded .GLB / .GLTF 3D Model Loader
// -------------------------------------------------------------
interface CustomGlbProps {
  url: string;
}

const CustomGlbModel: React.FC<CustomGlbProps> = ({ url }) => {
  const { scene } = useGLTF(url);
  const clonedScene = useMemo(() => {
    const clone = scene.clone();
    const bbox = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 3.0) {
      const scale = 2.0 / maxDim;
      clone.scale.set(scale, scale, scale);
    }
    const updatedBbox = new THREE.Box3().setFromObject(clone);
    clone.position.y -= updatedBbox.min.y;

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return clone;
  }, [scene]);

  return <primitive object={clonedScene} />;
};

// Fallback Box while GLB loads
const DefaultFallbackBox: React.FC<{ dimensions: { width: number; height: number; depth: number } }> = ({
  dimensions,
}) => (
  <mesh position={[0, dimensions.height / 2, 0]}>
    <boxGeometry args={[dimensions.width, dimensions.height, dimensions.depth]} />
    <meshStandardMaterial color="#64748b" wireframe />
  </mesh>
);
