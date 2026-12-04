import { useMemo } from "react";
import type { RugConfig } from "../layout";
import { getRugLabelTexture } from "../textures/proceduralTextures";

const BORDER_THICKNESS = 0.045;
const BORDER_HEIGHT = 0.018;

export function Rug({ position, size, color, borderColor, label }: RugConfig) {
  const [w, d] = size;
  const glowColor = borderColor ?? color;
  const labelTexture = useMemo(
    () => (label ? getRugLabelTexture(label, glowColor) : null),
    [label, glowColor],
  );

  return (
    <group position={[position[0], 0.008, position[2]]}>
      {/* Matte dark inner pad */}
      <mesh receiveShadow>
        <boxGeometry args={[w, 0.014, d]} />
        <meshStandardMaterial color={color} roughness={0.92} metalness={0.04} />
      </mesh>

      {/* Glowing neon perimeter borders */}
      {borderColor && (
        <>
          <mesh position={[0, 0.006, d / 2]}>
            <boxGeometry args={[w + BORDER_THICKNESS, BORDER_HEIGHT, BORDER_THICKNESS]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={1.65}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 0.006, -d / 2]}>
            <boxGeometry args={[w + BORDER_THICKNESS, BORDER_HEIGHT, BORDER_THICKNESS]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={1.65}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[-w / 2, 0.006, 0]}>
            <boxGeometry args={[BORDER_THICKNESS, BORDER_HEIGHT, d]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={1.65}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[w / 2, 0.006, 0]}>
            <boxGeometry args={[BORDER_THICKNESS, BORDER_HEIGHT, d]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={1.65}
              roughness={0.2}
            />
          </mesh>
        </>
      )}

      {/* Vietnamese zone label along the front edge */}
      {labelTexture && (
        <mesh position={[0, 0.012, d / 2 - 0.17]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[Math.min(w - 0.25, 2.2), 0.24]} />
          <meshBasicMaterial map={labelTexture} transparent />
        </mesh>
      )}
    </group>
  );
}
