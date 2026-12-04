import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getCoffeeBarSignTexture, getWoodTexture } from "../textures/proceduralTextures";

interface CoffeeBarProps {
  position: Vec3;
  rotationY: number;
}

const SHELF_MUG_COLORS = ["#F59E0B", "#3B82F6", "#EC4899", "#22C55E", "#F97316", "#E2E8F0"] as const;
const STOOL_X_OFFSETS = [-0.46, 0, 0.46] as const;

export function CoffeeBar({ position, rotationY }: CoffeeBarProps) {
  const woodTexture = useMemo(() => getWoodTexture("#B67D4B"), []);
  const signTexture = useMemo(() => getCoffeeBarSignTexture(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Silver mini-fridge on the left */}
      <RoundedBox args={[0.62, 1.38, 0.62]} radius={0.03} position={[-1.18, 0.69, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#94A3B8" metalness={0.55} roughness={0.35} />
      </RoundedBox>
      <mesh position={[-0.92, 0.85, 0.32]}>
        <boxGeometry args={[0.025, 0.24, 0.03]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.25} />
      </mesh>

      {/* White/cream pantry cabinet base */}
      <RoundedBox args={[1.65, 0.84, 0.62]} radius={0.025} position={[0.05, 0.42, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#E2E8F0" roughness={0.62} metalness={0.05} />
      </RoundedBox>

      {/* Wood countertop */}
      <RoundedBox args={[1.7, 0.06, 0.68]} radius={0.02} position={[0.05, 0.87, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.55} />
      </RoundedBox>

      {/* Sink basin + faucet */}
      <mesh position={[-0.36, 0.905, -0.04]}>
        <boxGeometry args={[0.42, 0.02, 0.32]} />
        <meshStandardMaterial color="#64748B" metalness={0.65} roughness={0.28} />
      </mesh>
      <mesh position={[-0.36, 1.03, -0.18]}>
        <cylinderGeometry args={[0.014, 0.014, 0.24, 8]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Espresso machine */}
      <group position={[0.46, 0.9, -0.06]}>
        <RoundedBox args={[0.38, 0.36, 0.32]} radius={0.02} position={[0, 0.18, 0]} castShadow>
          <meshStandardMaterial color="#1E293B" metalness={0.6} roughness={0.32} />
        </RoundedBox>
        <mesh position={[0, 0.06, 0.17]}>
          <boxGeometry args={[0.26, 0.04, 0.08]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[0.1, 0.28, 0.165]}>
          <sphereGeometry args={[0.016, 8, 8]} />
          <meshStandardMaterial color="#5BD68A" emissive="#5BD68A" emissiveIntensity={1.4} />
        </mesh>
      </group>

      {/* Floating wooden shelf + colorful mugs */}
      <mesh position={[0.05, 1.56, -0.18]} castShadow>
        <boxGeometry args={[1.5, 0.045, 0.22]} />
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.58} />
      </mesh>
      {SHELF_MUG_COLORS.map((mugColor, idx) => (
        <mesh key={mugColor} position={[-0.52 + idx * 0.22, 1.63, -0.16]} castShadow>
          <cylinderGeometry args={[0.038, 0.032, 0.09, 10]} />
          <meshStandardMaterial color={mugColor} roughness={0.35} />
        </mesh>
      ))}

      {/* "COFFEE BAR" warm neon wall sign with dark backing frame */}
      <group position={[0.05, 1.98, -0.27]}>
        <mesh>
          <boxGeometry args={[1.28, 0.4, 0.04]} />
          <meshStandardMaterial color="#090E17" roughness={0.45} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.023]}>
          <planeGeometry args={[1.22, 0.36]} />
          <meshStandardMaterial
            map={signTexture}
            emissiveMap={signTexture}
            emissive="#FFFFFF"
            emissiveIntensity={1.45}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Breakfast / Bar Island in front */}
      <group position={[0.15, 0, 1.18]}>
        <RoundedBox args={[1.55, 0.88, 0.56]} radius={0.025} position={[0, 0.44, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#473325" roughness={0.72} />
        </RoundedBox>
        <RoundedBox args={[1.64, 0.06, 0.64]} radius={0.02} position={[0, 0.9, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
        </RoundedBox>

        {/* 3 Bar stools */}
        {STOOL_X_OFFSETS.map((sx) => (
          <group key={sx} position={[sx, 0, 0.46]}>
            <mesh position={[0, 0.3, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
              <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.025, 12]} />
              <meshStandardMaterial color="#1E293B" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.61, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.14, 0.05, 12]} />
              <meshStandardMaterial color="#94A3B8" roughness={0.45} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
