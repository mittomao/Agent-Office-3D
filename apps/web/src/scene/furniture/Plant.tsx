import { Instance, Instances } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { PlantItem, Vec3 } from "../layout";
import { getLeafTexture } from "../textures/proceduralTextures";

function createRealisticLeafGeometry(
  length: number,
  maxWidth: number,
  archDrop: number,
  vCrease: number,
): THREE.BufferGeometry {
  const segU = 4;
  const segV = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv += 1) {
    const t = iv / segV;
    // Tapered botanical profile: narrow petiole base -> broad mid -> pointed tip
    const widthFactor = Math.sin(Math.pow(t, 0.72) * Math.PI) * (1 - 0.15 * t);
    const halfW = maxWidth * 0.5 * widthFactor;
    const y = t * length;
    const droop = -Math.pow(t, 1.85) * archDrop;

    for (let iu = 0; iu <= segU; iu += 1) {
      const u = iu / segU;
      const xNorm = u * 2 - 1;
      const x = xNorm * halfW;
      const z = droop + Math.abs(xNorm) * vCrease * widthFactor;
      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  for (let iv = 0; iv < segV; iv += 1) {
    for (let iu = 0; iu < segU; iu += 1) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const FIDDLE_LEAVES: readonly {
  angle: number;
  tilt: number;
  height: number;
  scale: number;
  stemLen: number;
}[] = [
  { angle: 0.2, tilt: 0.92, height: 0.74, scale: 1.05, stemLen: 0.12 },
  { angle: 2.3, tilt: 0.88, height: 0.82, scale: 1.0, stemLen: 0.12 },
  { angle: 4.4, tilt: 0.94, height: 0.9, scale: 0.98, stemLen: 0.11 },
  { angle: 1.2, tilt: 0.72, height: 1.02, scale: 0.94, stemLen: 0.1 },
  { angle: 3.3, tilt: 0.7, height: 1.1, scale: 0.9, stemLen: 0.1 },
  { angle: 5.4, tilt: 0.74, height: 1.18, scale: 0.86, stemLen: 0.09 },
  { angle: 0.6, tilt: 0.48, height: 1.26, scale: 0.78, stemLen: 0.08 },
  { angle: 3.8, tilt: 0.52, height: 1.32, scale: 0.74, stemLen: 0.08 },
];

const PALM_FRONDS: readonly { angle: number; tilt: number; height: number; scale: number }[] = [
  { angle: 0.0, tilt: 0.95, height: 0.6, scale: 1.08 },
  { angle: 1.25, tilt: 0.92, height: 0.62, scale: 1.02 },
  { angle: 2.5, tilt: 0.96, height: 0.6, scale: 1.05 },
  { angle: 3.75, tilt: 0.9, height: 0.62, scale: 1.0 },
  { angle: 5.0, tilt: 0.94, height: 0.61, scale: 1.04 },
  { angle: 0.62, tilt: 0.66, height: 0.72, scale: 0.92 },
  { angle: 2.18, tilt: 0.68, height: 0.74, scale: 0.9 },
  { angle: 3.75, tilt: 0.64, height: 0.72, scale: 0.94 },
  { angle: 5.3, tilt: 0.68, height: 0.74, scale: 0.88 },
];

const SNAKE_BLADES: readonly { x: number; z: number; yaw: number; tilt: number; scaleY: number }[] = [
  { x: 0.0, z: 0.0, yaw: 0.1, tilt: 0.04, scaleY: 1.15 },
  { x: -0.07, z: 0.04, yaw: 1.2, tilt: 0.12, scaleY: 0.95 },
  { x: 0.08, z: 0.03, yaw: 2.4, tilt: 0.14, scaleY: 1.02 },
  { x: -0.04, z: -0.07, yaw: 3.8, tilt: 0.13, scaleY: 0.9 },
  { x: 0.06, z: -0.06, yaw: 5.0, tilt: 0.16, scaleY: 0.84 },
  { x: 0.01, z: 0.08, yaw: 0.7, tilt: 0.1, scaleY: 0.94 },
];

interface PlantProps {
  position: Vec3;
  rotationY?: number;
}

export function Plant({ position, rotationY = 0 }: PlantProps) {
  const leafGeo = useMemo(() => createRealisticLeafGeometry(0.42, 0.24, 0.12, 0.035), []);
  const leafTex = useMemo(() => getLeafTexture("#2D6A4A"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.48, 16]} />
        <meshStandardMaterial color="#313B4A" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.47, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 14]} />
        <meshStandardMaterial color="#1A1410" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.88, 0]} castShadow>
        <cylinderGeometry args={[0.022, 0.034, 0.88, 8]} />
        <meshStandardMaterial color="#594333" roughness={0.85} />
      </mesh>
      {FIDDLE_LEAVES.map((leaf, idx) => (
        <mesh
          key={idx}
          geometry={leafGeo}
          position={[0, leaf.height, 0]}
          rotation={[leaf.tilt, leaf.angle, 0]}
          scale={leaf.scale}
          castShadow
        >
          <meshStandardMaterial
            map={leafTex}
            color="#FFFFFF"
            side={THREE.DoubleSide}
            roughness={0.46}
            metalness={0.04}
          />
        </mesh>
      ))}
    </group>
  );
}

