'use client';

import React from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { ProceduralModelType } from '@/data/furniture';

interface ExtendedModelProps {
  modelType: ProceduralModelType;
  color: string;
  isWarmGlowActive: boolean;
}

/**
 * Stage 16: High-detail multi-part procedural 3D models for all 27+ newly added
 * Bathroom, Lighting (Ceiling/Wall), Kitchen, Living, Bedroom, Curtains & Decor objects.
 */
export const ExtendedFurnitureModel: React.FC<ExtendedModelProps> = ({
  modelType,
  color,
  isWarmGlowActive,
}) => {
  switch (modelType) {
    // BATHROOM
    case 'vanity_sink':
      return <VanitySinkLedMirror color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'shower_cabin':
      return <GlassShowerCabin />;
    case 'washing_machine':
      return <WashingMachine color={color} />;
    case 'towel_warmer':
      return <TowelWarmer />;

    // LIGHTING (CEILING MODELS HANG DOWN FROM y = 0 SO MOUNTING AT ceilingHeight IS EXACT)
    case 'chandelier_ring':
      return <ChandelierRing color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'chandelier_crystal':
      return <ChandelierCrystal color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'pendant_kitchen':
      return <PendantKitchen color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'ceiling_spot':
      return <CeilingSpot color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'wall_sconce':
      return <WallSconce color={color} isWarmGlowActive={isWarmGlowActive} />;

    // KITCHEN
    case 'kitchen_set':
      return <FullKitchenSet color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'fridge':
      return <FrenchDoorFridge color={color} />;
    case 'stove_hood':
      return <StoveOvenHood color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'kitchen_sink':
      return <KitchenSinkUnit color={color} />;
    case 'dining_large':
      return <FamilyDiningLarge color={color} />;
    case 'bar_stool':
      return <BarStool color={color} />;

    // LIVING & BEDROOM & DECOR
    case 'sofa_l':
      return <LShapedSofa color={color} />;
    case 'bookshelf':
      return <ArchitecturalBookshelf color={color} />;
    case 'fireplace_modern':
      return <ModernBioFireplace color={color} />;
    case 'carpet_modern':
      return <ModernAreaRug color={color} />;
    case 'accent_pouf':
      return <AccentPouf color={color} />;
    case 'bed_single':
      return <SingleBed color={color} />;
    case 'wardrobe_sliding':
      return <SlidingMirrorWardrobe color={color} />;
    case 'dresser_mirror':
      return <DresserWithLedMirror color={color} isWarmGlowActive={isWarmGlowActive} />;
    case 'curtain_double':
      return <DoubleLayerCurtain color={color} />;
    case 'olive_tree':
      return <IndoorOliveTree color={color} />;
    case 'wall_mirror_round':
      return <RoundBrassWallMirror color={color} />;
    case 'entry_console':
      return <EntrywayConsole color={color} />;
    default:
      return null;
  }
};

// =========================================================================
// BATHROOM FIXTURES
// =========================================================================

