import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getWoodTexture } from "../textures/proceduralTextures";

interface RoundCollabTableProps {
  position: Vec3;
}

const CHAIR_ANGLES = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2] as const;

export function RoundCollabTable({ position }: RoundCollabTableProps) {
  const woodTexture = useMemo(() => getWoodTexture("#C89460"), []);

  return (
    <group position={position}>
      {/* Round wood tabletop */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.68, 0.68, 0.05, 24]} />
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.55} />
      </mesh>
      {/* Pedestal leg & base */}
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.7, 12]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.32, 0.34, 0.03, 16]} />
        <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* 4 Teal collaboration chairs */}
      {CHAIR_ANGLES.map((angle) => {
        const cx = Math.sin(angle) * 0.92;
        const cz = Math.cos(angle) * 0.92;
        return (
          <group key={angle} position={[cx, 0, cz]} rotation={[0, angle + Math.PI, 0]}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <boxGeometry args={[0.38, 0.05, 0.38]} />
              <meshStandardMaterial color="#0D9488" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.62, -0.17]} castShadow>
              <boxGeometry args={[0.38, 0.36, 0.05]} />
              <meshStandardMaterial color="#0F766E" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.21, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.42, 8]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.015, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.02, 10]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
