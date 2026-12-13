'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { calculateLighting } from '@/lib/lightingEngine';
import { getRoomBoundingWalls } from '@/lib/wallGeometry';
import { registerSceneInvalidator } from '@/lib/textures';
import { WallMesh3D } from './WallMesh3D';
import { CornerPillars3D } from './CornerPillars3D';
import { FloorAndCeiling } from './FloorAndCeiling';
import { FurnitureMesh3D } from './FurnitureMesh3D';
import { CeilingFixtures3D } from './CeilingFixtures3D';
import { PostProcessingEffects } from './PostProcessingEffects';
import { CameraControls3D, WalkthroughInputState } from './CameraControls3D';
import { Viewer3DHUD } from './Viewer3DHUD';
import { SunTimeSlider } from './SunTimeSlider';
import { DesignSidebar } from './DesignSidebar';
import { PhotorealRenderModal } from './PhotorealRenderModal';
import { WalkthroughMiniMap, WalkthroughPose } from './WalkthroughMiniMap';
import { Sparkles, Layers } from 'lucide-react';

interface DirectionalSunLightProps {
  centerX: number;
  centerZ: number;
  sunOffset: [number, number, number];
  color: string;
  intensity: number;
}

/**
 * House-centered Directional Sun/Moon Light with tight PCFSoftShadowMap frustum
 * so real shadows cast cleanly across floors & furniture in ALL backdrop modes.
 */
const DirectionalSunLight: React.FC<DirectionalSunLightProps> = ({
  centerX,
  centerZ,
  sunOffset,
  color,
  intensity,
}) => {
  const lightRef = useRef<THREE.DirectionalLight | null>(null);
  const { scene } = useThree();

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.target.position.set(centerX, 0, centerZ);
    scene.add(light.target);
    light.target.updateMatrixWorld();
    return () => {
      scene.remove(light.target);
    };
  }, [scene, centerX, centerZ]);

  return (
    <directionalLight
      ref={lightRef}
      position={[centerX + sunOffset[0], sunOffset[1], centerZ + sunOffset[2]]}
      color={color}
      intensity={intensity}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-near={0.5}
      shadow-camera-far={65}
      shadow-camera-left={-18}
      shadow-camera-right={18}
      shadow-camera-top={18}
      shadow-camera-bottom={-18}
      shadow-bias={-0.0004}
      shadow-normalBias={0.035}
    />
  );
};

interface CanvasSnapshotBridgeProps {
  glCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
}

/**
 * Exposes the active Three.js WebGL DOM canvas to Scene3D for clean snapshot capture.
 */
const CanvasSnapshotBridge: React.FC<CanvasSnapshotBridgeProps> = ({ glCanvasRef }) => {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    glCanvasRef.current = gl.domElement;
    const unregister = registerSceneInvalidator(invalidate);

    return () => {
      unregister();
      if (glCanvasRef.current === gl.domElement) {
        glCanvasRef.current = null;
      }
    };
  }, [gl, glCanvasRef, invalidate]);

  return null;
};

