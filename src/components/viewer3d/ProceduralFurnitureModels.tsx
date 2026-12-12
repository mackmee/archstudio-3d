'use client';

import React from 'react';
import { RoundedBox } from '@react-three/drei';
import { ProceduralModelType } from '@/data/furniture';
import { useFloorplanStore } from '@/store/useFloorplanStore';
import { ExtendedFurnitureModel } from './ExtendedFurnitureModels';

interface ModelProps {
  modelType: ProceduralModelType;
  color?: string;
}

export const ProceduralFurnitureModel: React.FC<ModelProps> = ({ modelType, color }) => {
  const view3dSettings = useFloorplanStore((s) => s.view3dSettings);
  const currentTime = view3dSettings.timeOfDay ?? 13.0;
  const isWarmGlowActive =
    Boolean(view3dSettings.darkStudioMode) || currentTime >= 17.0 || currentTime < 7.5;

  const primaryColor = color || '#475569';

  switch (modelType) {
    case 'sofa_3seater':
      return <Sofa3Seater color={primaryColor} />;
    case 'coffee_table':
      return <CoffeeTable color={primaryColor} />;
    case 'tv_console':
      return <TvConsole color={primaryColor} />;
    case 'armchair':
      return <Armchair color={primaryColor} />;
    case 'bed_queen':
      return <QueenBed color={primaryColor} isWarmGlowActive={isWarmGlowActive} />;
    case 'nightstand':
      return <Nightstand color={primaryColor} isWarmGlowActive={isWarmGlowActive} />;
    case 'wardrobe':
      return <Wardrobe color={primaryColor} />;
    case 'dining_set':
      return <DiningSet color={primaryColor} />;
    case 'kitchen_island':
      return <KitchenEnsemble color={primaryColor} isWarmGlowActive={isWarmGlowActive} />;
    case 'desk':
      return <StudyDesk color={primaryColor} />;
    case 'bathtub':
      return <Bathtub color={primaryColor} />;
    case 'toilet':
      return <Toilet color={primaryColor} />;
    case 'curtains_pleated':
      return <CurtainsPleated color={primaryColor} />;
    case 'floor_lamp':
      return <FloorLamp color={primaryColor} isWarmGlowActive={isWarmGlowActive} />;
    case 'potted_plant':
      return <PottedPlant color={primaryColor} />;
    case 'wall_art':
      return <FramedWallArt color={primaryColor} />;
    case 'vanity_sink':
    case 'shower_cabin':
    case 'washing_machine':
    case 'towel_warmer':
    case 'chandelier_ring':
    case 'chandelier_crystal':
    case 'pendant_kitchen':
    case 'ceiling_spot':
    case 'wall_sconce':
    case 'kitchen_set':
    case 'fridge':
    case 'stove_hood':
    case 'kitchen_sink':
    case 'dining_large':
    case 'bar_stool':
    case 'sofa_l':
    case 'bookshelf':
    case 'fireplace_modern':
    case 'carpet_modern':
    case 'accent_pouf':
    case 'bed_single':
    case 'wardrobe_sliding':
    case 'dresser_mirror':
    case 'curtain_double':
    case 'olive_tree':
    case 'wall_mirror_round':
    case 'entry_console':
      return (
        <ExtendedFurnitureModel
          modelType={modelType}
          color={primaryColor}
          isWarmGlowActive={isWarmGlowActive}
        />
      );
    default:
      return (
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
          <meshStandardMaterial color={primaryColor} roughness={0.6} />
        </mesh>
      );
  }
};