const VanitySinkLedMirror: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Floating Vanity Cabinet */}
    <RoundedBox args={[1.08, 0.5, 0.48]} radius={0.015} smoothness={2} position={[0, 0.62, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.62} />
    </RoundedBox>
    {/* Drawer Seam + Brass Handles */}
    <mesh position={[0, 0.62, 0.244]}>
      <boxGeometry args={[1.02, 0.008, 0.006]} />
      <meshStandardMaterial color="#334155" roughness={0.5} />
    </mesh>
    {[0.74, 0.49].map((y, i) => (
      <mesh key={i} position={[0, y, 0.252]} castShadow>
        <boxGeometry args={[0.26, 0.016, 0.018]} />
        <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.85} />
      </mesh>
    ))}
    {/* Stone Countertop */}
    <RoundedBox args={[1.12, 0.04, 0.52]} radius={0.008} smoothness={2} position={[0, 0.89, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#f8fafc" roughness={0.18} metalness={0.05} />
    </RoundedBox>
    {/* Ceramic Vessel Basin */}
    <mesh position={[0, 0.96, 0.02]} castShadow receiveShadow>
      <cylinderGeometry args={[0.24, 0.19, 0.13, 28]} />
      <meshStandardMaterial color="#ffffff" roughness={0.1} metalness={0.05} />
    </mesh>
    <mesh position={[0, 0.99, 0.02]}>
      <cylinderGeometry args={[0.205, 0.16, 0.09, 24]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.15} />
    </mesh>
    {/* Brass Mixer Faucet */}
    <mesh position={[0, 1.02, -0.17]} castShadow>
      <cylinderGeometry args={[0.018, 0.022, 0.22, 16]} />
      <meshStandardMaterial color="#d4af37" roughness={0.2} metalness={0.9} />
    </mesh>
    <mesh position={[0, 1.11, -0.1]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.011, 0.011, 0.15, 12]} />
      <meshStandardMaterial color="#d4af37" roughness={0.2} metalness={0.9} />
    </mesh>
    {/* Backlit LED Mirror */}
    <group position={[0, 1.56, -0.22]}>
      {/* Warm Backlight Halo */}
      <mesh position={[0, 0, -0.012]}>
        <boxGeometry args={[0.96, 0.78, 0.014]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#ffdfa3"
          emissiveIntensity={isWarmGlowActive ? 2.2 : 1.1}
          toneMapped={false}
        />
      </mesh>
      {/* Reflective Mirror Glass */}
      <mesh position={[0, 0, 0.004]} castShadow>
        <boxGeometry args={[0.9, 0.72, 0.012]} />
        <meshStandardMaterial color="#dbeafe" roughness={0.04} metalness={0.92} />
      </mesh>
    </group>
  </group>
);

const GlassShowerCabin: React.FC = () => (
  <group>
    {/* Honed Stone Shower Tray */}
    <RoundedBox args={[1.0, 0.07, 1.0]} radius={0.012} smoothness={2} position={[0, 0.035, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
    </RoundedBox>
    {/* Chrome Linear Drain */}
    <mesh position={[0, 0.072, -0.35]}>
      <boxGeometry args={[0.62, 0.004, 0.05]} />
      <meshStandardMaterial color="#94a3b8" roughness={0.2} metalness={0.9} />
    </mesh>
    {/* Frameless Tempered Glass Enclosure (Front + Right Panels) */}
    <mesh position={[0, 1.1, 0.49]}>
      <boxGeometry args={[0.98, 2.06, 0.012]} />
      <meshPhysicalMaterial
        color="#e0f2fe"
        transparent
        opacity={0.26}
        roughness={0.05}
        metalness={0.08}
        depthWrite={false}
      />
    </mesh>
    <mesh position={[0.49, 1.1, 0]}>
      <boxGeometry args={[0.012, 2.06, 0.98]} />
      <meshPhysicalMaterial
        color="#e0f2fe"
        transparent
        opacity={0.26}
        roughness={0.05}
        metalness={0.08}
        depthWrite={false}
      />
    </mesh>
    {/* Matte Black Perimeter Channels & Door Handle */}
    {[
      [0.49, 1.1, 0.49, 0.025, 2.08, 0.025],
      [-0.49, 1.1, 0.49, 0.025, 2.08, 0.025],
      [0.49, 1.1, -0.49, 0.025, 2.08, 0.025],
      [0, 2.13, 0.49, 1.0, 0.025, 0.025],
      [0.49, 2.13, 0, 0.025, 0.025, 1.0],
    ].map(([x, y, z, w, h, d], i) => (
      <mesh key={i} position={[x, y, z]} castShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.8} />
      </mesh>
    ))}
    {/* Door Handle */}
    <mesh position={[-0.28, 1.05, 0.515]}>
      <cylinderGeometry args={[0.008, 0.008, 0.32, 10]} />
      <meshStandardMaterial color="#18181b" roughness={0.3} metalness={0.85} />
    </mesh>
    {/* Rain Shower Column & Overhead Disc */}
    <mesh position={[0, 1.38, -0.45]} castShadow>
      <cylinderGeometry args={[0.012, 0.012, 1.35, 12]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.18} metalness={0.92} />
    </mesh>
    <mesh position={[0, 2.04, -0.28]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.01, 0.01, 0.34, 12]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.18} metalness={0.92} />
    </mesh>
    <mesh position={[0, 2.01, -0.14]} castShadow>
      <cylinderGeometry args={[0.13, 0.13, 0.018, 24]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.15} metalness={0.95} />
    </mesh>
    {/* Mixer Valve */}
    <mesh position={[0, 1.08, -0.43]} castShadow>
      <boxGeometry args={[0.24, 0.055, 0.07]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.18} metalness={0.92} />
    </mesh>
  </group>
);

const WashingMachine: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[0.6, 0.85, 0.6]} radius={0.018} smoothness={2} position={[0, 0.425, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.28} metalness={0.08} />
    </RoundedBox>
    {/* Top Control Fascia */}
    <mesh position={[0, 0.77, 0.302]}>
      <boxGeometry args={[0.56, 0.12, 0.008]} />
      <meshStandardMaterial color="#1e293b" roughness={0.3} />
    </mesh>
    {/* Rotary Dial */}
    <mesh position={[0, 0.77, 0.315]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.032, 0.032, 0.022, 20]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.2} metalness={0.85} />
    </mesh>
    {/* Chrome Drum Door Bezel & Tinted Glass */}
    <mesh position={[0, 0.42, 0.305]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.21, 0.21, 0.035, 32]} />
      <meshStandardMaterial color="#94a3b8" roughness={0.2} metalness={0.88} />
    </mesh>
    <mesh position={[0, 0.42, 0.318]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.165, 0.165, 0.02, 28]} />
      <meshStandardMaterial color="#0f172a" roughness={0.08} metalness={0.5} />
    </mesh>
  </group>
);

