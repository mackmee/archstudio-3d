export interface Point2D {
  x: number; // in METERS
  y: number; // in METERS
}

export interface Wall {
  id: string;
  start: Point2D; // in meters
  end: Point2D;   // in meters
  thickness: number; // in meters (default 0.15m)
  materialLeftId?: string;  // Finish on +Z side
  materialRightId?: string; // Finish on -Z side
}

export type OpeningType = 'door' | 'window';

export interface Opening {
  id: string;
  wallId: string;
  type: OpeningType;
  positionRatio: number; // 0 to 1 along the wall vector (start -> end)
  width: number; // in meters (default 0.9m for door, 1.4m for window)
  height: number; // in meters (default 2.1m for door, 1.4m for window)
  sillHeight: number; // in meters (0m for door, 0.9m for window)
  flip?: boolean; // door swing direction
  // Stage 18: Interactive 3D MAFF Door Catalog & Hardware customization
  doorModelId?: string;
  handleFinish?: 'black' | 'gold' | 'chrome';
  isOpen3D?: boolean;
  // Stage 19: Parametric 3D Interactive IMZO Windows (40 Models)
  windowModelId?: string;
  frameColor?: 'white' | 'wood_oak' | 'black' | 'grey' | 'bronze';
  openStyle?: 'swing' | 'tilt' | 'slide';
}

export interface Room {
  id: string;
  name: string; // e.g., "Living Room", "Bedroom", "Kitchen"
  x: number; // in meters (interior centroid X)
  y: number; // in meters (interior centroid Y)
  color?: string;
  // Stage 16C/17/20: Live planar-graph topology & independent per-room floor/ceiling finishes
  polygon?: Point2D[];
  areaSqm?: number;
  floorMaterialId?: string;
  ceilingMaterialId?: string;
  ceilingModelId?: string;
  ceilingLedColor?: 'warm' | 'neutral' | 'cool_blue' | 'ice_white' | 'off';
  customCeilingTextureUrl?: string;
  ceilingHeightOverride?: number;
}

export interface PlacedFurniture {
  id: string;
  catalogId: string;
  name: string;
  position: [number, number, number]; // [x, y, z] in real-world METERS
  rotationY: number; // in radians
  scale: number; // multiplier (default 1.0)
  color?: string; // custom tint or fabric color
  customGlbUrl?: string; // object URL for user uploaded .glb / .gltf
  price: number; // USD
  // Stage 19: Interactive modular cabinet/stenka controls
  doorsOpen3D?: boolean;
  ledOn3D?: boolean;
}

export interface BackgroundImage {
  url: string;
  opacity: number; // 0.0 to 1.0
  visible: boolean;
  width: number; // in pixels
  height: number; // in pixels
  x: number; // top-left offset X in meters (default 0)
  y: number; // top-left offset Y in meters (default 0)
  rotation?: number; // degrees
  widthMeters?: number; // physical width in meters
  heightMeters?: number; // physical height in meters
}

export type View2DMode = 'split' | 'overlay' | 'clean';

export type ToolType =
  | 'select'
  | 'pan'
  | 'calibrate'
  | 'wall'
  | 'door'
  | 'window'
  | 'room';

export type EditorMode = 'onboarding' | '2d' | '3d' | 'estimator';

export interface ProjectMetadata {
  projectName: string;
  targetAreaSqm?: number;
  numRooms?: number;
  isCalibrated: boolean;
}

export interface ReadinessChecklist {
  hasBlueprint: boolean;
  isCalibrated: boolean;
  hasWalls: boolean;
  hasOpenings: boolean;
  hasRooms: boolean;
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  isReadyFor3D: boolean;
}

export type LightingPreset = 'day' | 'sunset' | 'night';
export type MarketPresetType = 'standard' | 'premium';
export type InteriorPresetKey = 'warm_minimalism' | 'dubai_luxury' | 'scandi_bright' | 'modern_loft';
export type BackdropMode = 'sky' | 'light_studio' | 'dark_studio';

// Stage 14: Revit BIM & SRN 4.02 Structural System Types
export type BimWallSystem = 'brick_380' | 'gazoblok_300';
export type BimRoofType = 'metal_tile' | 'profnastil' | 'flat_roof';
export type BimConstructionScope = 'full_build' | 'renovation_only';

export interface View3DSettings {
  showCeiling: boolean;
  showRoomLabels: boolean;
  cameraMode: 'orbit' | 'walkthrough';
  lightingPreset: LightingPreset;
  timeOfDay: number; // 5.5 to 23.5 (e.g. 13.0 = 13:00)
  cutawayMode: boolean;
  focusedRoomId: string | null;
  fovMode: 'standard' | 'wide'; // Standard (55°) vs Wide (70-72°)
  cameraFov: number; // Continuous camera FOV in degrees (45° - 85°)
  autoHideBlockingWalls: boolean; // Auto-fade walls between camera and target
  highQualityPostProcessing: boolean; // N8AO + Selective Bloom
  darkStudioMode: boolean; // Kept in sync with backdropMode === 'dark_studio'
  backdropMode: BackdropMode; // Osmon | Yorug‘ Studiya | Qorong‘u Studiya
}

export interface Selected3DTarget {
  type: 'wall' | 'floor' | 'ceiling' | 'furniture' | 'door' | 'window';
  id?: string; // wallId, furnitureId, door openingId, or window openingId
  side?: 'left' | 'right' | 'both';
  roomId?: string; // Stage 17: selected room ID when clicking an independent 3D room floor
}

export interface ViewportTransform {
  x: number; // Pan offset X in screen pixels
  y: number; // Pan offset Y in screen pixels
  zoom: number; // Zoom multiplier (e.g. 1.0 = 100%)
}

export interface CalibrationState {
  pointA: Point2D | null;
  pointB: Point2D | null;
  isCalibrating: boolean;
  measuredDistanceMeters?: number;
}
