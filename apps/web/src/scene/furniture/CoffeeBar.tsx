import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getWoodTexture } from "../textures/proceduralTextures";

interface CoffeeBarProps {
  position: Vec3;
  rotationY: number;
}

export function CoffeeBar({ position, rotationY }: CoffeeBarProps) {
  const woodTexture = useMemo(() => getWoodTexture("#7C6350"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Cabinet base */}
      <RoundedBox args={[1.4, 0.84, 0.62]} radius={0.025} position={[0, 0.42, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1E2531" roughness={0.7} metalness={0.12} />
      </RoundedBox>

      {/* Wood countertop */}
      <RoundedBox args={[1.46, 0.06, 0.68]} radius={0.02} position={[0, 0.87, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.58} />
      </RoundedBox>

      {/* Espresso machine */}
      <group position={[-0.32, 0.9, -0.06]}>
        <RoundedBox args={[0.38, 0.36, 0.32]} radius={0.02} position={[0, 0.18, 0]} castShadow>
          <meshStandardMaterial color="#2D3748" metalness={0.6} roughness={0.32} />
        </RoundedBox>
        <mesh position={[0, 0.06, 0.17]}>
          <boxGeometry args={[0.26, 0.04, 0.08]} />
          <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0.1, 0.28, 0.165]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <meshStandardMaterial color="#5BD68A" emissive="#5BD68A" emissiveIntensity={1.2} />
        </mesh>
      </group>

      {/* Water dispenser / carafe */}
      <mesh position={[0.42, 1.06, -0.06]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.32, 12]} />
        <meshStandardMaterial color="#93C5FD" transparent opacity={0.65} roughness={0.15} />
      </mesh>
      <mesh position={[0.42, 0.91, -0.06]}>
        <cylinderGeometry args={[0.12, 0.12, 0.04, 12]} />
        <meshStandardMaterial color="#1A212C" metalness={0.5} />
      </mesh>

      {/* Stacked cups */}
      {[0.08, 0.2].map((xPos, idx) => (
        <mesh key={idx} position={[xPos, 0.945, 0.12]} castShadow>
          <cylinderGeometry args={[0.036, 0.03, 0.09, 10]} />
          <meshStandardMaterial color={idx === 0 ? "#E2E8F0" : "#F08A5D"} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}
