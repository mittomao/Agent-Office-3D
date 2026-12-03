import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getFabricTexture, getWoodTexture } from "../textures/proceduralTextures";

interface PoolTableProps {
  position: Vec3;
  rotationY: number;
}

const LEG_POSITIONS: readonly Vec3[] = [
  [-0.92, 0.32, -0.46],
  [0.92, 0.32, -0.46],
  [-0.92, 0.32, 0.46],
  [0.92, 0.32, 0.46],
];

const POCKET_POSITIONS: readonly Vec3[] = [
  [-0.96, 0.725, -0.48],
  [0, 0.725, -0.5],
  [0.96, 0.725, -0.48],
  [-0.96, 0.725, 0.48],
  [0, 0.725, 0.5],
  [0.96, 0.725, 0.48],
];

const RACK_BALLS: readonly { x: number; z: number; color: string }[] = [
  { x: 0.42, z: 0, color: "#F59E0B" },
  { x: 0.49, z: -0.04, color: "#4C8DF6" },
  { x: 0.49, z: 0.04, color: "#EF4444" },
  { x: 0.56, z: -0.08, color: "#8B5CF6" },
  { x: 0.56, z: 0, color: "#111827" },
  { x: 0.56, z: 0.08, color: "#5BD68A" },
];

export function PoolTable({ position, rotationY }: PoolTableProps) {
  const woodTexture = useMemo(() => getWoodTexture("#5A4332"), []);
  const feltTexture = useMemo(() => getFabricTexture("#2B6A52"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Legs */}
      {LEG_POSITIONS.map((pos, idx) => (
        <mesh key={idx} position={pos} castShadow>
          <boxGeometry args={[0.12, 0.64, 0.12]} />
          <meshStandardMaterial color="#181F2A" roughness={0.6} metalness={0.2} />
        </mesh>
      ))}

      {/* Wooden table body & rails */}
      <RoundedBox args={[2.2, 0.16, 1.24]} radius={0.03} position={[0, 0.66, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.55} />
      </RoundedBox>

      {/* Green felt playing surface */}
      <mesh position={[0, 0.742, 0]} receiveShadow>
        <boxGeometry args={[1.98, 0.02, 1.02]} />
        <meshStandardMaterial map={feltTexture} color="#FFFFFF" roughness={0.9} />
      </mesh>

      {/* 6 pockets */}
      {POCKET_POSITIONS.map((pos, idx) => (
        <mesh key={idx} position={[pos[0], 0.748, pos[2]]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 12]} />
          <meshStandardMaterial color="#0A0D12" roughness={0.9} />
        </mesh>
      ))}

      {/* Cue ball */}
      <mesh position={[-0.55, 0.775, 0.05]} castShadow>
        <sphereGeometry args={[0.028, 12, 12]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.2} />
      </mesh>

      {/* Racked billiard balls */}
      {RACK_BALLS.map((ball, idx) => (
        <mesh key={idx} position={[ball.x, 0.775, ball.z]} castShadow>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color={ball.color} roughness={0.25} />
        </mesh>
      ))}

      {/* Two cue sticks resting on the table rim */}
      <mesh position={[-0.1, 0.765, 0.56]} rotation={[0, 0.04, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.01, 0.016, 1.3, 8]} />
        <meshStandardMaterial color="#C8A27A" roughness={0.5} />
      </mesh>
      <mesh position={[0.1, 0.765, -0.56]} rotation={[0, -0.03, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.01, 0.016, 1.3, 8]} />
        <meshStandardMaterial color="#B58963" roughness={0.5} />
      </mesh>
    </group>
  );
}