const TowelWarmer: React.FC = () => (
  <group>
    {/* Two Vertical Chrome Rails */}
    {[-0.24, 0.24].map((x, i) => (
      <mesh key={i} position={[x, 0, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.94, 14]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.16} metalness={0.95} />
      </mesh>
    ))}
    {/* Horizontal Heated Bars */}
    {[-0.38, -0.22, -0.06, 0.1, 0.26, 0.38].map((y, i) => (
      <mesh key={i} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.01, 0.01, 0.48, 12]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.16} metalness={0.95} />
      </mesh>
    ))}
    {/* Draped Soft Cream Cotton Towel */}
    <RoundedBox args={[0.36, 0.26, 0.045]} radius={0.018} smoothness={2} position={[0.02, 0.02, 0.01]} castShadow>
      <meshStandardMaterial color="#f5efe6" roughness={0.95} />
    </RoundedBox>
  </group>
);

// =========================================================================
// LIGHTING & CHANDELIERS (Origin at y = 0 ceiling plate; hangs downward)
// =========================================================================

const ChandelierRing: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Ceiling Canopy */}
    <mesh position={[0, -0.02, 0]} castShadow>
      <cylinderGeometry args={[0.14, 0.14, 0.04, 24]} />
      <meshStandardMaterial color={color} roughness={0.25} metalness={0.85} />
    </mesh>
    {/* Suspension Wires */}
    {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, i) => (
      <mesh
        key={i}
        position={[Math.cos(ang) * 0.24, -0.21, Math.sin(ang) * 0.24]}
      >
        <cylinderGeometry args={[0.0025, 0.0025, 0.38, 6]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
      </mesh>
    ))}
    {/* Large Upper Brushed Gold LED Ring */}
    <group position={[0, -0.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow>
        <torusGeometry args={[0.38, 0.018, 16, 48]} />
        <meshStandardMaterial color={color} roughness={0.22} metalness={0.88} />
      </mesh>
      <mesh position={[0, 0, 0.014]}>
        <torusGeometry args={[0.38, 0.01, 12, 48]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#ffd48a"
          emissiveIntensity={isWarmGlowActive ? 3.2 : 1.5}
          toneMapped={false}
        />
      </mesh>
    </group>
    {/* Tilted Inner Accent LED Ring */}
    <group position={[0, -0.49, 0]} rotation={[Math.PI / 2 + 0.18, 0.14, 0]}>
      <mesh castShadow>
        <torusGeometry args={[0.24, 0.015, 16, 40]} />
        <meshStandardMaterial color={color} roughness={0.22} metalness={0.88} />
      </mesh>
      <mesh position={[0, 0, 0.012]}>
        <torusGeometry args={[0.24, 0.009, 12, 40]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#ffd48a"
          emissiveIntensity={isWarmGlowActive ? 3.2 : 1.5}
          toneMapped={false}
        />
      </mesh>
    </group>
    {isWarmGlowActive && (
      <pointLight position={[0, -0.58, 0]} intensity={1.8} distance={9} decay={2} color="#ffdaa0" />
    )}
  </group>
);

const ChandelierCrystal: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Canopy & Downrod */}
    <mesh position={[0, -0.025, 0]}>
      <cylinderGeometry args={[0.12, 0.12, 0.05, 20]} />
      <meshStandardMaterial color={color} roughness={0.22} metalness={0.9} />
    </mesh>
    <mesh position={[0, -0.22, 0]}>
      <cylinderGeometry args={[0.012, 0.012, 0.38, 12]} />
      <meshStandardMaterial color={color} roughness={0.22} metalness={0.9} />
    </mesh>
    {/* 2 Brass Tiers with Crystal Prisms */}
    {[
      { y: -0.42, r: 0.36, count: 16, drop: 0.14 },
      { y: -0.56, r: 0.22, count: 10, drop: 0.12 },
    ].map((tier, tIdx) => (
      <group key={tIdx} position={[0, tier.y, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[tier.r, 0.016, 12, 40]} />
          <meshStandardMaterial color={color} roughness={0.2} metalness={0.9} />
        </mesh>
        {Array.from({ length: tier.count }).map((_, i) => {
          const ang = (i / tier.count) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * tier.r, -tier.drop / 2, Math.sin(ang) * tier.r]}
            >
              <octahedronGeometry args={[0.026, 0]} />
              <meshStandardMaterial
                color="#fffdf7"
                emissive="#ffe0a8"
                emissiveIntensity={isWarmGlowActive ? 2.4 : 0.7}
                roughness={0.05}
                metalness={0.2}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
    ))}
    {isWarmGlowActive && (
      <pointLight position={[0, -0.68, 0]} intensity={2.2} distance={10} decay={2} color="#ffdfa8" />
    )}
  </group>
);

const PendantKitchen: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Linear Ceiling Track */}
    <mesh position={[0, -0.02, 0]} castShadow>
      <boxGeometry args={[1.15, 0.035, 0.08]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.8} />
    </mesh>
    {/* 3 Suspended Opal Globes */}
    {[-0.42, 0, 0.42].map((x, i) => (
      <group key={i} position={[x, 0, 0]}>
        <mesh position={[0, -0.28, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.52, 8]} />
          <meshStandardMaterial color="#18181b" roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.53, 0]}>
          <cylinderGeometry args={[0.028, 0.032, 0.05, 14]} />
          <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.85} />
        </mesh>
        <mesh position={[0, -0.62, 0]}>
          <sphereGeometry args={[0.085, 20, 20]} />
          <meshStandardMaterial
            color="#fffbeb"
            emissive="#ffda96"
            emissiveIntensity={isWarmGlowActive ? 2.6 : 1.1}
            toneMapped={false}
          />
        </mesh>
      </group>
    ))}
    {isWarmGlowActive && (
      <pointLight position={[0, -0.72, 0]} intensity={1.5} distance={7} decay={2} color="#ffdda2" />
    )}
  </group>
);

