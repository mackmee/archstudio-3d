'use client';

import React, { Suspense, useMemo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { PlacedFurniture } from '@/types/floorplan';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { getFurnitureCatalogItem } from '@/data/furniture';
import { useAssetManifest } from '@/lib/assetManifest';
import { resolveRenderableTextureUrl } from '@/lib/textures';
import { ProceduralFurnitureModel } from './ProceduralFurnitureModels';
import { CabinetMesh3D } from './CabinetMesh3D';

interface GlbBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}
class GlbErrorBoundary extends React.Component<GlbBoundaryProps, { hasError: boolean }> {
  constructor(props: GlbBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface FurnitureMesh3DProps {
  item: PlacedFurniture;
}

const MIN_SCALE = 0.4;
const MAX_SCALE = 2.5;

export const FurnitureMesh3D: React.FC<FurnitureMesh3DProps> = ({ item }) => {
  const { camera, gl, invalidate } = useThree();
  const {
    selected3DTarget,
    setSelected3DTarget,
    updateFurniture,
    removeFurniture,
    setIsDraggingFurniture3D,
    interactionMode3D,
    walls,
    ceilingHeight,
  } = useFloorplanStore();

  const manifest = useAssetManifest();

  const isSelected =
    selected3DTarget?.type === 'furniture' && selected3DTarget.id === item.id;

  const [hoveredHandle, setHoveredHandle] = useState<number | null>(null);

  // Keep latest item snapshot in a ref so window pointer listeners never tear down mid-drag
  const latestItemRef = useRef(item);
  useEffect(() => {
    latestItemRef.current = item;
  }, [item]);

  const dragModeRef = useRef<'none' | 'move' | 'scale'>('none');
  const grabOffsetRef = useRef<{ dx: number; dz: number }>({ dx: 0, dz: 0 });
  const scaleOriginRef = useRef<{ startDist: number; startScale: number }>({
    startDist: 1,
    startScale: 1,
  });
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const raycasterRef = useRef(new THREE.Raycaster());
  const hitPointRef = useRef(new THREE.Vector3());
  const ndcRef = useRef(new THREE.Vector2());

  const catalogItem = useMemo(
    () => getFurnitureCatalogItem(item.catalogId),
    [item.catalogId]
  );

  // Stage 16 + Stage 18: Ceiling lights snap to ceilingHeight; wall items use defaultElevation;
  // floor items sit strictly at y = 0.002m above y = 0.0 floor polygons to prevent z-fighting & shadow smearing!
  const effectiveMountY =
    catalogItem.mountType === 'ceiling'
      ? ceilingHeight
      : catalogItem.mountType === 'wall' && item.position[1] === 0
      ? catalogItem.defaultElevation ?? 1.45
      : item.position[1] === 0
      ? 0.002
      : item.position[1];

  const resolvedGlbUrl = useMemo(() => {
    const raw = item.customGlbUrl || manifest.models[item.catalogId]?.modelUrl;
    if (!raw) return null;
    return resolveRenderableTextureUrl(raw);
  }, [item.customGlbUrl, item.catalogId, manifest.models]);

  // Compute outer bounding box from walls to keep furniture comfortably inside floor bounds
  const outerBounds = useMemo(() => {
    if (!walls || walls.length === 0) return null;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const w of walls) {
      minX = Math.min(minX, w.start.x, w.end.x);
      maxX = Math.max(maxX, w.start.x, w.end.x);
      minZ = Math.min(minZ, w.start.y, w.end.y);
      maxZ = Math.max(maxZ, w.start.y, w.end.y);
    }
    return {
      minX: minX - 0.8,
      maxX: maxX + 0.8,
      minZ: minZ - 0.8,
      maxZ: maxZ + 0.8,
    };
  }, [walls]);

  const outerBoundsRef = useRef(outerBounds);
  useEffect(() => {
    outerBoundsRef.current = outerBounds;
  }, [outerBounds]);

  // Footprint box dimensions in unscaled local coordinates
  const halfW = Math.max(0.32, catalogItem.dimensions.width / 2 + 0.08);
  const halfD = Math.max(0.32, catalogItem.dimensions.depth / 2 + 0.08);

  const cornerPositions = useMemo<Array<[number, number, number]>>(
    () => [
      [-halfW, 0.06, -halfD],
      [halfW, 0.06, -halfD],
      [halfW, 0.06, halfD],
      [-halfW, 0.06, halfD],
    ],
    [halfW, halfD]
  );

  // Rectangular outline loop for selected furniture footprint
  const outlineGeometry = useMemo(() => {
    const pts = [
      new THREE.Vector3(-halfW, 0.02, -halfD),
      new THREE.Vector3(halfW, 0.02, -halfD),
      new THREE.Vector3(halfW, 0.02, halfD),
      new THREE.Vector3(-halfW, 0.02, halfD),
      new THREE.Vector3(-halfW, 0.02, -halfD),
    ];
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [halfW, halfD]);

  useEffect(() => {
    return () => {
      outlineGeometry.dispose();
    };
  }, [outlineGeometry]);

  // Stable window pointermove / pointerup listeners for both floor dragging and corner scaling
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const mode = dragModeRef.current;
      if (mode === 'none') return;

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

      const current = latestItemRef.current;

      if (mode === 'move') {
        let nextX = hit.x + grabOffsetRef.current.dx;
        let nextZ = hit.z + grabOffsetRef.current.dz;

        const bounds = outerBoundsRef.current;
        if (bounds) {
          nextX = Math.max(bounds.minX, Math.min(bounds.maxX, nextX));
          nextZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, nextZ));
        }

        updateFurniture(current.id, {
          position: [
            Number(nextX.toFixed(3)),
            current.position[1],
            Number(nextZ.toFixed(3)),
          ],
        });
        invalidate();
      } else if (mode === 'scale') {
        const dx = hit.x - current.position[0];
        const dz = hit.z - current.position[2];
        const currentDist = Math.max(0.15, Math.hypot(dx, dz));
        const ratio = currentDist / Math.max(0.15, scaleOriginRef.current.startDist);
        const rawScale = scaleOriginRef.current.startScale * ratio;
        const clampedScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, rawScale));
        updateFurniture(current.id, {
          scale: Number(clampedScale.toFixed(2)),
        });
        invalidate();
      }
    };

    const onPointerUp = () => {
      if (dragModeRef.current === 'none') return;
      dragModeRef.current = 'none';
      setIsDraggingFurniture3D(false);
      document.body.style.cursor = 'auto';
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      if (dragModeRef.current !== 'none') {
        dragModeRef.current = 'none';
        setIsDraggingFurniture3D(false);
        document.body.style.cursor = 'auto';
      }
    };
  }, [camera, gl, invalidate, setIsDraggingFurniture3D, updateFurniture]);

  // Keyboard shortcuts when selected: R rotates cleanly in 15° increments, Delete removes
  useEffect(() => {
    if (!isSelected) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const current = latestItemRef.current;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        const step = Math.PI / 12;
        const delta = e.shiftKey ? -step : step;
        let nextRot = Math.round((current.rotationY + delta) / step) * step;
        nextRot = ((nextRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        updateFurniture(current.id, { rotationY: Number(nextRot.toFixed(4)) });
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeFurniture(current.id);
      } else if (e.key === 'Escape') {
        setSelected3DTarget(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSelected, updateFurniture, removeFurniture, setSelected3DTarget]);

  const handleBodyPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;

    // Gate floor dragging strictly to 'move' mode OR holding Alt/Option key in 'view' mode.
    // In default 'view' mode without Alt, let OrbitControls handle 360° camera rotation smoothly!
    const canDragNow = interactionMode3D === 'move' || e.altKey;
    if (!canDragNow) {
      return;
    }

    e.stopPropagation();
    setSelected3DTarget({ type: 'furniture', id: item.id });

    dragPlaneRef.current.set(new THREE.Vector3(0, 1, 0), -effectiveMountY);
    const hit = e.ray.intersectPlane(dragPlaneRef.current, hitPointRef.current);
    if (hit) {
      grabOffsetRef.current = {
        dx: item.position[0] - hit.x,
        dz: item.position[2] - hit.z,
      };
    } else {
      grabOffsetRef.current = { dx: 0, dz: 0 };
    }

    dragModeRef.current = 'move';
    setIsDraggingFurniture3D(true);
    document.body.style.cursor = 'grabbing';
  };

  const handleScaleCornerPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    setSelected3DTarget({ type: 'furniture', id: item.id });

    dragPlaneRef.current.set(new THREE.Vector3(0, 1, 0), -effectiveMountY);
    const hit = e.ray.intersectPlane(dragPlaneRef.current, hitPointRef.current);
    const startDist = hit
      ? Math.max(0.2, Math.hypot(hit.x - item.position[0], hit.z - item.position[2]))
      : Math.max(0.4, Math.hypot(halfW, halfD) * item.scale);

    scaleOriginRef.current = {
      startDist,
      startScale: item.scale,
    };

    dragModeRef.current = 'scale';
    setIsDraggingFurniture3D(true);
    document.body.style.cursor = 'nwse-resize';
  };

  // Counter-scale handle spheres so they stay constant visual size regardless of furniture scale
  const invScale = 1 / Math.max(MIN_SCALE, item.scale);

  return (
    <group
      position={[item.position[0], effectiveMountY, item.position[2]]}
      rotation={[0, item.rotationY, 0]}
      scale={[item.scale, item.scale, item.scale]}
    >
      {/* Interactive Furniture Body (Click to select in View mode; drag on floor in Move mode or Alt+Drag) */}
      <group
        onPointerOver={(e) => {
          e.stopPropagation();
          if (dragModeRef.current === 'none') {
            document.body.style.cursor = interactionMode3D === 'move' ? 'grab' : 'pointer';
          }
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (dragModeRef.current === 'none') {
            document.body.style.cursor = 'auto';
          }
        }}
        onPointerDown={handleBodyPointerDown}
        onClick={(e) => {
          // Only select on clean click (ignore if user just finished a 360° camera orbit drag)
          if (e.delta > 5) return;
          e.stopPropagation();
          setSelected3DTarget({ type: 'furniture', id: item.id });
        }}
      >
        {resolvedGlbUrl ? (
          <GlbErrorBoundary
            fallback={
              catalogItem.cabinetConfig ? (
                <CabinetMesh3D
                  dimensions={catalogItem.dimensions}
                  config={catalogItem.cabinetConfig}
                  overrideColor={item.color}
                  doorsOpen={Boolean(item.doorsOpen3D)}
                  ledOn={item.ledOn3D ?? Boolean(catalogItem.cabinetConfig.hasLedBacklight)}
                />
              ) : (
                <ProceduralFurnitureModel
                  modelType={catalogItem.modelType}
                  color={item.color || catalogItem.defaultColor}
                />
              )
            }
          >
            <Suspense fallback={<DefaultFallbackBox dimensions={catalogItem.dimensions} />}>
              <CustomGlbModel
                url={resolvedGlbUrl}
                targetDimensions={catalogItem.dimensions}
                mountType={catalogItem.mountType}
              />
            </Suspense>
          </GlbErrorBoundary>
        ) : catalogItem.cabinetConfig ? (
          <CabinetMesh3D
            dimensions={catalogItem.dimensions}
            config={catalogItem.cabinetConfig}
            overrideColor={item.color}
            doorsOpen={Boolean(item.doorsOpen3D)}
            ledOn={item.ledOn3D ?? Boolean(catalogItem.cabinetConfig.hasLedBacklight)}
          />
        ) : (
          <ProceduralFurnitureModel
            modelType={catalogItem.modelType}
            color={item.color || catalogItem.defaultColor}
          />
        )}
      </group>

      {/* Selection Bounding Box & 4 Interactive Corner Scale Handles (40% - 250%) */}
      {isSelected && (
        <group>
          {/* Soft tinted floor footprint plane */}
          <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[halfW * 2, halfD * 2]} />
            <meshBasicMaterial
              color="#0ea5e9"
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Crisp Cyan Footprint Frame */}
          <lineLoop geometry={outlineGeometry}>
            <lineBasicMaterial color="#0284c7" />
          </lineLoop>

          {/* 4 Corner Drag-to-Scale Handles */}
          {cornerPositions.map((pos, idx) => {
            const isHot = hoveredHandle === idx;
            return (
              <mesh
                key={idx}
                position={pos}
                scale={[invScale, invScale, invScale]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredHandle(idx);
                  if (dragModeRef.current === 'none') {
                    document.body.style.cursor = 'nwse-resize';
                  }
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHoveredHandle((prev) => (prev === idx ? null : prev));
                  if (dragModeRef.current === 'none') {
                    document.body.style.cursor = 'auto';
                  }
                }}
                onPointerDown={handleScaleCornerPointerDown}
              >
                <boxGeometry args={[0.13, 0.13, 0.13]} />
                <meshStandardMaterial
                  color={isHot ? '#f59e0b' : '#0ea5e9'}
                  emissive={isHot ? '#f59e0b' : '#0284c7'}
                  emissiveIntensity={isHot ? 0.65 : 0.35}
                  roughness={0.25}
                />
              </mesh>
            );
          })}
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
  targetDimensions: { width: number; height: number; depth: number };
  mountType?: 'floor' | 'ceiling' | 'wall';
}

