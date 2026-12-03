import type { RugConfig } from "../layout";

export function Rug({ position, size, color }: RugConfig) {
  return (
    <mesh position={[position[0], 0.007, position[2]]} receiveShadow>
      <boxGeometry args={[size[0], 0.014, size[1]]} />
      <meshStandardMaterial color={color} roughness={0.95} metalness={0.02} />
    </mesh>
  );
}
