import { useMemo } from "react";
import { FLOOR_SIZE } from "../layout";
import { getWarmWoodFloorTexture } from "../textures/proceduralTextures";

export function Floor() {
  const { width, depth, thickness } = FLOOR_SIZE;
  const floorTexture = useMemo(() => getWarmWoodFloorTexture(), []);

  return (
    <group name="office-floor">
      {/* Main warm wood plank floor slab */}
      <mesh position={[0, -thickness / 2, 0]} receiveShadow>
        <boxGeometry args={[width, thickness, depth]} />
        <meshStandardMaterial
          map={floorTexture}
          color="#E2D5C5"
          roughness={0.64}
          metalness={0.05}
        />
      </mesh>

      {/* Outer dark cutaway base trim */}
      <mesh position={[0, -thickness - 0.06, 0]}>
        <boxGeometry args={[width + 0.18, 0.12, depth + 0.18]} />
        <meshStandardMaterial color="#141A23" roughness={0.9} metalness={0.15} />
      </mesh>
    </group>
  );
}
