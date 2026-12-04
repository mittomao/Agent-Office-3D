import { useMemo } from "react";
import { useOfficeThemeStore } from "../../stores/officeThemeStore";
import { FLOOR_SIZE } from "../layout";
import { getFloorTileTexture, getWarmWoodFloorTexture } from "../textures/proceduralTextures";

export function Floor() {
  const { width, depth, thickness } = FLOOR_SIZE;
  const floorStyle = useOfficeThemeStore((s) => s.floorStyle);
  const woodTexture = useMemo(() => getWarmWoodFloorTexture(), []);
  const tileTexture = useMemo(() => getFloorTileTexture(), []);

  const activeMap = floorStyle === "slate" ? tileTexture : woodTexture;
  const tintColor =
    floorStyle === "oak" ? "#FFFFFF" : floorStyle === "slate" ? "#B0BCCB" : "#E2D5C5";

  return (
    <group name="office-floor">
      {/* Main floor slab */}
      <mesh position={[0, -thickness / 2, 0]} receiveShadow>
        <boxGeometry args={[width, thickness, depth]} />
        <meshStandardMaterial
          map={activeMap}
          color={tintColor}
          roughness={floorStyle === "slate" ? 0.72 : 0.64}
          metalness={floorStyle === "slate" ? 0.12 : 0.05}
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