const CeilingSpot: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    <mesh position={[0, -0.045, 0]} castShadow>
      <cylinderGeometry args={[0.055, 0.055, 0.09, 20]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.6} />
    </mesh>
    <mesh position={[0, -0.092, 0]}>
      <cylinderGeometry args={[0.042, 0.042, 0.006, 20]} />
      <meshStandardMaterial
        color="#fffbeb"
        emissive="#ffdf9e"
        emissiveIntensity={isWarmGlowActive ? 3.2 : 1.2}
        toneMapped={false}
      />
    </mesh>
    {isWarmGlowActive && (
      <pointLight position={[0, -0.18, 0]} intensity={0.9} distance={5.5} decay={2} color="#ffe0a8" />
    )}
  </group>
);

const WallSconce: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Vertical Brass Backplate */}
    <RoundedBox args={[0.08, 0.34, 0.025]} radius={0.01} smoothness={2} position={[0, 0, -0.05]} castShadow>
      <meshStandardMaterial color={color} roughness={0.22} metalness={0.88} />
    </RoundedBox>
    {/* Arm & Opal Glass Globe */}
    <mesh position={[0, 0.04, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.009, 0.009, 0.1, 12]} />
      <meshStandardMaterial color={color} roughness={0.22} metalness={0.88} />
    </mesh>
    <mesh position={[0, 0.07, 0.05]}>
      <sphereGeometry args={[0.075, 20, 20]} />
      <meshStandardMaterial
        color="#fffbeb"
        emissive="#ffd68a"
        emissiveIntensity={isWarmGlowActive ? 2.5 : 1.0}
        toneMapped={false}
      />
    </mesh>
    {isWarmGlowActive && (
      <pointLight position={[0, 0.07, 0.14]} intensity={0.85} distance={5} decay={2} color="#ffda96" />
    )}
  </group>
);

// =========================================================================
// KITCHEN APPLIANCES & CABINETRY
// =========================================================================

const FullKitchenSet: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Base Cabinets */}
    <RoundedBox args={[2.8, 0.86, 0.6]} radius={0.012} smoothness={2} position={[0, 0.43, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.55} />
    </RoundedBox>
    {/* Countertop */}
    <RoundedBox args={[2.84, 0.04, 0.64]} radius={0.008} smoothness={2} position={[0, 0.88, 0.01]} castShadow receiveShadow>
      <meshStandardMaterial color="#f8fafc" roughness={0.2} metalness={0.05} />
    </RoundedBox>
    {/* Marble Backsplash */}
    <mesh position={[0, 1.24, -0.29]} receiveShadow>
      <boxGeometry args={[2.8, 0.68, 0.02]} />
      <meshStandardMaterial color="#f1ede6" roughness={0.25} />
    </mesh>
    {/* Upper Cabinets */}
    <RoundedBox args={[2.8, 0.72, 0.36]} radius={0.012} smoothness={2} position={[0, 1.9, -0.12]} castShadow receiveShadow>
      <meshStandardMaterial color="#b48a60" roughness={0.52} />
    </RoundedBox>
    {/* Under-Cabinet Warm LED Strip */}
    <mesh position={[0, 1.535, -0.18]}>
      <boxGeometry args={[2.6, 0.012, 0.018]} />
      <meshStandardMaterial
        color="#fffbeb"
        emissive="#ffd68a"
        emissiveIntensity={isWarmGlowActive ? 2.2 : 0.9}
        toneMapped={false}
      />
    </mesh>
    {/* Undermount Sink & Induction Hob */}
    <mesh position={[-0.75, 0.902, 0.02]}>
      <boxGeometry args={[0.58, 0.01, 0.42]} />
      <meshStandardMaterial color="#64748b" roughness={0.22} metalness={0.85} />
    </mesh>
    <mesh position={[0.68, 0.904, 0.02]}>
      <boxGeometry args={[0.64, 0.012, 0.48]} />
      <meshStandardMaterial color="#0f172a" roughness={0.12} metalness={0.4} />
    </mesh>
  </group>
);

