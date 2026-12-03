import { Instance, Instances } from "@react-three/drei";
import type { PlacedItem, Vec3 } from "../layout";

interface OfficeChairProps {
  position: Vec3;
  rotationY: number;
}

export function OfficeChair({ position, rotationY }: OfficeChairProps) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.035, 0.045, 0.4, 8]} />
        <meshStandardMaterial color="#141922" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.46, 0.04, 0.05]} />
        <meshStandardMaterial color="#141922" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[0.46, 0.04, 0.05]} />
        <meshStandardMaterial color="#141922" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[0.48, 0.08, 0.46]} />
        <meshStandardMaterial color="#1E2531" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.78, -0.2]} castShadow>
        <boxGeometry args={[0.44, 0.52, 0.07]} />
        <meshStandardMaterial color="#252E3D" roughness={0.72} />
      </mesh>
    </group>
  );
}

interface InstancedOfficeChairsProps {
  items: readonly PlacedItem[];
}

export function InstancedOfficeChairs({ items }: InstancedOfficeChairsProps) {
  return (
    <group name="instanced-office-chairs">
      {/* Gas lift cylinders */}
      <Instances limit={items.length}>
        <cylinderGeometry args={[0.035, 0.045, 0.4, 8]} />
        <meshStandardMaterial color="#141922" metalness={0.55} roughness={0.35} />
        {items.map((item) => (
          <Instance
            key={item.id}
            position={[item.position[0], item.position[1] + 0.24, item.position[2]]}
            rotation={[0, item.rotationY, 0]}
          />
        ))}
      </Instances>

      {/* Cross-star base arms (A & B) */}
      <Instances limit={items.length * 2}>
        <boxGeometry args={[0.48, 0.035, 0.055]} />
        <meshStandardMaterial color="#141922" metalness={0.55} roughness={0.35} />
        {items.flatMap((item) => [
          <Instance
            key={`${item.id}-base-a`}
            position={[item.position[0], item.position[1] + 0.035, item.position[2]]}
            rotation={[0, item.rotationY + Math.PI / 4, 0]}
          />,
          <Instance
            key={`${item.id}-base-b`}
            position={[item.position[0], item.position[1] + 0.035, item.position[2]]}
            rotation={[0, item.rotationY - Math.PI / 4, 0]}
          />,
        ])}
      </Instances>

      {/* Ergonomic seats */}
      <Instances limit={items.length} castShadow>
        <boxGeometry args={[0.48, 0.08, 0.46]} />
        <meshStandardMaterial color="#1E2531" roughness={0.72} />
        {items.map((item) => (
          <Instance
            key={item.id}
            position={[item.position[0], item.position[1] + 0.48, item.position[2]]}
            rotation={[0, item.rotationY, 0]}
          />
        ))}
      </Instances>

      {/* Backrests */}
      <Instances limit={items.length} castShadow>
        <boxGeometry args={[0.44, 0.52, 0.07]} />
        <meshStandardMaterial color="#252E3D" roughness={0.72} />
        {items.map((item) => {
          const offsetX = Math.sin(item.rotationY) * -0.2;
          const offsetZ = Math.cos(item.rotationY) * -0.2;
          return (
            <Instance
              key={item.id}
              position={[
                item.position[0] + offsetX,
                item.position[1] + 0.78,
                item.position[2] + offsetZ,
              ]}
              rotation={[0, item.rotationY, 0]}
            />
          );
        })}
      </Instances>

      {/* Armrests (left & right) */}
      <Instances limit={items.length * 2} castShadow>
        <boxGeometry args={[0.05, 0.05, 0.3]} />
        <meshStandardMaterial color="#181F2A" roughness={0.6} metalness={0.2} />
        {items.flatMap((item) => {
          const cos = Math.cos(item.rotationY);
          const sin = Math.sin(item.rotationY);
          return [
            <Instance
              key={`${item.id}-arm-l`}
              position={[
                item.position[0] - cos * 0.25,
                item.position[1] + 0.64,
                item.position[2] + sin * 0.25,
              ]}
              rotation={[0, item.rotationY, 0]}
            />,
            <Instance
              key={`${item.id}-arm-r`}
              position={[
                item.position[0] + cos * 0.25,
                item.position[1] + 0.64,
                item.position[2] - sin * 0.25,
              ]}
              rotation={[0, item.rotationY, 0]}
            />,
          ];
        })}
      </Instances>
    </group>
  );
}
