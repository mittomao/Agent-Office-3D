import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import type { Vec3 } from "../layout";

interface ServerRackProps {
  position: Vec3;
  rotationY: number;
}

const RACK_SLOTS = [0.42, 0.72, 1.02, 1.32, 1.62] as const;
const BAY_OFFSETS = [-0.31, 0.31] as const;
const LED_COLORS = ["#5BD68A", "#4C8DF6", "#F59E0B", "#5BD68A", "#4C8DF6"] as const;

export function ServerRack({ position, rotationY }: ServerRackProps) {
  const ledRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ledRefs.current.forEach((mat, idx) => {
      if (!mat) return;
      const pulse = 0.75 + Math.sin(t * (3.2 + idx * 0.9) + idx * 1.4) * 0.65;
      mat.emissiveIntensity = Math.max(0.2, pulse);
    });
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main double-door dark rack cabinet */}
      <RoundedBox args={[1.36, 1.92, 0.64]} radius={0.03} position={[0, 0.96, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#151B24" roughness={0.55} metalness={0.45} />
      </RoundedBox>

      {/* Recessed front bay */}
      <mesh position={[0, 0.98, 0.305]}>
        <boxGeometry args={[1.22, 1.72, 0.04]} />
        <meshStandardMaterial color="#0C1017" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Center vertical divider between left and right doors */}
      <mesh position={[0, 0.98, 0.33]}>
        <boxGeometry args={[0.04, 1.74, 0.03]} />
        <meshStandardMaterial color="#1E293B" roughness={0.45} metalness={0.55} />
      </mesh>

      {/* Two columns (2 cánh) of server blades + animated status LEDs */}
      {BAY_OFFSETS.map((bayX, bayIdx) => (
        <group key={bayX} position={[bayX, 0, 0]}>
          {RACK_SLOTS.map((yPos, slotIdx) => {
            const ledIdx = bayIdx * RACK_SLOTS.length + slotIdx;
            const color = LED_COLORS[(slotIdx + bayIdx) % LED_COLORS.length] ?? "#5BD68A";
            return (
              <group key={yPos} position={[0, yPos, 0.33]}>
                <RoundedBox args={[0.52, 0.2, 0.04]} radius={0.01} castShadow>
                  <meshStandardMaterial color="#1F2937" roughness={0.45} metalness={0.5} />
                </RoundedBox>
                {/* Ventilation grille */}
                <mesh position={[-0.07, 0, 0.022]}>
                  <boxGeometry args={[0.26, 0.09, 0.01]} />
                  <meshStandardMaterial color="#0F172A" roughness={0.8} />
                </mesh>
                {/* Primary blinking LED */}
                <mesh position={[0.16, 0.03, 0.024]}>
                  <sphereGeometry args={[0.018, 8, 8]} />
                  <meshStandardMaterial
                    ref={(el) => {
                      ledRefs.current[ledIdx] = el;
                    }}
                    color={color}
                    emissive={color}
                    emissiveIntensity={1.2}
                  />
                </mesh>
                {/* Secondary steady LED */}
                <mesh position={[0.21, -0.02, 0.024]}>
                  <sphereGeometry args={[0.014, 8, 8]} />
                  <meshStandardMaterial color="#4C8DF6" emissive="#4C8DF6" emissiveIntensity={0.85} />
                </mesh>
              </group>
            );
          })}

          {/* Translucent smoked glass door panel + handle for each wing */}
          <mesh position={[0, 0.98, 0.36]}>
            <planeGeometry args={[0.54, 1.66]} />
            <meshStandardMaterial color="#1E293B" transparent opacity={0.22} roughness={0.15} metalness={0.35} />
          </mesh>
          <mesh position={[bayIdx === 0 ? 0.22 : -0.22, 0.98, 0.37]}>
            <boxGeometry args={[0.02, 0.18, 0.02]} />
            <meshStandardMaterial color="#64748B" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* Top accent status strips */}
      {BAY_OFFSETS.map((bayX) => (
        <mesh key={bayX} position={[bayX, 1.88, 0.31]}>
          <boxGeometry args={[0.48, 0.025, 0.03]} />
          <meshStandardMaterial color="#4C8DF6" emissive="#4C8DF6" emissiveIntensity={1.1} />
        </mesh>
      ))}
    </group>
  );
}
