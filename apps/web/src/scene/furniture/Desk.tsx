import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getFabricTexture, getWoodTexture } from "../textures/proceduralTextures";
import { Monitor } from "./Monitor";
import { RoleSignPost } from "./RoleSignPost";

interface DeskProps {
  position: Vec3;
  rotationY: number;
  screenColor: string;
  roleLabel?: string;
}

export function Desk({ position, rotationY, screenColor, roleLabel }: DeskProps) {
  const woodTexture = useMemo(() => getWoodTexture("#8B6F56"), []);
  const dividerTexture = useMemo(() => getFabricTexture("#252E3D"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Desktop with wood grain */}
      <RoundedBox args={[1.8, 0.07, 0.9]} radius={0.02} position={[0, 0.74, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.62} metalness={0.04} />
      </RoundedBox>

      {/* Low acoustic privacy divider along back edge */}
      <RoundedBox args={[1.78, 0.42, 0.05]} radius={0.015} position={[0, 0.98, -0.42]} castShadow>
        <meshStandardMaterial map={dividerTexture} color="#FFFFFF" roughness={0.85} />
      </RoundedBox>

      {/* Left leg frame */}
      <mesh position={[-0.82, 0.36, 0]} castShadow>
        <boxGeometry args={[0.06, 0.72, 0.8]} />
        <meshStandardMaterial color="#161B24" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Right drawer pedestal + handles */}
      <mesh position={[0.64, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.7, 0.78]} />
        <meshStandardMaterial color="#1E2531" roughness={0.68} metalness={0.15} />
      </mesh>
      {[0.2, 0.45].map((yPos) => (
        <mesh key={yPos} position={[0.64, yPos, 0.4]}>
          <boxGeometry args={[0.16, 0.022, 0.025]} />
          <meshStandardMaterial color="#64748B" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}

      {/* Desk mat */}
      <mesh position={[0.02, 0.778, 0.22]}>
        <boxGeometry args={[0.82, 0.008, 0.32]} />
        <meshStandardMaterial color="#151C26" roughness={0.85} />
      </mesh>

      {/* Keyboard */}
      <mesh position={[-0.1, 0.79, 0.22]}>
        <boxGeometry args={[0.44, 0.02, 0.15]} />
        <meshStandardMaterial color="#1C2432" roughness={0.55} />
      </mesh>

      {/* Mouse */}
      <mesh position={[0.24, 0.79, 0.22]}>
        <boxGeometry args={[0.065, 0.02, 0.1]} />
        <meshStandardMaterial color="#253042" roughness={0.45} />
      </mesh>

      {/* Coffee mug */}
      <mesh position={[0.52, 0.82, 0.14]} castShadow>
        <cylinderGeometry args={[0.038, 0.034, 0.09, 10]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.35} />
      </mesh>

      {/* Glowing monitor */}
      <Monitor position={[-0.08, 0.775, -0.18]} screenColor={screenColor} />

      {/* Hanging neon role signpost */}
      {roleLabel && (
        <RoleSignPost position={[-0.84, 0.775, -0.35]} label={roleLabel} color={screenColor} />
      )}
    </group>
  );
}