const CustomGlbModel: React.FC<CustomGlbProps> = ({ url, targetDimensions, mountType }) => {
  const { scene } = useGLTF(url);
  const clonedScene = useMemo(() => {
    const clone = scene.clone();
    const bbox = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bbox.getSize(size);
    bbox.getCenter(center);

    // Center X and Z cleanly
    clone.position.x -= center.x;
    clone.position.z -= center.z;

    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const targetMax = Math.max(
      targetDimensions.width,
      targetDimensions.height,
      targetDimensions.depth,
      0.8
    );
    if (maxDim > targetMax * 1.45 || maxDim < targetMax * 0.35) {
      const scale = targetMax / maxDim;
      clone.scale.set(scale, scale, scale);
    }

    const updatedBbox = new THREE.Box3().setFromObject(clone);
    if (mountType === 'ceiling') {
      clone.position.y -= updatedBbox.max.y;
    } else {
      clone.position.y -= updatedBbox.min.y;
    }

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return clone;
  }, [scene, targetDimensions, mountType]);

  return <primitive object={clonedScene} />;
};

// Fallback Box while GLB loads
const DefaultFallbackBox: React.FC<{
  dimensions: { width: number; height: number; depth: number };
}> = ({ dimensions }) => (
  <mesh position={[0, dimensions.height / 2, 0]}>
    <boxGeometry args={[dimensions.width, dimensions.height, dimensions.depth]} />
    <meshStandardMaterial color="#64748b" wireframe />
  </mesh>
);