const FrenchDoorFridge: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[0.9, 1.88, 0.7]} radius={0.02} smoothness={2} position={[0, 0.94, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.26} metalness={0.78} />
    </RoundedBox>
    {/* Vertical & Horizontal Door Split Lines */}
    <mesh position={[0, 1.28, 0.354]}>
      <boxGeometry args={[0.01, 1.18, 0.008]} />
      <meshStandardMaterial color="#334155" />
    </mesh>
    <mesh position={[0, 0.68, 0.354]}>
      <boxGeometry args={[0.88, 0.012, 0.008]} />
      <meshStandardMaterial color="#334155" />
    </mesh>
    {/* Brushed Handles */}
    {[-0.04, 0.04].map((x, i) => (
      <mesh key={i} position={[x, 1.24, 0.37]} castShadow>
        <boxGeometry args={[0.018, 0.56, 0.022]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.18} metalness={0.92} />
      </mesh>
    ))}
    {/* Ice & Water Dispenser */}
    <mesh position={[-0.24, 1.24, 0.355]}>
      <boxGeometry args={[0.2, 0.28, 0.015]} />
      <meshStandardMaterial color="#0f172a" roughness={0.2} />
    </mesh>
  </group>
);

const StoveOvenHood: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    {/* Oven Base Unit */}
    <RoundedBox args={[0.78, 0.88, 0.62]} radius={0.015} smoothness={2} position={[0, 0.44, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.45} />
    </RoundedBox>
    {/* Glass Oven Door & Handle */}
    <mesh position={[0, 0.42, 0.315]}>
      <boxGeometry args={[0.64, 0.5, 0.016]} />
      <meshStandardMaterial color="#090d16" roughness={0.1} metalness={0.5} />
    </mesh>
    <mesh position={[0, 0.69, 0.335]}>
      <boxGeometry args={[0.56, 0.022, 0.024]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.2} metalness={0.9} />
    </mesh>
    {/* 4 Burners */}
    {[
      [-0.18, -0.12],
      [0.18, -0.12],
      [-0.18, 0.12],
      [0.18, 0.12],
    ].map(([bx, bz], i) => (
      <mesh key={i} position={[bx, 0.892, bz]}>
        <cylinderGeometry args={[0.08, 0.085, 0.015, 20]} />
        <meshStandardMaterial color="#18181b" roughness={0.5} metalness={0.6} />
      </mesh>
    ))}
    {/* Range Hood Chimney */}
    <mesh position={[0, 1.66, -0.05]} castShadow>
      <boxGeometry args={[0.76, 0.1, 0.5]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.82} />
    </mesh>
    <mesh position={[0, 1.94, -0.18]} castShadow>
      <boxGeometry args={[0.28, 0.48, 0.24]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.82} />
    </mesh>
    {/* Hood Task LED */}
    <mesh position={[0, 1.608, -0.05]}>
      <boxGeometry args={[0.52, 0.008, 0.04]} />
      <meshStandardMaterial
        color="#fffbeb"
        emissive="#ffdfa0"
        emissiveIntensity={isWarmGlowActive ? 2.2 : 0.8}
        toneMapped={false}
      />
    </mesh>
  </group>
);

