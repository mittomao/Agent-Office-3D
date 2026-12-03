import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getWoodTexture } from "../textures/proceduralTextures";

interface FilingCabinetProps {
  position: Vec3;
  rotationY: number;
}

export function FilingCabinet({ position, rotationY }: FilingCabinetProps) {
  const woodTexture = useMemo(() => getWoodTexture("#7C6350"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Cabinet body */}
      <RoundedBox args={[1.05, 0.82, 0.5]} radius={0.025} position={[0, 0.41, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1E2531" roughness={0.62} metalness={0.2} />
      </RoundedBox>

      {/* Warm wood top */}
      <RoundedBox args={[1.1, 0.05, 0.54]} radius={0.02} position={[0, 0.84, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.55} />
      </RoundedBox>

      {/* 3 drawer fronts + brass handles */}
      {[0.18, 0.42, 0.66].map((yPos) => (
        <group key={yPos} position={[0, yPos, 0.252]}>
          <RoundedBox args={[0.92, 0.19, 0.02]} radius={0.008}>
            <meshStandardMaterial color="#273142" roughness={0.55} />
          </RoundedBox>
          <mesh position={[0, 0, 0.018]}>
            <boxGeometry args={[0.22, 0.024, 0.018]} />
            <meshStandardMaterial color="#F59E0B" metalness={0.7} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Golden trophy award on top */}
      <group position={[-0.26, 0.865, 0]}>
        <mesh position={[0, 0.025, 0]} castShadow>
          <boxGeometry args={[0.1, 0.05, 0.1]} />
          <meshStandardMaterial color="#11161F" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.09, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.03, 0.08, 10]} />
          <meshStandardMaterial color="#F59E0B" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.025, 0.09, 12]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>

      {/* Stacked folders on top */}
      <RoundedBox args={[0.26, 0.04, 0.32]} radius={0.006} position={[0.22, 0.885, 0]} castShadow>
        <meshStandardMaterial color="#4C8DF6" roughness={0.65} />
      </RoundedBox>
      <RoundedBox args={[0.24, 0.035, 0.3]} radius={0.006} position={[0.23, 0.922, 0.01]} rotation={[0, 0.12, 0]} castShadow>
        <meshStandardMaterial color="#E2E8F0" roughness={0.7} />
      </RoundedBox>
    </group>
  );
}
