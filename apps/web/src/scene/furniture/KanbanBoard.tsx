import { RoundedBox } from "@react-three/drei";
import type { Vec3 } from "../layout";

interface KanbanBoardProps {
  position: Vec3;
  rotationY: number;
}

const STICKY_NOTES = [
  { x: -0.34, y: 1.56, color: "#4C8DF6" },
  { x: -0.34, y: 1.38, color: "#4C8DF6" },
  { x: -0.34, y: 1.2, color: "#8B5CF6" },
  { x: 0.0, y: 1.56, color: "#F59E0B" },
  { x: 0.0, y: 1.38, color: "#F08A5D" },
  { x: 0.34, y: 1.56, color: "#5BD68A" },
  { x: 0.34, y: 1.38, color: "#5BD68A" },
] as const;

export function KanbanBoard({ position, rotationY }: KanbanBoardProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Left & right vertical stand legs */}
      {[-0.56, 0.56].map((xPos) => (
        <group key={xPos} position={[xPos, 0, 0]}>
          <mesh position={[0, 0.92, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 1.84, 8]} />
            <meshStandardMaterial color="#1E293B" metalness={0.55} roughness={0.4} />
          </mesh>
          {/* Base foot */}
          <RoundedBox args={[0.08, 0.04, 0.44]} radius={0.01} position={[0, 0.02, 0]} castShadow>
            <meshStandardMaterial color="#18202C" metalness={0.5} roughness={0.45} />
          </RoundedBox>
        </group>
      ))}

      {/* Board outer frame */}
      <RoundedBox args={[1.18, 0.82, 0.05]} radius={0.02} position={[0, 1.4, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1E2531" roughness={0.5} metalness={0.35} />
      </RoundedBox>

      {/* Whiteboard surface (front & back) */}
      {[0.027, -0.027].map((zPos, idx) => (
        <mesh key={idx} position={[0, 1.4, zPos]} rotation={[0, idx === 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[1.08, 0.72]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.35} />
        </mesh>
      ))}

      {/* Column divider lines on front */}
      {[-0.17, 0.17].map((xPos) => (
        <mesh key={xPos} position={[xPos, 1.4, 0.03]}>
          <boxGeometry args={[0.01, 0.64, 0.005]} />
          <meshStandardMaterial color="#94A3B8" roughness={0.5} />
        </mesh>
      ))}

      {/* Sticky notes */}
      {STICKY_NOTES.map((note, idx) => (
        <mesh key={idx} position={[note.x, note.y, 0.033]} castShadow>
          <boxGeometry args={[0.2, 0.12, 0.008]} />
          <meshStandardMaterial color={note.color} roughness={0.65} />
        </mesh>
      ))}
    </group>
  );
}
