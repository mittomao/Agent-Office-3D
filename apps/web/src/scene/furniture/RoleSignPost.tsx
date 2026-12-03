import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getRoleSignTexture } from "../textures/proceduralTextures";

interface RoleSignPostProps {
  position: Vec3;
  label: string;
  color: string;
}

export function RoleSignPost({ position, label, color }: RoleSignPostProps) {
  const signTexture = useMemo(() => getRoleSignTexture(label, color), [label, color]);

  return (
    <group position={position} name={`role-sign-${label.toLowerCase()}`}>
      {/* Base plate */}
      <mesh position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.065, 0.08, 0.03, 12]} />
        <meshStandardMaterial color="#182232" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Vertical L-bracket post */}
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[0.05, 1.38, 0.05]} />
        <meshStandardMaterial color="#1B2A42" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Top horizontal arm */}
      <mesh position={[0.56, 1.37, 0]} castShadow>
        <boxGeometry args={[1.16, 0.05, 0.05]} />
        <meshStandardMaterial color="#1B2A42" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Side brace struts */}
      <mesh position={[0.09, 1.18, 0]}>
        <boxGeometry args={[0.16, 0.025, 0.025]} />
        <meshStandardMaterial color="#1B2A42" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0.09, 0.96, 0]}>
        <boxGeometry args={[0.16, 0.025, 0.025]} />
        <meshStandardMaterial color="#1B2A42" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Hanging chains / rods */}
      <mesh position={[0.34, 1.29, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 0.14, 6]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0.88, 1.29, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 0.14, 6]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Hanging neon signboard (larger & sharper for isometric readability) */}
      <group position={[0.61, 1.02, 0]}>
        <RoundedBox args={[0.96, 0.42, 0.045]} radius={0.035} castShadow>
          <meshStandardMaterial color="#090E17" roughness={0.45} metalness={0.25} />
        </RoundedBox>
        {/* Front glowing face */}
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.91, 0.38]} />
          <meshStandardMaterial
            map={signTexture}
            emissiveMap={signTexture}
            emissive="#FFFFFF"
            emissiveIntensity={1.1}
            roughness={0.22}
          />
        </mesh>
        {/* Back glowing face */}
        <mesh position={[0, 0, -0.024]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.91, 0.38]} />
          <meshStandardMaterial
            map={signTexture}
            emissiveMap={signTexture}
            emissive="#FFFFFF"
            emissiveIntensity={1.1}
            roughness={0.22}
          />
        </mesh>
      </group>
    </group>
  );
}
