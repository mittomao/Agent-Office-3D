import type { Vec3 } from "../layout";

interface FloorLampProps {
  position: Vec3;
  rotationY: number;
}

export function FloorLamp({ position, rotationY }: FloorLampProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Weighted round base */}
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.05, 16]} />
        <meshStandardMaterial color="#1A212C" metalness={0.55} roughness={0.4} />
      </mesh>

      {/* Slender stem */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.026, 1.72, 10]} />
        <meshStandardMaterial color="#273142" metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Warm fabric lampshade */}
      <mesh position={[0, 1.78, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 0.32, 16]} />
        <meshStandardMaterial
          color="#FEF3C7"
          emissive="#FFB366"
          emissiveIntensity={0.65}
          roughness={0.65}
        />
      </mesh>

      {/* Inner glowing bulb */}
      <mesh position={[0, 1.74, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#FFE4B5" emissive="#FFB366" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}
