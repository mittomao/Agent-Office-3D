import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getMonitorScreenTexture } from "../textures/proceduralTextures";

interface MonitorProps {
  position: Vec3;
  rotationY?: number;
  screenColor: string;
  roleLabel?: string;
}

export function Monitor({ position, rotationY = 0, screenColor, roleLabel }: MonitorProps) {
  const screenTexture = useMemo(
    () => getMonitorScreenTexture(screenColor, roleLabel),
    [screenColor, roleLabel],
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Stand base */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.28, 0.03, 0.18]} />
        <meshStandardMaterial color="#151A22" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Stand neck */}
      <mesh position={[0, 0.15, -0.04]}>
        <boxGeometry args={[0.06, 0.24, 0.05]} />
        <meshStandardMaterial color="#151A22" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Monitor bezel */}
      <mesh position={[0, 0.37, 0]} castShadow>
        <boxGeometry args={[1.08, 0.56, 0.04]} />
        <meshStandardMaterial color="#11161E" roughness={0.45} metalness={0.3} />
      </mesh>
      {/* Glowing emissive code screen */}
      <mesh position={[0, 0.37, 0.023]}>
        <planeGeometry args={[1.02, 0.5]} />
        <meshStandardMaterial
          map={screenTexture}
          emissiveMap={screenTexture}
          emissive="#FFFFFF"
          emissiveIntensity={1.55}
          roughness={0.22}
        />
      </mesh>
    </group>
  );
}