const KitchenSinkUnit: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.0, 0.88, 0.6]} radius={0.012} smoothness={2} position={[0, 0.44, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.58} />
    </RoundedBox>
    <RoundedBox args={[1.04, 0.04, 0.62]} radius={0.008} smoothness={2} position={[0, 0.9, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#f8fafc" roughness={0.22} />
    </RoundedBox>
    {/* Deep Stainless Basin */}
    <mesh position={[0, 0.922, 0.02]}>
      <boxGeometry args={[0.62, 0.008, 0.42]} />
      <meshStandardMaterial color="#64748b" roughness={0.2} metalness={0.88} />
    </mesh>
    {/* Swan-Neck Faucet */}
    <mesh position={[0, 1.07, -0.22]} castShadow>
      <cylinderGeometry args={[0.012, 0.016, 0.3, 14]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.18} metalness={0.92} />
    </mesh>
    <mesh position={[0, 1.2, -0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.01, 0.01, 0.16, 12]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.18} metalness={0.92} />
    </mesh>
  </group>
);

const FamilyDiningLarge: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Table Top */}
    <RoundedBox args={[2.2, 0.055, 1.04]} radius={0.02} smoothness={2} position={[0, 0.76, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.42} />
    </RoundedBox>
    {/* Sculptural Architectural Pedestal Legs */}
    {[-0.74, 0.74].map((x, i) => (
      <RoundedBox key={i} args={[0.14, 0.74, 0.64]} radius={0.02} smoothness={2} position={[x, 0.37, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#2c1d13" roughness={0.48} />
      </RoundedBox>
    ))}
    {/* 6 Upholstered Chairs (3 per side) */}
    {[-0.68, 0, 0.68].map((x) =>
      [-0.64, 0.64].map((z) => (
        <group key={`${x}_${z}`} position={[x, 0, z]} rotation={[0, z > 0 ? Math.PI : 0, 0]}>
          <RoundedBox args={[0.45, 0.06, 0.45]} radius={0.02} smoothness={2} position={[0, 0.46, 0]} castShadow>
            <meshStandardMaterial color="#e5dfd5" roughness={0.9} />
          </RoundedBox>
          <RoundedBox args={[0.45, 0.36, 0.06]} radius={0.02} smoothness={2} position={[0, 0.66, -0.2]} castShadow>
            <meshStandardMaterial color="#e5dfd5" roughness={0.9} />
          </RoundedBox>
          {[
            [-0.18, -0.18],
            [0.18, -0.18],
            [-0.18, 0.18],
            [0.18, 0.18],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 0.22, lz]} castShadow>
              <cylinderGeometry args={[0.014, 0.012, 0.44, 8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.6} />
            </mesh>
          ))}
        </group>
      ))
    )}
  </group>
);

const BarStool: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[0.42, 0.07, 0.4]} radius={0.025} smoothness={2} position={[0, 0.68, 0]} castShadow>
      <meshStandardMaterial color={color} roughness={0.65} />
    </RoundedBox>
    <RoundedBox args={[0.42, 0.24, 0.055]} radius={0.02} smoothness={2} position={[0, 0.83, -0.18]} castShadow>
      <meshStandardMaterial color={color} roughness={0.65} />
    </RoundedBox>
    {[
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17],
    ].map(([lx, lz], i) => (
      <mesh key={i} position={[lx, 0.33, lz]} castShadow>
        <cylinderGeometry args={[0.012, 0.01, 0.66, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.8} />
      </mesh>
    ))}
    {/* Footrest Ring */}
    <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.21, 0.008, 8, 24]} />
      <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.8} />
    </mesh>
  </group>
);

// =========================================================================
// LIVING, BEDROOM, CURTAINS & DECOR
// =========================================================================

const LShapedSofa: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Main 3-Seater Section */}
    <RoundedBox args={[2.8, 0.34, 0.94]} radius={0.05} smoothness={3} position={[0, 0.22, -0.44]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.92} />
    </RoundedBox>
    {/* Chaise Wing (Right Side) */}
    <RoundedBox args={[0.98, 0.34, 1.82]} radius={0.05} smoothness={3} position={[0.91, 0.22, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.92} />
    </RoundedBox>
    {/* Backrest & Armrests */}
    <RoundedBox args={[2.8, 0.48, 0.22]} radius={0.05} smoothness={3} position={[0, 0.56, -0.82]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.92} />
    </RoundedBox>
    <RoundedBox args={[0.2, 0.42, 0.94]} radius={0.04} smoothness={2} position={[-1.32, 0.45, -0.44]} castShadow>
      <meshStandardMaterial color={color} roughness={0.92} />
    </RoundedBox>
    {/* Accent Throw Pillows */}
    {[
      [-1.0, 0.56, -0.62, '#c27156'],
      [-0.35, 0.56, -0.64, '#5a6e5c'],
      [0.45, 0.56, -0.62, '#c8a253'],
      [1.05, 0.56, -0.62, '#c27156'],
    ].map(([px, py, pz, pcol], i) => (
      <RoundedBox
        key={i}
        args={[0.38, 0.32, 0.12]}
        radius={0.05}
        smoothness={2}
        position={[px as number, py as number, pz as number]}
        rotation={[-0.18, i % 2 === 0 ? 0.14 : -0.14, 0]}
        castShadow
      >
        <meshStandardMaterial color={pcol as string} roughness={0.9} />
      </RoundedBox>
    ))}
  </group>
);

const ArchitecturalBookshelf: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Matte Black Steel Vertical Posts */}
    {[
      [-0.58, -0.16],
      [0.58, -0.16],
      [-0.58, 0.16],
      [0.58, 0.16],
    ].map(([x, z], i) => (
      <mesh key={i} position={[x, 1.05, z]} castShadow>
        <boxGeometry args={[0.028, 2.1, 0.028]} />
        <meshStandardMaterial color="#18181b" roughness={0.4} metalness={0.8} />
      </mesh>
    ))}
    {/* 5 Natural Oak Shelves + Styled Books */}
    {[0.18, 0.62, 1.06, 1.5, 1.94].map((y, idx) => (
      <group key={idx} position={[0, y, 0]}>
        <RoundedBox args={[1.18, 0.035, 0.34]} radius={0.008} smoothness={2} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={0.5} />
        </RoundedBox>
        {idx > 0 && idx < 4 && (
          <group position={[-0.32 + idx * 0.14, 0.13, 0]}>
            {['#334155', '#b45309', '#e2dcd3', '#475569'].map((bc, bi) => (
              <mesh key={bi} position={[bi * 0.048, 0, 0]} castShadow>
                <boxGeometry args={[0.036, 0.22 - (bi % 2) * 0.03, 0.18]} />
                <meshStandardMaterial color={bc} roughness={0.75} />
              </mesh>
            ))}
          </group>
        )}
      </group>
    ))}
  </group>
);