interface InstancedPlantsProps {
  items: readonly PlantItem[];
}

export function InstancedPlants({ items }: InstancedPlantsProps) {
  const broadLeafGeo = useMemo(() => createRealisticLeafGeometry(0.42, 0.24, 0.12, 0.035), []);
  const palmFrondGeo = useMemo(() => createRealisticLeafGeometry(0.72, 0.12, 0.28, 0.02), []);
  const snakeBladeGeo = useMemo(() => createRealisticLeafGeometry(0.58, 0.09, 0.03, 0.015), []);

  const fiddleTex = useMemo(() => getLeafTexture("#2A6646"), []);
  const palmTex = useMemo(() => getLeafTexture("#357D54"), []);
  const snakeTex = useMemo(() => getLeafTexture("#3E855B"), []);

  const fiddleItems = useMemo(() => items.filter((i) => i.variant === "fiddle"), [items]);
  const palmItems = useMemo(() => items.filter((i) => i.variant === "palm"), [items]);
  const snakeItems = useMemo(() => items.filter((i) => i.variant === "snake"), [items]);

  return (
    <group name="instanced-plants">
      {/* Shared ceramic pots + rim + dark soil */}
      <Instances limit={items.length} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.48, 16]} />
        <meshStandardMaterial color="#313B4A" roughness={0.72} />
        {items.map((item) => (
          <Instance
            key={item.id}
            position={[item.position[0], item.position[1] + 0.24 * item.scale, item.position[2]]}
            rotation={[0, item.rotationY, 0]}
            scale={item.scale}
          />
        ))}
      </Instances>

      <Instances limit={items.length}>
        <cylinderGeometry args={[0.255, 0.255, 0.04, 16]} />
        <meshStandardMaterial color="#3B4759" roughness={0.68} />
        {items.map((item) => (
          <Instance
            key={`${item.id}-rim`}
            position={[item.position[0], item.position[1] + 0.48 * item.scale, item.position[2]]}
            scale={item.scale}
          />
        ))}
      </Instances>

      <Instances limit={items.length}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 14]} />
        <meshStandardMaterial color="#1A1410" roughness={0.95} />
        {items.map((item) => (
          <Instance
            key={`${item.id}-soil`}
            position={[item.position[0], item.position[1] + 0.475 * item.scale, item.position[2]]}
            scale={item.scale}
          />
        ))}
      </Instances>

      {/* Variant 1: Fiddle-leaf Fig (woody trunk + veined cupped leaves) */}
      {fiddleItems.length > 0 && (
        <>
          <Instances limit={fiddleItems.length} castShadow>
            <cylinderGeometry args={[0.022, 0.035, 0.9, 8]} />
            <meshStandardMaterial color="#594333" roughness={0.85} />
            {fiddleItems.map((item) => (
              <Instance
                key={`${item.id}-trunk`}
                position={[item.position[0], item.position[1] + 0.88 * item.scale, item.position[2]]}
                scale={item.scale}
              />
            ))}
          </Instances>
          <Instances limit={fiddleItems.length * FIDDLE_LEAVES.length} geometry={broadLeafGeo} castShadow>
            <meshStandardMaterial
              map={fiddleTex}
              color="#FFFFFF"
              side={THREE.DoubleSide}
              roughness={0.46}
              metalness={0.04}
            />
            {fiddleItems.flatMap((item) =>
              FIDDLE_LEAVES.map((leaf, idx) => (
                <Instance
                  key={`${item.id}-fl-${String(idx)}`}
                  position={[
                    item.position[0] + Math.sin(item.rotationY + leaf.angle) * 0.02 * item.scale,
                    item.position[1] + leaf.height * item.scale,
                    item.position[2] + Math.cos(item.rotationY + leaf.angle) * 0.02 * item.scale,
                  ]}
                  rotation={[leaf.tilt, item.rotationY + leaf.angle, 0]}
                  scale={leaf.scale * item.scale}
                />
              )),
            )}
          </Instances>
        </>
      )}

      {/* Variant 2: Areca Palm (cane stalks + veined arching fronds) */}
      {palmItems.length > 0 && (
        <>
          <Instances limit={palmItems.length * 3} castShadow>
            <cylinderGeometry args={[0.014, 0.02, 0.34, 6]} />
            <meshStandardMaterial color="#3A6344" roughness={0.75} />
            {palmItems.flatMap((item) =>
              [-0.05, 0, 0.05].map((offset, idx) => (
                <Instance
                  key={`${item.id}-cane-${String(idx)}`}
                  position={[
                    item.position[0] + offset * item.scale,
                    item.position[1] + 0.6 * item.scale,
                    item.position[2] + (idx === 1 ? 0.04 : -0.03) * item.scale,
                  ]}
                  rotation={[idx === 1 ? 0.1 : -0.1, 0, offset * 1.4]}
                  scale={item.scale}
                />
              )),
            )}
          </Instances>
          <Instances limit={palmItems.length * PALM_FRONDS.length} geometry={palmFrondGeo} castShadow>
            <meshStandardMaterial
              map={palmTex}
              color="#FFFFFF"
              side={THREE.DoubleSide}
              roughness={0.5}
              metalness={0.03}
            />
            {palmItems.flatMap((item) =>
              PALM_FRONDS.map((frond, idx) => (
                <Instance
                  key={`${item.id}-pf-${String(idx)}`}
                  position={[item.position[0], item.position[1] + frond.height * item.scale, item.position[2]]}
                  rotation={[frond.tilt, item.rotationY + frond.angle, 0]}
                  scale={frond.scale * item.scale}
                />
              )),
            )}
          </Instances>
        </>
      )}

      {/* Variant 3: Snake Plant (upright veined sword blades) */}
      {snakeItems.length > 0 && (
        <Instances limit={snakeItems.length * SNAKE_BLADES.length} geometry={snakeBladeGeo} castShadow>
          <meshStandardMaterial
            map={snakeTex}
            color="#FFFFFF"
            side={THREE.DoubleSide}
            roughness={0.44}
            metalness={0.04}
          />
          {snakeItems.flatMap((item) =>
            SNAKE_BLADES.map((blade, idx) => (
              <Instance
                key={`${item.id}-sb-${String(idx)}`}
                position={[
                  item.position[0] + blade.x * item.scale,
                  item.position[1] + 0.46 * item.scale,
                  item.position[2] + blade.z * item.scale,
                ]}
                rotation={[blade.tilt, item.rotationY + blade.yaw, 0]}
                scale={[item.scale, blade.scaleY * item.scale, item.scale]}
              />
            )),
          )}
        </Instances>
      )}
    </group>
  );
}
