import { RoundedBox } from "@react-three/drei";
import type { Vec3 } from "../layout";

interface ArcadeMachineProps {
  position: Vec3;
  rotationY: number;
}

export function ArcadeMachine({ position, rotationY }: ArcadeMachineProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Lower cabinet */}
      <RoundedBox args={[0.68, 0.92, 0.62]} radius={0.03} position={[0, 0.46, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#18202C" roughness={0.6} metalness={0.2} />
      </RoundedBox>

      {/* Control deck */}
      <RoundedBox args={[0.68, 0.1, 0.24]} radius={0.02} position={[0, 0.94, 0.22]} castShadow>
        <meshStandardMaterial color="#252E3D" roughness={0.5} />
      </RoundedBox>
      {/* Joystick + buttons */}
      <mesh position={[-0.14, 1.03, 0.24]}>
        <cylinderGeometry args={[0.012, 0.012, 0.09, 8]} />
        <meshStandardMaterial color="#94A3B8" metalness={0.7} />
      </mesh>
      <mesh position={[-0.14, 1.08, 0.24]}>
        <sphereGeometry args={[0.028, 10, 10]} />
        <meshStandardMaterial color="#F08A5D" emissive="#F08A5D" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0.1, 1.0, 0.23]}>
        <cylinderGeometry args={[0.022, 0.022, 0.02, 8]} />
        <meshStandardMaterial color="#5BD68A" emissive="#5BD68A" emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0.18, 1.0, 0.25]}>
        <cylinderGeometry args={[0.022, 0.022, 0.02, 8]} />
        <meshStandardMaterial color="#4C8DF6" emissive="#4C8DF6" emissiveIntensity={0.7} />
      </mesh>

      {/* Upper screen housing */}
      <RoundedBox args={[0.68, 0.72, 0.42]} radius={0.03} position={[0, 1.28, -0.08]} castShadow>
        <meshStandardMaterial color="#1A212C" roughness={0.55} metalness={0.2} />
      </RoundedBox>

      {/* Glowing game screen */}
      <mesh position={[0, 1.25, 0.135]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[0.52, 0.4]} />
        <meshStandardMaterial
          color="#8B5CF6"
          emissive="#8B5CF6"
          emissiveIntensity={1.35}
          roughness={0.2}
        />
      </mesh>

      {/* Top marquee banner */}
      <mesh position={[0, 1.56, 0.135]}>
        <planeGeometry args={[0.56, 0.12]} />
        <meshStandardMaterial
          color="#4C8DF6"
          emissive="#4C8DF6"
          emissiveIntensity={1.4}
        />
      </mesh>
    </group>
  );
}
