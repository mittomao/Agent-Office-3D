import { useMemo } from "react";
import { FLOOR_SIZE } from "../layout";
import { getFloorTileTexture } from "../textures/proceduralTextures";

export function Floor() {
  const { width, depth, thickness } = FLOOR_SIZE;
  const floorTexture = useMemo(() => getFloorTileTexture(), []);

  return (
    <group name="office-floor">
      {/* Main floor slab */}
      <mesh position={[0, -thickness / 2, 0]} receiveShadow>
        <boxGeometry args={[width, thickness, depth]} />
        <meshStandardMaterial
          map={floorTexture}
          color="#FFFFFF"
          roughness={0.68}
          metalness={0.12}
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