export const Scene3D: React.FC = () => {
  const {
    walls,
    openings,
    rooms,
    furniture,
    ceilingHeight,
    view3dSettings,
    selected3DTarget,
    loadSamplePlan,
    setCurrentMode,
    setSelected3DTarget,
  } = useFloorplanStore();

  const [resetSignal, setResetSignal] = useState(0);
  const [isCapturingSnapshot, setIsCapturingSnapshot] = useState(false);
  const [capturedSnapshot, setCapturedSnapshot] = useState<string | null>(null);
  const [photorealSessionId, setPhotorealSessionId] = useState(0);
  const [isPhotorealModalOpen, setIsPhotorealModalOpen] = useState(false);

  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const walkthroughPoseRef = useRef<WalkthroughPose>({ x: 0, z: 0, yaw: 0 });
  const teleportTargetRef = useRef<{ x: number; z: number } | null>(null);
  const walkInputRef = useRef<WalkthroughInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  });

  const handleMiniMapTeleport = useCallback((worldX: number, worldZ: number) => {
    teleportTargetRef.current = { x: worldX, z: worldZ };
  }, []);

  const handleResetCamera = () => {
    setResetSignal((prev) => prev + 1);
  };

  /**
   * Captures a clean, label-free 3D viewport image.
   * Temporarily hides floating RoomLabelSprites and 3D selection gizmos for 2 frames.
   */
  const captureClean3DSnapshot = useCallback(
    async (
      mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
      maxWidth = 1440
    ): Promise<string | null> => {
      const webglCanvas = glCanvasRef.current;
      if (!webglCanvas) return null;

      const prevSelectedTarget = selected3DTarget;
      setIsCapturingSnapshot(true);
      if (prevSelectedTarget) {
        setSelected3DTarget(null);
      }

      try {
        // Wait 2 animation frames so React + R3F + EffectComposer commit a completely clean frame
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        );

        const srcW = webglCanvas.width;
        const srcH = webglCanvas.height;
        if (srcW <= 0 || srcH <= 0) return null;

        const scale = srcW > maxWidth ? maxWidth / srcW : 1;
        const outW = Math.max(1, Math.round(srcW * scale));
        const outH = Math.max(1, Math.round(srcH * scale));

        const offscreen = document.createElement('canvas');
        offscreen.width = outW;
        offscreen.height = outH;
        const ctx = offscreen.getContext('2d');
        if (!ctx) {
          return mimeType === 'image/png'
            ? webglCanvas.toDataURL('image/png')
            : webglCanvas.toDataURL('image/jpeg', 0.92);
        }

        ctx.drawImage(webglCanvas, 0, 0, outW, outH);
        return mimeType === 'image/png'
          ? offscreen.toDataURL('image/png')
          : offscreen.toDataURL('image/jpeg', 0.92);
      } catch (err) {
        console.error('[Scene3D] Failed to capture 3D snapshot:', err);
        return null;
      } finally {
        setIsCapturingSnapshot(false);
        if (prevSelectedTarget) {
          setSelected3DTarget(prevSelectedTarget);
        }
      }
    },
    [selected3DTarget, setSelected3DTarget]
  );

  const handleOpenPhotorealRender = useCallback(async () => {
    const snapshot = await captureClean3DSnapshot('image/jpeg', 1440);
    if (snapshot) {
      setCapturedSnapshot(snapshot);
      setPhotorealSessionId((prev) => prev + 1);
      setIsPhotorealModalOpen(true);
    }
  }, [captureClean3DSnapshot]);

  const handleQuickSnapshotPng = useCallback(async (): Promise<boolean> => {
    const pngDataUrl = await captureClean3DSnapshot('image/png', 2560);
    if (!pngDataUrl) return false;
    const link = document.createElement('a');
    link.href = pngDataUrl;
    link.download = `ArchStudio_3D_Snapshot_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  }, [captureClean3DSnapshot]);

  // Footprint bounding box for centered ContactShadows and light target
  const bounds = useMemo(() => {
    if (walls.length === 0) {
      return { centerX: 0, centerZ: 0, width: 14, depth: 14 };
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
    return {
      centerX: (minX + maxX) / 2,
      centerZ: (minZ + maxZ) / 2,
      width: Math.max(10, maxX - minX + 3),
      depth: Math.max(10, maxZ - minZ + 3),
    };
  }, [walls]);

  // Identify inward wall faces of Living Rooms & Kitchens for recessed 3000K ceiling LED coves
  const coveLedMap = useMemo(() => {
    const map = new Map<string, { left: boolean; right: boolean }>();
    if (!rooms.length || !walls.length) return map;

    const coveRoomKeywords = [
      'mehmon',
      'zal',
      'living',
      'studi',
      'oshxon',
      'kitchen',
      'гостин',
      'зал',
      'кухн',
      'студ',
    ];

    rooms.forEach((room) => {
      const lowerName = room.name.toLowerCase();
      const isFeatureRoom = coveRoomKeywords.some((kw) => lowerName.includes(kw));
      if (!isFeatureRoom) return;

      const bounding = getRoomBoundingWalls(room, walls);
      bounding.forEach(({ wallId, inwardSide }) => {
        const entry = map.get(wallId) || { left: false, right: false };
        if (inwardSide === 'left') entry.left = true;
        if (inwardSide === 'right') entry.right = true;
        map.set(wallId, entry);
      });
    });

    return map;
  }, [rooms, walls]);

  // Continuous Architectural Lighting Engine
  const currentTime = view3dSettings.timeOfDay ?? 13.0;
  const lighting = useMemo(() => calculateLighting(currentTime), [currentTime]);

  const backdropMode =
    view3dSettings.backdropMode || (view3dSettings.darkStudioMode ? 'dark_studio' : 'light_studio');
  const darkStudioMode = backdropMode === 'dark_studio';
  const lightStudioMode = backdropMode === 'light_studio';
  const highQualityPostProcessing = Boolean(view3dSettings.highQualityPostProcessing);

  // In Dark Studio Mode or Sunset/Night (in ANY backdrop mode), activate warm 3000K interior glow & LED coves
  const effectiveInteriorLightIntensity = darkStudioMode
    ? Math.max(lighting.interiorLightIntensity, 1.35)
    : lighting.interiorLightIntensity;
  const isWarmGlowActive = effectiveInteriorLightIntensity > 0.15;

  const containerBgColor = darkStudioMode
    ? '#14171d'
    : lightStudioMode
    ? lighting.studioBackdropColor
    : lighting.bgColor;

  const focusedRoomName = useMemo(() => {
    if (!view3dSettings.focusedRoomId) return '';
    return rooms.find((r) => r.id === view3dSettings.focusedRoomId)?.name || '';
  }, [rooms, view3dSettings.focusedRoomId]);

  const initialRenderMood: 'day' | 'sunset' | 'night' = useMemo(() => {
    if (darkStudioMode || currentTime >= 19.8) return 'night';
    if (lightStudioMode) return 'day';
    if (currentTime < 7.5 || currentTime >= 17.0) return 'sunset';
    return 'day';
  }, [darkStudioMode, lightStudioMode, currentTime]);

  return (
    <div className="flex w-full h-full overflow-hidden select-none">
      {/* Main 3D Viewport Flex Container (Strictly isolates 3D HUD & Sliders from Right DesignSidebar) */}
      <div
        className="flex-1 relative min-w-0 h-full overflow-hidden transition-colors duration-500"
        style={{ backgroundColor: containerBgColor }}
      >
        {/* 3D WebGL Canvas with preserveDrawingBuffer, ACESFilmic ToneMapping & PCFSoftShadowMap */}
        <Canvas
          shadows="soft"
          camera={{ position: [10, 9, 10], fov: 55, near: 0.1, far: 200 }}
          gl={{
            preserveDrawingBuffer: true,
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onCreated={({ gl: renderer }) => {
            // Stage 18 Bug Fix #2: Ensure real-time PCFSoftShadowMap updates cleanly every frame with zero smearing
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.autoUpdate = true;
          }}
          onPointerMissed={() => setSelected3DTarget(null)}
          className="block w-full h-full outline-none"
        >
          <CanvasSnapshotBridge glCanvasRef={glCanvasRef} />

          {/* Backdrop: Dark Obsidian Studio | Dynamic Light Studio (shifts to twilight at night) | Physical Sky */}
          {darkStudioMode ? (
            <>
              <color attach="background" args={['#14171d']} />
              <fog attach="fog" args={['#14171d', 32, 85]} />
            </>
          ) : lightStudioMode ? (
            <>
              <color attach="background" args={[lighting.studioBackdropColor]} />
              <fog attach="fog" args={[lighting.studioBackdropColor, 38, 100]} />
            </>
          ) : (
            <Sky
              sunPosition={lighting.skySunPosition}
              turbidity={lighting.skyTurbidity}
              rayleigh={lighting.skyRayleigh}
              mieCoefficient={lighting.skyMieCoefficient}
              mieDirectionalG={lighting.skyMieDirectionalG}
            />
          )}

          {/* Balanced Ambient & Hemisphere Fill (kept crisp so real sun/moon shadows read vividly!) */}
          <ambientLight
            color={darkStudioMode ? '#f5efe6' : lighting.ambientColor}
            intensity={
              darkStudioMode
                ? Math.min(lighting.ambientIntensity, 0.28)
                : lightStudioMode
                ? lighting.isNight
                  ? 0.14
                  : lighting.ambientIntensity
                : lighting.ambientIntensity
            }
          />
          <hemisphereLight
            args={[
              darkStudioMode ? '#fdebd0' : lighting.hemiSky,
              darkStudioMode
                ? '#14171f'
                : lightStudioMode && !lighting.isNight
                ? '#cbd5e1'
                : lighting.hemiGround,
              darkStudioMode ? 0.34 : lighting.hemiIntensity,
            ]}
            position={[0, 50, 0]}
          />

          {/* House-Centered Dynamic Sun / Moon Directional Light with Real Soft Shadows in ALL Backdrop Modes */}
          <DirectionalSunLight
            centerX={bounds.centerX}
            centerZ={bounds.centerZ}
            sunOffset={lighting.sunPos}
            color={lighting.sunColor}
            intensity={
              darkStudioMode
                ? Math.max(lighting.sunIntensity * 0.85, 0.35)
                : lighting.sunIntensity
            }
          />

        {/* Subtle Cool Rim Light in Dark Studio Mode to define exterior silhouettes */}
        {darkStudioMode && (
          <directionalLight
            position={[-14, 12, -14]}
            color="#94a3b8"
            intensity={0.35}
          />
        )}

        {/* Modern Warm Architectural Ceiling Chandeliers in Every Room */}
        <CeilingFixtures3D
          rooms={rooms}
          ceilingHeight={ceilingHeight}
          interiorLightIntensity={effectiveInteriorLightIntensity}
          furniture={furniture}
        />

        {/* Floor, Ceiling, Ground Plane, Dark Studio Plinth & Room Labels */}
        <FloorAndCeiling
          walls={walls}
          openings={openings}
          rooms={rooms}
          ceilingHeight={ceilingHeight}
          showCeiling={view3dSettings.showCeiling}
          showRoomLabels={view3dSettings.showRoomLabels && !isCapturingSnapshot}
          isNight={lighting.isNight}
          interiorLightIntensity={effectiveInteriorLightIntensity}
          onFloorTeleport={handleMiniMapTeleport}
        />

        {/* Parametric Wall Meshes with Cutouts, Doors, Windows & Recessed 3000K LED Coves */}
        {walls.map((wall) => (
          <WallMesh3D
            key={wall.id}
            wall={wall}
            openings={openings}
            ceilingHeight={ceilingHeight}
            coveLedSides={coveLedMap.get(wall.id)}
            ledGlowActive={isWarmGlowActive}
          />
        ))}

        {/* Seamless 3D Wall Corner Pillars & Baseboard Corner Wraps */}
        <CornerPillars3D walls={walls} ceilingHeight={ceilingHeight} />

        {/* Placed 3D Luxury Designer Furniture & Curtains */}
        {furniture.map((item) => (
          <FurnitureMesh3D key={item.id} item={item} />
        ))}

        {/* Studio Post-Processing: N8AO Deep Corner Shadows + Selective Warm Bloom */}
        <PostProcessingEffects enabled={highQualityPostProcessing} />

        {/* Camera Controls (Orbit Dollhouse / Matterport-Style 360° Interior Walkthrough) */}
        <CameraControls3D
          mode={view3dSettings.cameraMode}
          walls={walls}
          openings={openings}
          rooms={rooms}
          ceilingHeight={ceilingHeight}
          resetSignal={resetSignal}
          walkthroughPoseRef={walkthroughPoseRef}
          teleportTargetRef={teleportTargetRef}
          walkInputRef={walkInputRef}
        />
      </Canvas>

      {/* Live 2D Walkthrough Mini-Map Radar (Top-Left in Walkthrough Mode) */}
      <WalkthroughMiniMap
        poseRef={walkthroughPoseRef}
        onTeleport={handleMiniMapTeleport}
      />

      {/* Floating Interactive Sunrise-to-Night Time Slider at Top-Center */}
      <SunTimeSlider />

      {/* Floating HUD Controls at Bottom-Center of 3D Canvas Container */}
      <Viewer3DHUD
        onResetCamera={handleResetCamera}
        onOpenPhotorealRender={() => void handleOpenPhotorealRender()}
        onQuickSnapshotPng={handleQuickSnapshotPng}
        isCapturingSnapshot={isCapturingSnapshot}
        walkInputRef={walkInputRef}
      />

      {/* Empty State Overlay if no walls exist */}
      {walls.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs z-20 p-4">
          <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">No 3D Walls to Render</h3>
              <p className="text-xs text-slate-400 mt-1">
                You haven&apos;t drawn any walls yet. Load our sample plan or draw your custom floorplan in the 2D editor.
              </p>
            </div>
            <div className="flex gap-2 justify-center pt-2">
              <button
                onClick={loadSamplePlan}
                className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold flex items-center gap-2 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load Demo Plan</span>
              </button>
              <button
                onClick={() => setCurrentMode('2d')}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold flex items-center gap-2 transition"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Go to 2D Editor</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Unified 3D Design Studio Sidebar (Flex Sibling — Zero HUD Overlap) */}
      <DesignSidebar />

      {/* 1-Click Photorealistic AI Interior Render + Interactive Before/After Modal */}
      {isPhotorealModalOpen && capturedSnapshot && (
        <PhotorealRenderModal
          key={photorealSessionId}
          isOpen={isPhotorealModalOpen}
          onClose={() => setIsPhotorealModalOpen(false)}
          beforeImage={capturedSnapshot}
          roomName={focusedRoomName}
          initialLightingMood={initialRenderMood}
        />
      )}
    </div>
  );
};
