import { RoundedBox } from "@react-three/drei";
import type { Vec3 } from "../layout";

interface OfficePrinterProps {
  position: Vec3;
  rotationY: number;
}

export function OfficePrinter({ position, rotationY }: OfficePrinterProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Base cabinet */}
      <RoundedBox args={[0.74, 0.56, 0.56]} radius={0.025} position={[0, 0.28, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#252E3D" roughness={0.62} metalness={0.2} />
      </RoundedBox>

      {/* Paper drawer handles */}
      {[0.18, 0.38].map((yPos) => (
        <mesh key={yPos} position={[0, yPos, 0.285]}>
          <boxGeometry args={[0.52, 0.03, 0.02]} />
          <meshStandardMaterial color="#64748B" metalness={0.45} roughness={0.35} />
        </mesh>
      ))}

      {/* Main printer/scanner body */}
      <RoundedBox args={[0.76, 0.34, 0.58]} radius={0.03} position={[0, 0.74, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#CBD5E1" roughness={0.42} metalness={0.12} />
      </RoundedBox>

      {/* Top scanner lid */}
      <RoundedBox args={[0.7, 0.06, 0.52]} radius={0.015} position={[0, 0.94, -0.01]} castShadow>
        <meshStandardMaterial color="#94A3B8" roughness={0.45} metalness={0.15} />
      </RoundedBox>

      {/* Output tray with printed sheets */}
      <mesh position={[-0.1, 0.66, 0.22]} castShadow>
        <boxGeometry args={[0.32, 0.025, 0.22]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.75} />
      </mesh>

      {/* Tilted touch screen panel */}
      <group position={[0.24, 0.92, 0.27]} rotation={[-0.45, 0, 0]}>
        <RoundedBox args={[0.18, 0.11, 0.025]} radius={0.008}>
          <meshStandardMaterial color="#0F172A" roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.015]}>
          <planeGeometry args={[0.14, 0.075]} />
          <meshStandardMaterial color="#4C8DF6" emissive="#4C8DF6" emissiveIntensity={0.95} />
        </mesh>
      </group>
    </group>
  );
}
