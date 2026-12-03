import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getWoodTexture } from "../textures/proceduralTextures";

interface MeetingTableProps {
  position: Vec3;
  rotationY: number;
}

const LEG_POSITIONS: readonly Vec3[] = [
  [-0.95, 0.36, -0.44],
  [0.95, 0.36, -0.44],
  [-0.95, 0.36, 0.44],
  [0.95, 0.36, 0.44],
];

export function MeetingTable({ position, rotationY }: MeetingTableProps) {
  const woodTexture = useMemo(() => getWoodTexture("#9C7A54"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm wood tabletop */}
      <RoundedBox args={[2.3, 0.08, 1.15]} radius={0.03} position={[0, 0.74, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.58} metalness={0.05} />
      </RoundedBox>

      {/* Legs */}
      {LEG_POSITIONS.map((legPos, index) => (
        <mesh key={index} position={legPos} castShadow>
          <cylinderGeometry args={[0.04, 0.04, 0.72, 10]} />
          <meshStandardMaterial color="#161C24" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}