const ModernBioFireplace: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.6, 0.92, 0.42]} radius={0.015} smoothness={2} position={[0, 0.46, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.62} />
    </RoundedBox>
    {/* Recessed Firebox */}
    <mesh position={[0, 0.48, 0.13]}>
      <boxGeometry args={[1.15, 0.34, 0.18]} />
      <meshStandardMaterial color="#0f172a" roughness={0.5} metalness={0.6} />
    </mesh>
    {/* Warm Glowing Linear Flame Strip */}
    <mesh position={[0, 0.38, 0.18]}>
      <boxGeometry args={[0.88, 0.11, 0.04]} />
      <meshStandardMaterial
        color="#ffedd5"
        emissive="#f97316"
        emissiveIntensity={2.8}
        toneMapped={false}
      />
    </mesh>
    <pointLight position={[0, 0.45, 0.35]} intensity={1.1} distance={4.5} decay={2} color="#fb923c" />
  </group>
);

const ModernAreaRug: React.FC<{ color: string }> = ({ color }) => (
  <group position={[0, 0.008, 0]}>
    <mesh receiveShadow>
      <boxGeometry args={[2.6, 0.014, 1.8]} />
      <meshStandardMaterial color={color} roughness={0.96} />
    </mesh>
    <mesh position={[0, 0.002, 0]} receiveShadow>
      <boxGeometry args={[2.32, 0.013, 1.54]} />
      <meshStandardMaterial color="#ebe4d8" roughness={0.95} />
    </mesh>
  </group>
);

const AccentPouf: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <mesh position={[0, 0.03, 0]} castShadow>
      <cylinderGeometry args={[0.25, 0.25, 0.06, 28]} />
      <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.85} />
    </mesh>
    <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.28, 0.27, 0.36, 28]} />
      <meshStandardMaterial color={color} roughness={0.92} />
    </mesh>
  </group>
);

const SingleBed: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.06, 0.24, 2.0]} radius={0.03} smoothness={2} position={[0, 0.16, 0]} castShadow receiveShadow>
      <meshStandardMaterial color="#8d6e63" roughness={0.55} />
    </RoundedBox>
    <RoundedBox args={[1.0, 0.22, 1.92]} radius={0.05} smoothness={2} position={[0, 0.36, 0.02]} castShadow receiveShadow>
      <meshStandardMaterial color="#f8fafc" roughness={0.9} />
    </RoundedBox>
    <RoundedBox args={[1.02, 0.14, 1.3]} radius={0.05} smoothness={2} position={[0, 0.42, 0.3]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.92} />
    </RoundedBox>
    <RoundedBox args={[1.08, 0.88, 0.1]} radius={0.04} smoothness={2} position={[0, 0.54, -0.96]} castShadow receiveShadow>
      <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
    </RoundedBox>
    <RoundedBox args={[0.58, 0.14, 0.34]} radius={0.05} smoothness={2} position={[0, 0.52, -0.72]} castShadow>
      <meshStandardMaterial color="#ffffff" roughness={0.92} />
    </RoundedBox>
  </group>
);

const SlidingMirrorWardrobe: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[2.2, 2.38, 0.64]} radius={0.015} smoothness={2} position={[0, 1.19, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.52} />
    </RoundedBox>
    {/* Center Full-Height Mirror Sliding Panel */}
    <mesh position={[0, 1.19, 0.326]}>
      <boxGeometry args={[0.74, 2.26, 0.012]} />
      <meshStandardMaterial color="#dbeafe" roughness={0.05} metalness={0.9} />
    </mesh>
    {/* Bronze Frame Stile Dividers */}
    {[-0.37, 0.37].map((x, i) => (
      <mesh key={i} position={[x, 1.19, 0.328]}>
        <boxGeometry args={[0.025, 2.34, 0.016]} />
        <meshStandardMaterial color="#785838" roughness={0.3} metalness={0.8} />
      </mesh>
    ))}
  </group>
);