// =========================================================================
// 1. Luxury Designer Bouclé Sofa with Throw Pillows, Walnut Plinth & Area Rug
// =========================================================================
const Sofa3Seater: React.FC<{ color: string }> = ({ color }) => {
  const boucleColor = color === '#475569' ? '#e7e2d8' : color;
  return (
    <group>
      {/* Matching Textured Low-Pile Woven Area Rug */}
      <group position={[0, 0.008, 0.42]}>
        <mesh receiveShadow>
          <boxGeometry args={[2.85, 0.012, 2.05]} />
          <meshStandardMaterial color="#d8d1c5" roughness={0.96} metalness={0.0} />
        </mesh>
        {/* Subtle Woven Inner Border Frame */}
        <mesh position={[0, 0.002, 0]} receiveShadow>
          <boxGeometry args={[2.65, 0.011, 1.85]} />
          <meshStandardMaterial color="#e6e0d5" roughness={0.95} metalness={0.0} />
        </mesh>
      </group>

      {/* Low Architectural Warm Walnut Plinth Frame */}
      <RoundedBox args={[2.22, 0.07, 0.94]} radius={0.015} smoothness={2} position={[0, 0.13, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#5a3b22" roughness={0.48} metalness={0.05} />
      </RoundedBox>

      {/* 4 Recessed Tapered Walnut Legs */}
      {[
        [-0.96, -0.36],
        [0.96, -0.36],
        [-0.96, 0.36],
        [0.96, 0.36],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.055, lz]} castShadow>
          <cylinderGeometry args={[0.022, 0.016, 0.1, 12]} />
          <meshStandardMaterial color="#3d2614" roughness={0.5} />
        </mesh>
      ))}

      {/* Upholstered Lower Seat Deck */}
      <RoundedBox args={[2.18, 0.15, 0.92]} radius={0.04} smoothness={3} position={[0, 0.23, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={boucleColor} roughness={0.92} />
      </RoundedBox>

      {/* 3 Plush Rounded Bouclé Seat Cushions */}
      {[-0.63, 0, 0.63].map((x, i) => (
        <RoundedBox
          key={`seat-${i}`}
          args={[0.61, 0.18, 0.78]}
          radius={0.075}
          smoothness={3}
          position={[x, 0.38, 0.06]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={boucleColor} roughness={0.93} />
        </RoundedBox>
      ))}

      {/* Curved Sculpted Backrest Shell */}
      <RoundedBox args={[2.22, 0.52, 0.22]} radius={0.08} smoothness={3} position={[0, 0.56, -0.36]} castShadow receiveShadow>
        <meshStandardMaterial color={boucleColor} roughness={0.92} />
      </RoundedBox>

      {/* 3 Plush Backrest Cushions */}
      {[-0.63, 0, 0.63].map((x, i) => (
        <RoundedBox
          key={`back-${i}`}
          args={[0.59, 0.36, 0.17]}
          radius={0.07}
          smoothness={3}
          position={[x, 0.62, -0.22]}
          rotation={[-0.14, 0, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={boucleColor} roughness={0.94} />
        </RoundedBox>
      ))}

      {/* Soft Rounded Bouclé Armrests */}
      <RoundedBox args={[0.22, 0.44, 0.94]} radius={0.085} smoothness={3} position={[-1.02, 0.43, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={boucleColor} roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[0.22, 0.44, 0.94]} radius={0.085} smoothness={3} position={[1.02, 0.43, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={boucleColor} roughness={0.92} />
      </RoundedBox>

      {/* 3 Designer Accent Throw Pillows */}
      <RoundedBox
        args={[0.36, 0.34, 0.12]}
        radius={0.05}
        smoothness={3}
        position={[-0.78, 0.58, -0.06]}
        rotation={[-0.22, 0.35, 0.08]}
        castShadow
      >
        <meshStandardMaterial color="#b96b4d" roughness={0.88} />
      </RoundedBox>
      <RoundedBox
        args={[0.34, 0.32, 0.11]}
        radius={0.05}
        smoothness={3}
        position={[0.78, 0.58, -0.06]}
        rotation={[-0.2, -0.35, -0.06]}
        castShadow
      >
        <meshStandardMaterial color="#7d8471" roughness={0.88} />
      </RoundedBox>
      <RoundedBox
        args={[0.38, 0.26, 0.11]}
        radius={0.05}
        smoothness={3}
        position={[0.54, 0.54, -0.02]}
        rotation={[-0.26, -0.18, 0.04]}
        castShadow
      >
        <meshStandardMaterial color="#f4efe6" roughness={0.9} />
      </RoundedBox>
    </group>
  );
};

// =========================================================================
// 2. Sculptural Designer Coffee Table with Decor Books
// =========================================================================
const CoffeeTable: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Beveled Rounded Travertine / Walnut Tabletop */}
    <RoundedBox args={[1.12, 0.05, 0.64]} radius={0.022} smoothness={3} position={[0, 0.36, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color === '#78350f' ? '#e3dbd0' : color} roughness={0.45} metalness={0.04} />
    </RoundedBox>

    {/* Dual Sculptural Fluted Cylindrical Pedestal Legs */}
    <mesh position={[-0.32, 0.17, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.13, 0.15, 0.34, 18]} />
      <meshStandardMaterial color="#5a3b22" roughness={0.55} />
    </mesh>
    <mesh position={[0.32, 0.17, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.13, 0.15, 0.34, 18]} />
      <meshStandardMaterial color="#5a3b22" roughness={0.55} />
    </mesh>

    {/* Editorial Coffee Table Art Books & Ceramic Bowl */}
    <mesh position={[-0.22, 0.4, 0.04]} rotation={[0, 0.15, 0]} castShadow>
      <boxGeometry args={[0.28, 0.03, 0.21]} />
      <meshStandardMaterial color="#f5f0e6" roughness={0.7} />
    </mesh>
    <mesh position={[-0.22, 0.425, 0.04]} rotation={[0, 0.22, 0]} castShadow>
      <boxGeometry args={[0.24, 0.022, 0.18]} />
      <meshStandardMaterial color="#334155" roughness={0.65} />
    </mesh>
    <mesh position={[0.24, 0.42, -0.02]} castShadow>
      <cylinderGeometry args={[0.09, 0.055, 0.07, 16]} />
      <meshStandardMaterial color="#cbbba8" roughness={0.4} />
    </mesh>
  </group>
);

// 3. Media Console & 65" TV
const TvConsole: React.FC<{ color: string }> = ({ color }) => (
  <group>
    {/* Credenza Body */}
    <RoundedBox args={[2.0, 0.42, 0.44]} radius={0.02} smoothness={2} position={[0, 0.28, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.55} />
    </RoundedBox>

    {/* Subtle Brass Top Reveal Trim */}
    <mesh position={[0, 0.495, 0]}>
      <boxGeometry args={[1.98, 0.01, 0.42]} />
      <meshStandardMaterial color="#b48a4e" metalness={0.8} roughness={0.3} />
    </mesh>

    {/* 4 Low Legs */}
    {[
      [-0.88, -0.15],
      [0.88, -0.15],
      [-0.88, 0.15],
      [0.88, 0.15],
    ].map(([x, z], i) => (
      <mesh key={i} position={[x, 0.04, z]} castShadow>
        <cylinderGeometry args={[0.018, 0.016, 0.08, 12]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
      </mesh>
    ))}

    {/* TV Stand Base */}
    <mesh position={[0, 0.515, 0]} castShadow>
      <boxGeometry args={[0.5, 0.015, 0.24]} />
      <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
    </mesh>

    {/* TV Screen (65") */}
    <mesh position={[0, 0.95, 0]} castShadow>
      <boxGeometry args={[1.45, 0.82, 0.028]} />
      <meshStandardMaterial color="#090d16" roughness={0.1} metalness={0.2} />
    </mesh>

    {/* Glass Screen Reflection */}
    <mesh position={[0, 0.95, 0.016]}>
      <planeGeometry args={[1.42, 0.79]} />
      <meshStandardMaterial color="#020617" roughness={0.05} metalness={0.35} />
    </mesh>
  </group>
);

// 4. Sculpted Lounge Armchair
const Armchair: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[0.72, 0.2, 0.74]} radius={0.07} smoothness={3} position={[0, 0.38, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.88} />
    </RoundedBox>
    <RoundedBox
      args={[0.72, 0.46, 0.16]}
      radius={0.065}
      smoothness={3}
      position={[0, 0.65, -0.28]}
      rotation={[-0.12, 0, 0]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={color} roughness={0.88} />
    </RoundedBox>
    <RoundedBox args={[0.14, 0.3, 0.74]} radius={0.055} smoothness={3} position={[-0.38, 0.47, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.88} />
    </RoundedBox>
    <RoundedBox args={[0.14, 0.3, 0.74]} radius={0.055} smoothness={3} position={[0.38, 0.47, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.88} />
    </RoundedBox>
    {[
      [-0.28, -0.26],
      [0.28, -0.26],
      [-0.28, 0.26],
      [0.28, 0.26],
    ].map(([x, z], i) => (
      <mesh key={i} position={[x, 0.14, z]} castShadow>
        <cylinderGeometry args={[0.02, 0.015, 0.28, 12]} />
        <meshStandardMaterial color="#451a03" roughness={0.5} />
      </mesh>
    ))}
  </group>
);

// =========================================================================
// 5. Luxury Queen Bed: Vertical-Channel Tufted Headboard, Layered Duvet &
//    Flanking Nightstands with Warm Glowing Mini-Lamps
// =========================================================================
const QueenBed: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => {
  const headboardColor = color === '#f1f5f9' ? '#d8cfc4' : color;
  const lampEmissive = isWarmGlowActive ? '#ffd27d' : '#000000';
  const lampEmissiveIntensity = isWarmGlowActive ? 1.55 : 0;

  return (
    <group>
      {/* Soft Bedroom Area Rug Extending Beyond Bed */}
      <mesh position={[0, 0.008, 0.25]} receiveShadow>
        <boxGeometry args={[2.55, 0.012, 2.3]} />
        <meshStandardMaterial color="#dfd8cd" roughness={0.96} />
      </mesh>

      {/* Low Upholstered Platform Base */}
      <RoundedBox args={[1.76, 0.24, 2.12]} radius={0.035} smoothness={3} position={[0, 0.18, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={headboardColor} roughness={0.88} />
      </RoundedBox>

      {/* Recessed Walnut Corner Feet */}
      {[
        [-0.78, -0.94],
        [0.78, -0.94],
        [-0.78, 0.94],
        [0.78, 0.94],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.04, z]} castShadow>
          <cylinderGeometry args={[0.025, 0.02, 0.08, 12]} />
          <meshStandardMaterial color="#4a301a" roughness={0.5} />
        </mesh>
      ))}

      {/* Vertical-Channel Tufted Headboard (9 Sculpted Rounded Channels) */}
      <group position={[0, 0.72, -1.0]}>
        {/* Outer Slim Brass Frame */}
        <RoundedBox args={[1.88, 1.02, 0.09]} radius={0.02} smoothness={2} position={[0, 0, -0.02]} castShadow receiveShadow>
          <meshStandardMaterial color="#a6814c" metalness={0.78} roughness={0.32} />
        </RoundedBox>
        {Array.from({ length: 9 }).map((_, idx) => {
          const cx = -0.8 + idx * 0.2;
          return (
            <RoundedBox
              key={`ch-${idx}`}
              args={[0.188, 0.96, 0.11]}
              radius={0.045}
              smoothness={3}
              position={[cx, 0, 0.02]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color={headboardColor} roughness={0.9} />
            </RoundedBox>
          );
        })}
      </group>

      {/* Plush Rounded Mattress */}
      <RoundedBox args={[1.64, 0.23, 1.98]} radius={0.055} smoothness={3} position={[0, 0.39, 0.03]} castShadow receiveShadow>
        <meshStandardMaterial color="#f8f6f2" roughness={0.82} />
      </RoundedBox>

      {/* Layered Fluffy Duvet Cover */}
      <RoundedBox args={[1.68, 0.17, 1.44]} radius={0.065} smoothness={3} position={[0, 0.45, 0.3]} castShadow receiveShadow>
        <meshStandardMaterial color="#efeae1" roughness={0.88} />
      </RoundedBox>

      {/* Folded Contrasting Textured Throw Blanket at Foot of Bed */}
      <RoundedBox args={[1.71, 0.09, 0.48]} radius={0.04} smoothness={3} position={[0, 0.5, 0.75]} castShadow receiveShadow>
        <meshStandardMaterial color="#8d7b68" roughness={0.92} />
      </RoundedBox>

      {/* 2 Plush Sleeping Pillows */}
      <RoundedBox
        args={[0.62, 0.15, 0.4]}
        radius={0.06}
        smoothness={3}
        position={[-0.4, 0.56, -0.7]}
        rotation={[0.25, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.85} />
      </RoundedBox>
      <RoundedBox
        args={[0.62, 0.15, 0.4]}
        radius={0.06}
        smoothness={3}
        position={[0.4, 0.56, -0.7]}
        rotation={[0.25, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.85} />
      </RoundedBox>

      {/* 2 Front Decorative Accent Cushions */}
      <RoundedBox
        args={[0.42, 0.13, 0.3]}
        radius={0.05}
        smoothness={3}
        position={[-0.36, 0.58, -0.48]}
        rotation={[0.42, 0.12, 0]}
        castShadow
      >
        <meshStandardMaterial color="#c08467" roughness={0.88} />
      </RoundedBox>
      <RoundedBox
        args={[0.42, 0.13, 0.3]}
        radius={0.05}
        smoothness={3}
        position={[0.36, 0.58, -0.48]}
        rotation={[0.42, -0.12, 0]}
        castShadow
      >
        <meshStandardMaterial color="#a39887" roughness={0.88} />
      </RoundedBox>

      {/* Integrated Twin Flanking Bedside Nightstands with Warm Glowing Mini-Lamps */}
      {[-1.18, 1.18].map((nx, idx) => (
        <group key={`twin-ns-${idx}`} position={[nx, 0, -0.78]}>
          {/* Walnut Cabinet Body */}
          <RoundedBox args={[0.44, 0.42, 0.38]} radius={0.02} smoothness={2} position={[0, 0.25, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#593c26" roughness={0.55} />
          </RoundedBox>
          {/* Slim Brass Legs */}
          {[-0.17, 0.17].map((lx) =>
            [-0.14, 0.14].map((lz) => (
              <mesh key={`${lx}-${lz}`} position={[lx, 0.03, lz]}>
                <cylinderGeometry args={[0.01, 0.01, 0.06, 8]} />
                <meshStandardMaterial color="#b48a4e" metalness={0.85} roughness={0.25} />
              </mesh>
            ))
          )}
          {/* Brass Drawer Pull */}
          <mesh position={[0, 0.33, 0.198]}>
            <boxGeometry args={[0.12, 0.012, 0.014]} />
            <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Designer Ceramic Mini Table Lamp */}
          <mesh position={[0, 0.52, -0.02]} castShadow>
            <cylinderGeometry args={[0.045, 0.065, 0.12, 16]} />
            <meshStandardMaterial color="#d6cfc2" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.65, -0.02]} castShadow>
            <cylinderGeometry args={[0.085, 0.115, 0.15, 18]} />
            <meshStandardMaterial
              color={isWarmGlowActive ? '#fff4d6' : '#f3eee4'}
              emissive={lampEmissive}
              emissiveIntensity={lampEmissiveIntensity}
              toneMapped={!isWarmGlowActive}
              roughness={0.35}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// 6. Standalone Nightstand with Warm Glowing Mini-Lamp
const Nightstand: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    <RoundedBox args={[0.5, 0.46, 0.4]} radius={0.02} smoothness={2} position={[0, 0.26, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.5} />
    </RoundedBox>
    <mesh position={[0, 0.36, 0.21]} castShadow>
      <boxGeometry args={[0.14, 0.014, 0.015]} />
      <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
    </mesh>
    <mesh position={[0, 0.18, 0.21]} castShadow>
      <boxGeometry args={[0.14, 0.014, 0.015]} />
      <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
    </mesh>
    <mesh position={[0, 0.55, 0]} castShadow>
      <cylinderGeometry args={[0.04, 0.06, 0.12, 16]} />
      <meshStandardMaterial color="#b48a4e" metalness={0.8} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0.67, 0]} castShadow>
      <cylinderGeometry args={[0.09, 0.12, 0.16, 18]} />
      <meshStandardMaterial
        color={isWarmGlowActive ? '#fff4d6' : '#fef3c7'}
        emissive={isWarmGlowActive ? '#ffd27d' : '#000000'}
        emissiveIntensity={isWarmGlowActive ? 1.55 : 0}
        toneMapped={!isWarmGlowActive}
        roughness={0.3}
      />
    </mesh>
  </group>
);

// 7. Wardrobe Closet
const Wardrobe: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.8, 2.3, 0.6]} radius={0.015} smoothness={2} position={[0, 1.15, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.5} />
    </RoundedBox>
    {[-0.55, 0, 0.55].map((x, i) => (
      <mesh key={i} position={[x + 0.22, 1.15, 0.308]} castShadow>
        <boxGeometry args={[0.018, 0.65, 0.018]} />
        <meshStandardMaterial color="#b48a4e" metalness={0.82} roughness={0.25} />
      </mesh>
    ))}
  </group>
);

// =========================================================================
// 8. Luxury Dining Table & 4 Curved Designer Chairs + Sculptural Vase
// =========================================================================
const DiningSet: React.FC<{ color: string }> = ({ color }) => {
  const tableTopColor = color === '#92400e' ? '#dfd6c7' : color; // Travertine or custom walnut
  return (
    <group>
      {/* Beveled Rounded Travertine / Walnut Tabletop */}
      <RoundedBox args={[1.66, 0.055, 0.98]} radius={0.026} smoothness={3} position={[0, 0.74, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={tableTopColor} roughness={0.38} metalness={0.04} />
      </RoundedBox>

      {/* Dual Sculptural Architectural Pedestal Legs */}
      <mesh position={[-0.48, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.14, 0.72, 18]} />
        <meshStandardMaterial color="#593b23" roughness={0.52} />
      </mesh>
      <mesh position={[0.48, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.11, 0.14, 0.72, 18]} />
        <meshStandardMaterial color="#593b23" roughness={0.52} />
      </mesh>
      {/* Slim Matte Bronze Lower Stretcher */}
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[0.96, 0.03, 0.05]} />
        <meshStandardMaterial color="#3b2616" roughness={0.5} />
      </mesh>

      {/* Centerpiece Ceramic Tray & Sculptural Vase with Botanical Stems */}
      <group position={[0, 0.77, 0]}>
        <mesh position={[0, 0.008, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.15, 0.015, 20]} />
          <meshStandardMaterial color="#cabda9" roughness={0.5} />
        </mesh>
        {/* Sculptural Ceramic Vase */}
        <mesh position={[0, 0.11, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.075, 0.2, 18]} />
          <meshStandardMaterial color="#f5f0e8" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.04, 0.05, 16]} />
          <meshStandardMaterial color="#f5f0e8" roughness={0.45} />
        </mesh>
        {/* Minimalist Olive / Eucalyptus Stems */}
        {[
          [-0.03, 0.33, 0.02, 0.2, -0.22],
          [0.04, 0.35, -0.02, -0.18, 0.25],
          [0, 0.37, 0, 0.06, 0.05],
        ].map(([sx, sy, sz, rx, rz], idx) => (
          <mesh key={`stem-${idx}`} position={[sx, sy, sz]} rotation={[rx, idx * 1.1, rz]} castShadow>
            <cylinderGeometry args={[0.018, 0.005, 0.22, 6]} />
            <meshStandardMaterial color="#5c7056" roughness={0.6} />
          </mesh>
        ))}
      </group>

      {/* 4 Sleek Curved Modern Designer Chairs */}
      {[
        [-0.45, -0.66, 0],
        [0.45, -0.66, 0],
        [-0.45, 0.66, Math.PI],
        [0.45, 0.66, Math.PI],
      ].map(([cx, cz, rotY], i) => (
        <group key={i} position={[cx, 0, cz]} rotation={[0, rotY, 0]}>
          {/* Rounded Upholstered Seat Cushion */}
          <RoundedBox args={[0.44, 0.065, 0.43]} radius={0.03} smoothness={3} position={[0, 0.46, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#e5ded2" roughness={0.9} />
          </RoundedBox>
          {/* Curved Wraparound Wood/Upholstered Backrest */}
          <mesh position={[0, 0.69, -0.02]} rotation={[0, Math.PI * 0.65, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.23, 0.23, 0.2, 20, 1, true, 0, Math.PI * 0.7]} />
            <meshStandardMaterial color="#6b4b32" roughness={0.5} side={2} />
          </mesh>
          {/* Two Sleek Backrest Support Posts */}
          <mesh position={[-0.16, 0.56, -0.16]} rotation={[-0.1, 0, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0.16, 0.56, -0.16]} rotation={[-0.1, 0, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 8]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          {/* 4 Tapered Matte Black Steel Legs */}
          {[
            [-0.17, -0.17],
            [0.17, -0.17],
            [-0.17, 0.17],
            [0.17, 0.17],
          ].map(([lx, lz], j) => (
            <mesh key={j} position={[lx, 0.22, lz]} castShadow>
              <cylinderGeometry args={[0.013, 0.009, 0.44, 8]} />
              <meshStandardMaterial color="#18181b" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

// =========================================================================
// 9. Luxury Modern Kitchen Ensemble: Handleless Upper & Lower Cabinets,
//    Marble Backsplash, Under-Cabinet 3000K LED Strip, Sink & Gooseneck Faucet
// =========================================================================
const KitchenEnsemble: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => {
  const cabinetColor = color === '#0f172a' ? '#3a3d42' : color;
  return (
    <group>
      {/* Recessed Dark Shadow Toe-Kick Plinth */}
      <mesh position={[0, 0.05, -0.02]} receiveShadow>
        <boxGeometry args={[1.82, 0.1, 0.66]} />
        <meshStandardMaterial color="#14161a" roughness={0.85} />
      </mesh>

      {/* Handleless Matte Lower Base Cabinets */}
      <RoundedBox args={[1.86, 0.78, 0.74]} radius={0.012} smoothness={2} position={[0, 0.49, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={cabinetColor} roughness={0.62} metalness={0.06} />
      </RoundedBox>

      {/* Minimalist Handleless Door Reveal Seams */}
      {[-0.46, 0, 0.46].map((sx, idx) => (
        <mesh key={`seam-${idx}`} position={[sx, 0.49, 0.372]}>
          <boxGeometry args={[0.008, 0.74, 0.004]} />
          <meshStandardMaterial color="#111318" roughness={0.9} />
        </mesh>
      ))}

      {/* Waterfall Honed White Quartz Countertop */}
      <RoundedBox args={[1.92, 0.048, 0.8]} radius={0.01} smoothness={2} position={[0, 0.9, 0.01]} castShadow receiveShadow>
        <meshStandardMaterial color="#f5f3ef" roughness={0.22} metalness={0.06} />
      </RoundedBox>

      {/* Recessed Stainless Steel Sink Basin */}
      <mesh position={[-0.36, 0.926, 0.02]} receiveShadow>
        <boxGeometry args={[0.56, 0.01, 0.42]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.25} />
      </mesh>
      <mesh position={[-0.36, 0.929, 0.02]}>
        <boxGeometry args={[0.5, 0.008, 0.36]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Brushed Brass / Chrome Gooseneck Kitchen Faucet */}
      <group position={[-0.36, 0.93, -0.22]}>
        <mesh position={[0, 0.13, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.018, 0.26, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.14} />
        </mesh>
        <mesh position={[0, 0.26, 0.065]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.065, 0.012, 10, 18, Math.PI]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.14} />
        </mesh>
        {/* Mixer Lever */}
        <mesh position={[0.04, 0.05, 0.01]} rotation={[0, 0, -0.3]}>
          <cylinderGeometry args={[0.006, 0.006, 0.07, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.15} />
        </mesh>
      </group>

      {/* Sleek Flush Induction Cooktop on Right Counter */}
      <mesh position={[0.42, 0.926, 0.02]}>
        <boxGeometry args={[0.58, 0.008, 0.46]} />
        <meshStandardMaterial color="#0b0f17" roughness={0.08} metalness={0.25} />
      </mesh>

      {/* Honed Marble Backsplash Panel */}
      <mesh position={[0, 1.25, -0.355]} receiveShadow castShadow>
        <boxGeometry args={[1.9, 0.66, 0.028]} />
        <meshStandardMaterial color="#ebe6de" roughness={0.28} metalness={0.05} />
      </mesh>

      {/* Handleless Matte Upper Wall Cabinets */}
      <RoundedBox args={[1.9, 0.72, 0.36]} radius={0.012} smoothness={2} position={[0, 1.94, -0.19]} castShadow receiveShadow>
        <meshStandardMaterial color="#e8e2d8" roughness={0.58} metalness={0.04} />
      </RoundedBox>

      {/* Upper Cabinet Reveal Seams */}
      {[-0.47, 0, 0.47].map((sx, idx) => (
        <mesh key={`useam-${idx}`} position={[sx, 1.94, -0.008]}>
          <boxGeometry args={[0.007, 0.68, 0.004]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
        </mesh>
      ))}

      {/* Under-Cabinet Recessed Warm 3000K LED Strip (Triggers Selective Bloom) */}
      <mesh position={[0, 1.572, -0.26]}>
        <boxGeometry args={[1.82, 0.016, 0.024]} />
        <meshStandardMaterial
          color={isWarmGlowActive ? '#fff4d6' : '#e2e8f0'}
          emissive={isWarmGlowActive ? '#ffd27d' : '#000000'}
          emissiveIntensity={isWarmGlowActive ? 1.65 : 0}
          toneMapped={!isWarmGlowActive}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
};

// 10. Floor-to-Ceiling Curtains with Mounting Rod
const CurtainsPleated: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <mesh position={[0, 2.58, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.015, 0.015, 1.9, 16]} />
      <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
    </mesh>
    {[-0.8, -0.72, -0.64, -0.56].map((x, i) => (
      <mesh key={`left-${i}`} position={[x, 1.3, (i % 2) * 0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 2.55, 0.04]} />
        <meshStandardMaterial color={color} roughness={0.88} />
      </mesh>
    ))}
    {[0.56, 0.64, 0.72, 0.8].map((x, i) => (
      <mesh key={`right-${i}`} position={[x, 1.3, (i % 2) * 0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.1, 2.55, 0.04]} />
        <meshStandardMaterial color={color} roughness={0.88} />
      </mesh>
    ))}
  </group>
);

// 11. Arc Floor Lamp with Warm Bloom Bulb
const FloorLamp: React.FC<{ color: string; isWarmGlowActive: boolean }> = ({
  color,
  isWarmGlowActive,
}) => (
  <group>
    <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.18, 0.18, 0.06, 24]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
    </mesh>
    <mesh position={[0, 0.85, 0]} castShadow>
      <cylinderGeometry args={[0.012, 0.012, 1.6, 12]} />
      <meshStandardMaterial color={color} metalness={0.85} roughness={0.25} />
    </mesh>
    <mesh position={[0.2, 1.68, 0]} rotation={[0, 0, -0.2]} castShadow>
      <boxGeometry args={[0.42, 0.015, 0.015]} />
      <meshStandardMaterial color={color} metalness={0.85} roughness={0.25} />
    </mesh>
    <mesh position={[0.38, 1.55, 0]} castShadow>
      <sphereGeometry args={[0.12, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color={color} metalness={0.8} roughness={0.3} side={2} />
    </mesh>
    {/* Warm Diffuser Bulb Inside Dome */}
    <mesh position={[0.38, 1.53, 0]}>
      <sphereGeometry args={[0.045, 12, 12]} />
      <meshStandardMaterial
        color="#fff6db"
        emissive={isWarmGlowActive ? '#ffd27d' : '#000000'}
        emissiveIntensity={isWarmGlowActive ? 1.7 : 0}
        toneMapped={!isWarmGlowActive}
      />
    </mesh>
  </group>
);

// 12. Potted Plant (Monstera in Fluted Terracotta Ceramic Pot)
const PottedPlant: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.2, 0.15, 0.44, 20]} />
      <meshStandardMaterial color="#c27156" roughness={0.7} />
    </mesh>
    <mesh position={[0, 0.43, 0]}>
      <cylinderGeometry args={[0.19, 0.19, 0.02, 16]} />
      <meshStandardMaterial color="#1c1917" roughness={0.9} />
    </mesh>
    {[
      [0.15, 0.65, 0, 0.4, 0.3],
      [-0.15, 0.72, 0.1, -0.5, 0.2],
      [0.05, 0.8, -0.15, 0.2, -0.4],
      [-0.1, 0.9, -0.05, -0.3, -0.2],
      [0, 1.0, 0.05, 0.1, 0.1],
    ].map(([lx, ly, lz, rx, rz], i) => (
      <mesh
        key={i}
        position={[lx, ly, lz]}
        rotation={[rx, (i * Math.PI) / 2.5, rz]}
        castShadow
      >
        <boxGeometry args={[0.25, 0.005, 0.32]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
    ))}
  </group>
);

// 13. Study Desk & Ergonomic Chair
const StudyDesk: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.4, 0.04, 0.7]} radius={0.015} smoothness={2} position={[0, 0.73, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.5} />
    </RoundedBox>
    {[
      [-0.65, 0.35, -0.3],
      [-0.65, 0.35, 0.3],
      [0.65, 0.35, -0.3],
      [0.65, 0.35, 0.3],
    ].map(([lx, ly, lz], i) => (
      <mesh key={i} position={[lx, ly, lz]} castShadow>
        <boxGeometry args={[0.04, 0.7, 0.04]} />
        <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
      </mesh>
    ))}
    <mesh position={[0.45, 0.42, 0]} castShadow receiveShadow>
      <boxGeometry args={[0.36, 0.58, 0.6]} />
      <meshStandardMaterial color="#334155" roughness={0.6} />
    </mesh>
    <mesh position={[-0.15, 0.76, 0]} castShadow>
      <boxGeometry args={[0.32, 0.015, 0.24]} />
      <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
    </mesh>
    <mesh position={[-0.15, 0.86, -0.11]} rotation={[-0.3, 0, 0]} castShadow>
      <boxGeometry args={[0.32, 0.2, 0.01]} />
      <meshStandardMaterial color="#0f172a" roughness={0.3} />
    </mesh>
    <group position={[-0.15, 0, 0.6]}>
      <RoundedBox args={[0.48, 0.08, 0.46]} radius={0.03} smoothness={2} position={[0, 0.45, 0]} castShadow>
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[0.44, 0.52, 0.06]} radius={0.025} smoothness={2} position={[0, 0.75, 0.2]} castShadow>
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.42]} />
        <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  </group>
);

// 14. Freestanding Modern Oval Bathtub
const Bathtub: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[1.7, 0.6, 0.8]} radius={0.18} smoothness={3} position={[0, 0.3, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color || '#f8fafc'} roughness={0.2} metalness={0.05} />
    </RoundedBox>
    <mesh position={[0, 0.48, 0]}>
      <boxGeometry args={[1.45, 0.02, 0.58]} />
      <meshStandardMaterial color="#38bdf8" roughness={0.1} transparent opacity={0.55} />
    </mesh>
    <mesh position={[0.78, 0.55, 0]} castShadow>
      <cylinderGeometry args={[0.02, 0.02, 0.75]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.1} />
    </mesh>
    <mesh position={[0.72, 0.9, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.018, 0.018, 0.16]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.1} />
    </mesh>
  </group>
);

// 15. Wall-Hung Modern Toilet
const Toilet: React.FC<{ color: string }> = ({ color }) => (
  <group>
    <RoundedBox args={[0.38, 0.34, 0.54]} radius={0.08} smoothness={3} position={[0, 0.36, 0.15]} castShadow receiveShadow>
      <meshStandardMaterial color={color || '#ffffff'} roughness={0.15} metalness={0.05} />
    </RoundedBox>
    <RoundedBox args={[0.36, 0.03, 0.5]} radius={0.012} smoothness={2} position={[0, 0.54, 0.15]} castShadow>
      <meshStandardMaterial color="#f1f5f9" roughness={0.2} />
    </RoundedBox>
    <mesh position={[0, 0.82, -0.1]} castShadow>
      <boxGeometry args={[0.22, 0.14, 0.02]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.2} />
    </mesh>
    <mesh position={[-0.04, 0.82, -0.09]}>
      <circleGeometry args={[0.03, 16]} />
      <meshStandardMaterial color="#64748b" metalness={0.8} />
    </mesh>
    <mesh position={[0.04, 0.82, -0.09]}>
      <circleGeometry args={[0.02, 16]} />
      <meshStandardMaterial color="#64748b" metalness={0.8} />
    </mesh>
  </group>
);

// 16. Gallery Framed Abstract Wall Art (Hangs at eye-level y=1.55m)
const FramedWallArt: React.FC<{ color: string }> = ({ color }) => (
  <group position={[0, 1.55, 0]}>
    {/* Outer Slim Walnut & Brass Gallery Frame */}
    <RoundedBox args={[1.04, 0.88, 0.045]} radius={0.01} smoothness={2} castShadow receiveShadow>
      <meshStandardMaterial color="#4a311c" roughness={0.45} metalness={0.08} />
    </RoundedBox>
    {/* Inner Linen Mat Board */}
    <mesh position={[0, 0, 0.024]}>
      <boxGeometry args={[0.94, 0.78, 0.008]} />
      <meshStandardMaterial color="#f5f0e8" roughness={0.88} />
    </mesh>
    {/* Minimalist Textured Abstract Canvas Composition */}
    <mesh position={[0, 0, 0.029]}>
      <boxGeometry args={[0.78, 0.62, 0.006]} />
      <meshStandardMaterial color={color || '#d6c7b2'} roughness={0.9} />
    </mesh>
    {/* Sculptural Terracotta Arch Relief */}
    <mesh position={[-0.12, -0.06, 0.034]}>
      <cylinderGeometry args={[0.16, 0.16, 0.006, 20]} />
      <meshStandardMaterial color="#b96b4d" roughness={0.85} />
    </mesh>
    {/* Deep Charcoal Accent Circle */}
    <mesh position={[0.16, 0.1, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.11, 0.11, 0.006, 20]} />
      <meshStandardMaterial color="#27272a" roughness={0.75} />
    </mesh>
    {/* Thin Brushed Gold Accent Line */}
    <mesh position={[0.04, -0.16, 0.036]}>
      <boxGeometry args={[0.42, 0.012, 0.004]} />
      <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
    </mesh>
  </group>
);
