import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getFabricTexture, getWoodTexture } from "../textures/proceduralTextures";

interface SofaProps {
  position: Vec3;
  rotationY: number;
}

const SOFA_LEG_POSITIONS: readonly Vec3[] = [
  [-0.9, 0.06, -0.34],
  [0.9, 0.06, -0.34],
  [-0.9, 0.06, 0.34],
  [0.9, 0.06, 0.34],
];

export function Sofa({ position, rotationY }: SofaProps) {
  const fabricTexture = useMemo(() => getFabricTexture("#4A8362"), []);
  const woodTexture = useMemo(() => getWoodTexture("#7C6350"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Wooden legs */}
      {SOFA_LEG_POSITIONS.map((pos, idx) => (
        <mesh key={idx} position={pos} castShadow>
          <cylinderGeometry args={[0.032, 0.025, 0.12, 8]} />
          <meshStandardMaterial color="#5A4638" roughness={0.7} />
        </mesh>
      ))}

      {/* Base */}
      <RoundedBox args={[2.1, 0.2, 0.88]} radius={0.04} position={[0, 0.22, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={fabricTexture} color="#DCEEE3" roughness={0.85} />
      </RoundedBox>
      {/* Backrest */}
      <RoundedBox args={[2.1, 0.52, 0.22]} radius={0.05} position={[0, 0.56, -0.33]} castShadow>
        <meshStandardMaterial map={fabricTexture} color="#FFFFFF" roughness={0.85} />
      </RoundedBox>
      {/* Armrests */}
      <RoundedBox args={[0.2, 0.36, 0.88]} radius={0.04} position={[-0.95, 0.44, 0]} castShadow>
        <meshStandardMaterial map={fabricTexture} color="#FFFFFF" roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.2, 0.36, 0.88]} radius={0.04} position={[0.95, 0.44, 0]} castShadow>
        <meshStandardMaterial map={fabricTexture} color="#FFFFFF" roughness={0.85} />
      </RoundedBox>
      {/* Seat cushions */}
      <RoundedBox args={[0.82, 0.14, 0.62]} radius={0.04} position={[-0.43, 0.37, 0.08]} castShadow>
        <meshStandardMaterial map={fabricTexture} color="#F2FBF5" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.82, 0.14, 0.62]} radius={0.04} position={[0.43, 0.37, 0.08]} castShadow>
        <meshStandardMaterial map={fabricTexture} color="#F2FBF5" roughness={0.8} />
      </RoundedBox>

      {/* Accent throw pillows */}
      <RoundedBox
        args={[0.28, 0.26, 0.1]}
        radius={0.03}
        position={[-0.68, 0.54, -0.14]}
        rotation={[-0.25, 0.3, 0.1]}
        castShadow
      >
        <meshStandardMaterial color="#F08A5D" roughness={0.82} />
      </RoundedBox>
      <RoundedBox
        args={[0.28, 0.26, 0.1]}
        radius={0.03}
        position={[0.66, 0.54, -0.14]}
        rotation={[-0.25, -0.25, -0.08]}
        castShadow
      >
        <meshStandardMaterial color="#4C8DF6" roughness={0.82} />
      </RoundedBox>

      {/* Wall sconce above sofa */}
      <group position={[0.45, 2.05, -0.95]}>
        <mesh>
          <cylinderGeometry args={[0.08, 0.14, 0.16, 12]} />
          <meshStandardMaterial color="#1A212C" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <sphereGeometry args={[0.07, 10, 10]} />
          <meshStandardMaterial color="#FFE4B5" emissive="#FFB366" emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* Two framed wall art pieces */}
      <group position={[-0.5, 1.95, -0.96]}>
        <mesh>
          <boxGeometry args={[0.46, 0.54, 0.04]} />
          <meshStandardMaterial color="#11161F" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.38, 0.46]} />
          <meshStandardMaterial color="#3B6B52" roughness={0.8} />
        </mesh>
      </group>
      <group position={[0.05, 1.95, -0.96]}>
        <mesh>
          <boxGeometry args={[0.4, 0.46, 0.04]} />
          <meshStandardMaterial color="#11161F" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.32, 0.38]} />
          <meshStandardMaterial color="#4C8DF6" roughness={0.7} />
        </mesh>
      </group>

      {/* Small coffee table in front of sofa */}
      <group position={[0, 0, 1.3]}>
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.48, 0.48, 0.05, 20]} />
          <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.18, 0]}>
          <cylinderGeometry args={[0.05, 0.12, 0.36, 12]} />
          <meshStandardMaterial color="#161C24" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}