const DresserWithLedMirror: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    <RoundedBox args={[1.2, 0.18, 0.44]} radius={0.015} smoothness={2} position={[0, 0.68, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.5} />
    </RoundedBox>
    {[
      [-0.54, -0.18],
      [0.54, -0.18],
      [-0.54, 0.18],
      [0.54, 0.18],
    ].map(([lx, lz], i) => (
      <mesh key={i} position={[lx, 0.3, lz]} castShadow>
        <cylinderGeometry args={[0.016, 0.012, 0.6, 10]} />
        <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.85} />
      </mesh>
    ))}
    {/* Round Backlit Mirror */}
    <group position={[0, 1.28, -0.18]}>
      <mesh position={[0, 0, -0.01]}>
        <cylinderGeometry args={[0.38, 0.38, 0.012, 32]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#ffd791"
          emissiveIntensity={isWarmGlowActive ? 2.2 : 1.0}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.015, 32]} />
        <meshStandardMaterial color="#dbeafe" roughness={0.05} metalness={0.92} />
      </mesh>
    </group>
    {/* Velvet Stool */}
    <mesh position={[0, 0.24, 0.34]} castShadow>
      <cylinderGeometry args={[0.19, 0.19, 0.44, 24]} />
      <meshStandardMaterial color="#d6c2b8" roughness={0.92} />
    </mesh>
  </group>
);

const DoubleLayerCurtain: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Ceiling Dual Brass Rod */}
    <mesh position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.016, 0.016, 2.24, 14]} />
      <meshStandardMaterial color="#d4af37" roughness={0.25} metalness={0.85} />
    </mesh>
    {/* Sheer White Tulle Center */}
    <mesh position={[0, 1.3, -0.04]}>
      <boxGeometry args={[2.05, 2.58, 0.025]} />
      <meshStandardMaterial
        color="#ffffff"
        transparent
        opacity={0.42}
        roughness={0.95}
        side={THREE.DoubleSide}
      />
    </mesh>
    {/* Left & Right Heavy Pleated Blackout Drapes */}
    {[-0.84, 0.84].map((sideX, sIdx) => (
      <group key={sIdx} position={[sideX, 1.3, 0.04]}>
        {[-0.14, -0.05, 0.05, 0.14].map((fx, fIdx) => (
          <mesh key={fIdx} position={[fx, 0, fIdx % 2 === 0 ? 0.02 : -0.01]} castShadow receiveShadow>
            <cylinderGeometry args={[0.055, 0.062, 2.58, 12]} />
            <meshStandardMaterial color={color} roughness={0.92} />
          </mesh>
        ))}
      </group>
    ))}
  </group>
);

const IndoorOliveTree: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Honed Limestone Planter */}
    <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.24, 0.19, 0.44, 20]} />
      <meshStandardMaterial color="#e5dfd5" roughness={0.75} />
    </mesh>
    {/* Sculptural Trunk & Branches */}
    <mesh position={[0, 0.82, 0]} rotation={[0.05, 0, 0.04]} castShadow>
      <cylinderGeometry args={[0.022, 0.042, 0.9, 10]} />
      <meshStandardMaterial color="#6b4f3a" roughness={0.88} />
    </mesh>
    {/* Foliage Canopy Clusters */}
    {[
      [0, 1.52, 0, 0.28],
      [-0.18, 1.36, 0.12, 0.21],
      [0.2, 1.4, -0.1, 0.22],
      [0.06, 1.68, 0.1, 0.19],
      [-0.12, 1.58, -0.16, 0.18],
    ].map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} castShadow>
        <dodecahedronGeometry args={[r, 1]} />
        <meshStandardMaterial color={color} roughness={0.82} />
      </mesh>
    ))}
  </group>
);

const RoundBrassWallMirror: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.425, 0.425, 0.03, 40]} />
      <meshStandardMaterial color={color} roughness={0.22} metalness={0.88} />
    </mesh>
    <mesh position={[0, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.4, 0.4, 0.012, 40]} />
      <meshStandardMaterial color="#e0f2fe" roughness={0.04} metalness={0.94} />
    </mesh>
  </group>
);

const EntrywayConsole: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.24, 0.05, 0.38]} radius={0.012} smoothness={2} position={[0, 0.78, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.48} />
    </RoundedBox>
    <RoundedBox args={[1.18, 0.035, 0.34]} radius={0.01} smoothness={2} position={[0, 0.2, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.52} />
    </RoundedBox>
    {[
      [-0.58, -0.16],
      [0.58, -0.16],
      [-0.58, 0.16],
      [0.58, 0.16],
    ].map(([lx, lz], i) => (
      <mesh key={i} position={[lx, 0.39, lz]} castShadow>
        <boxGeometry args={[0.026, 0.78, 0.026]} />
        <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.8} />
      </mesh>
    ))}
    {/* Decorative Ceramic Vase */}
    <mesh position={[0.32, 0.94, 0]} castShadow>
      <cylinderGeometry args={[0.05, 0.085, 0.28, 18]} />
      <meshStandardMaterial color="#e5ded1" roughness={0.6} />
    </mesh>
  </group>
);
