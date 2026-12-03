import { useMemo } from "react";
import { FLOOR_SIZE } from "../layout";
import {
  getGlassReflectionTexture,
  getNightSkylineTexture,
} from "../textures/proceduralTextures";

const WALL_HEIGHT = 3.2;
const CUTAWAY_HEIGHT = 1.85;
const WALL_THICKNESS = 0.2;

const FRONT_Z_MULLIONS = [-7.9, -5.2, -3.55, -1.9, 1.4, 4.7, 7.9] as const;
const FRONT_X_MULLIONS = [-6.9, -3.5, 0, 3.5, 6.9] as const;

const FRAME_COLOR = "#10161F";
const TOP_TRIM_COLOR = "#334155";

export function BackWalls() {
  const halfW = FLOOR_SIZE.width / 2;
  const halfD = FLOOR_SIZE.depth / 2;
  const skylineTexture = useMemo(() => getNightSkylineTexture(), []);
  const glassTexture = useMemo(() => getGlassReflectionTexture(), []);

  return (
    <group name="office-walls">
      {/* Back-left wall: meeting room left window + lounge back-left */}
      <group position={[-halfW + WALL_THICKNESS / 2, 0, 0]}>
        <mesh position={[0, WALL_HEIGHT / 2, 2.8]} receiveShadow castShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, 8.4]} />
          <meshStandardMaterial color="#1F2734" roughness={0.75} metalness={0.12} />
        </mesh>
        {/* Meeting room left window (z = -7 to -1.4) */}
        <mesh position={[0, 0.32, -4.2]} receiveShadow>
          <boxGeometry args={[WALL_THICKNESS, 0.64, 5.6]} />
          <meshStandardMaterial color="#1F2734" roughness={0.75} />
        </mesh>
        <mesh position={[0, WALL_HEIGHT - 0.16, -4.2]}>
          <boxGeometry args={[WALL_THICKNESS, 0.32, 5.6]} />
          <meshStandardMaterial color="#1F2734" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.76, -4.2]}>
          <boxGeometry args={[0.025, 2.24, 5.4]} />
          <meshPhysicalMaterial
            map={glassTexture}
            color="#CBE2FF"
            transparent
            opacity={0.12}
            roughness={0.05}
            metalness={0.1}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        {[-6.9, -4.2, -1.5].map((zPos) => (
          <mesh key={zPos} position={[0, 1.76, zPos]}>
            <boxGeometry args={[0.09, 2.24, 0.06]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, WALL_HEIGHT + 0.03, 0]}>
          <boxGeometry args={[WALL_THICKNESS + 0.04, 0.06, FLOOR_SIZE.depth]} />
          <meshStandardMaterial color={TOP_TRIM_COLOR} roughness={0.5} />
        </mesh>
      </group>

      {/* Meeting room whiteboard on back wall (z = -7) */}
      <group position={[-5.2, 1.85, -halfD + WALL_THICKNESS + 0.02]}>
        <mesh>
          <boxGeometry args={[1.9, 1.05, 0.04]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
        </mesh>
        <mesh position={[-0.4, 0.15, 0.025]}>
          <boxGeometry args={[0.32, 0.22, 0.01]} />
          <meshStandardMaterial color="#4C8DF6" />
        </mesh>
        <mesh position={[0.25, -0.1, 0.025]}>
          <boxGeometry args={[0.32, 0.22, 0.01]} />
          <meshStandardMaterial color="#F08A5D" />
        </mesh>
      </group>

      {/* Back-right wall left segment: meeting + lounge (z = -7, x from -7.8 to 2.8) */}
      <mesh
        position={[-2.5, WALL_HEIGHT / 2, -halfD + WALL_THICKNESS / 2]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[10.6, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#1F2734" roughness={0.75} metalness={0.12} />
      </mesh>
      <mesh position={[-2.5, WALL_HEIGHT + 0.03, -halfD + WALL_THICKNESS / 2]}>
        <boxGeometry args={[10.6, 0.06, WALL_THICKNESS + 0.04]} />
        <meshStandardMaterial color={TOP_TRIM_COLOR} roughness={0.5} />
      </mesh>

      {/* Night-blue skyline window wall (z = -7, x from 2.8 to 8.0) */}
      <group position={[5.4, WALL_HEIGHT / 2, -halfD + WALL_THICKNESS / 2]}>
        <mesh position={[0, 1.35, 0]}>
          <boxGeometry args={[5.2, 0.5, WALL_THICKNESS]} />
          <meshStandardMaterial color="#1F2734" roughness={0.75} />
        </mesh>
        <mesh position={[0, -1.25, 0]}>
          <boxGeometry args={[5.2, 0.7, WALL_THICKNESS]} />
          <meshStandardMaterial color="#1F2734" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.1, -0.02]}>
          <planeGeometry args={[4.95, 2.0]} />
          <meshStandardMaterial
            map={skylineTexture}
            emissiveMap={skylineTexture}
            emissive="#FFFFFF"
            emissiveIntensity={1.25}
            roughness={0.3}
          />
        </mesh>
        {[-2.5, -0.85, 0.85, 2.5].map((xPos) => (
          <mesh key={xPos} position={[xPos, 0.1, 0.03]}>
            <boxGeometry args={[0.07, 2.0, 0.12]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.5} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Meeting room glass partition: right side (x = -2.6, with doorway gap) */}
      <group position={[-2.6, WALL_HEIGHT / 2, -4.9]}>
        <mesh>
          <boxGeometry args={[0.025, WALL_HEIGHT - 0.12, 3.8]} />
          <meshPhysicalMaterial
            map={glassTexture}
            color="#CBE2FF"
            transparent
            opacity={0.12}
            roughness={0.05}
            metalness={0.1}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2 - 0.05, 0]}>
          <boxGeometry args={[0.09, 0.08, 3.9]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, -WALL_HEIGHT / 2 + 0.035, 0]}>
          <boxGeometry args={[0.08, 0.06, 3.9]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {[-1.85, 0, 1.85].map((zPos) => (
          <mesh key={zPos} position={[0, 0, zPos]}>
            <boxGeometry args={[0.08, WALL_HEIGHT - 0.08, 0.065]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Meeting room glass partition: front side (z = -1.4) */}
      <group position={[-5.2, WALL_HEIGHT / 2, -1.4]}>
        <mesh>
          <boxGeometry args={[5.2, WALL_HEIGHT - 0.12, 0.025]} />
          <meshPhysicalMaterial
            map={glassTexture}
            color="#CBE2FF"
            transparent
            opacity={0.12}
            roughness={0.05}
            metalness={0.1}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2 - 0.05, 0]}>
          <boxGeometry args={[5.3, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, -WALL_HEIGHT / 2 + 0.035, 0]}>
          <boxGeometry args={[5.3, 0.06, 0.08]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {[-2.5, 0, 2.5].map((xPos) => (
          <mesh key={xPos} position={[xPos, 0, 0]}>
            <boxGeometry args={[0.065, WALL_HEIGHT - 0.08, 0.08]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Front cutaway glass wall along z = +7 */}
      <group position={[0, CUTAWAY_HEIGHT / 2, halfD - 0.05]}>
        <mesh>
          <boxGeometry args={[FLOOR_SIZE.width, CUTAWAY_HEIGHT - 0.1, 0.025]} />
          <meshPhysicalMaterial
            map={glassTexture}
            color="#CBE2FF"
            transparent
            opacity={0.11}
            roughness={0.05}
            metalness={0.1}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, CUTAWAY_HEIGHT / 2 - 0.035, 0]}>
          <boxGeometry args={[FLOOR_SIZE.width + 0.08, 0.07, 0.09]} />
          <meshStandardMaterial color={TOP_TRIM_COLOR} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, -CUTAWAY_HEIGHT / 2 + 0.03, 0]}>
          <boxGeometry args={[FLOOR_SIZE.width + 0.08, 0.06, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {FRONT_Z_MULLIONS.map((xPos) => (
          <mesh key={xPos} position={[xPos, 0, 0]}>
            <boxGeometry args={[0.06, CUTAWAY_HEIGHT - 0.04, 0.08]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
        {/* Double-door handles */}
        <mesh position={[-3.72, -0.1, 0.05]}>
          <boxGeometry args={[0.04, 0.36, 0.03]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[-3.38, -0.1, 0.05]}>
          <boxGeometry args={[0.04, 0.36, 0.03]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.25} />
        </mesh>
      </group>

      {/* Front cutaway glass wall along x = +8 */}
      <group position={[halfW - 0.05, CUTAWAY_HEIGHT / 2, 0]}>
        <mesh>
          <boxGeometry args={[0.025, CUTAWAY_HEIGHT - 0.1, FLOOR_SIZE.depth]} />
          <meshPhysicalMaterial
            map={glassTexture}
            color="#CBE2FF"
            transparent
            opacity={0.11}
            roughness={0.05}
            metalness={0.1}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, CUTAWAY_HEIGHT / 2 - 0.035, 0]}>
          <boxGeometry args={[0.09, 0.07, FLOOR_SIZE.depth + 0.08]} />
          <meshStandardMaterial color={TOP_TRIM_COLOR} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, -CUTAWAY_HEIGHT / 2 + 0.03, 0]}>
          <boxGeometry args={[0.09, 0.06, FLOOR_SIZE.depth + 0.08]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {FRONT_X_MULLIONS.map((zPos) => (
          <mesh key={zPos} position={[0, 0, zPos]}>
            <boxGeometry args={[0.08, CUTAWAY_HEIGHT - 0.04, 0.06]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
