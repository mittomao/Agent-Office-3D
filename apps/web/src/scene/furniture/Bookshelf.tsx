import { useMemo } from "react";
import type { Vec3 } from "../layout";
import { getWoodTexture } from "../textures/proceduralTextures";

interface BookshelfProps {
  position: Vec3;
  rotationY: number;
}

const BOOK_SHELF_SLOTS: readonly {
  shelfY: number;
  books: readonly { x: number; w: number; h: number; color: string; tilt?: number }[];
}[] = [
  {
    shelfY: 0.12,
    books: [
      { x: -0.45, w: 0.06, h: 0.28, color: "#4C8DF6" },
      { x: -0.38, w: 0.05, h: 0.25, color: "#E2E8F0" },
      { x: -0.31, w: 0.07, h: 0.3, color: "#5BD68A" },
      { x: -0.22, w: 0.06, h: 0.26, color: "#F08A5D", tilt: -0.15 },
    ],
  },
  {
    shelfY: 0.62,
    books: [
      { x: 0.1, w: 0.06, h: 0.27, color: "#8B5CF6" },
      { x: 0.18, w: 0.07, h: 0.31, color: "#4C8DF6" },
      { x: 0.26, w: 0.05, h: 0.24, color: "#94A3B8" },
      { x: 0.34, w: 0.06, h: 0.29, color: "#F08A5D" },
    ],
  },
  {
    shelfY: 1.12,
    books: [
      { x: -0.42, w: 0.06, h: 0.29, color: "#5BD68A" },
      { x: -0.35, w: 0.05, h: 0.24, color: "#4C8DF6" },
      { x: -0.27, w: 0.07, h: 0.28, color: "#CBD5E1" },
      { x: 0.32, w: 0.22, h: 0.16, color: "#2D3748" },
    ],
  },
  {
    shelfY: 1.62,
    books: [
      { x: -0.1, w: 0.06, h: 0.28, color: "#F08A5D" },
      { x: -0.02, w: 0.06, h: 0.26, color: "#8B5CF6" },
      { x: 0.06, w: 0.05, h: 0.3, color: "#4C8DF6" },
      { x: 0.16, w: 0.07, h: 0.25, color: "#5BD68A", tilt: 0.18 },
    ],
  },
];

export function Bookshelf({ position, rotationY }: BookshelfProps) {
  const woodTexture = useMemo(() => getWoodTexture("#6B5546"), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Frame back */}
      <mesh position={[0, 1.05, -0.18]} castShadow receiveShadow>
        <boxGeometry args={[1.3, 2.1, 0.04]} />
        <meshStandardMaterial map={woodTexture} color="#D8CFC8" roughness={0.78} />
      </mesh>
      {/* Side panels */}
      <mesh position={[-0.63, 1.05, 0]} castShadow>
        <boxGeometry args={[0.05, 2.1, 0.4]} />
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.75} />
      </mesh>
      <mesh position={[0.63, 1.05, 0]} castShadow>
        <boxGeometry args={[0.05, 2.1, 0.4]} />
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.75} />
      </mesh>
      {/* Top shelf */}
      <mesh position={[0, 2.08, 0]} receiveShadow>
        <boxGeometry args={[1.26, 0.04, 0.4]} />
        <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.75} />
      </mesh>

      {/* Shelves + individual books */}
      {BOOK_SHELF_SLOTS.map((slot) => (
        <group key={slot.shelfY}>
          <mesh position={[0, slot.shelfY, 0]} receiveShadow>
            <boxGeometry args={[1.26, 0.04, 0.4]} />
            <meshStandardMaterial map={woodTexture} color="#FFFFFF" roughness={0.75} />
          </mesh>
          {slot.books.map((book, idx) => (
            <mesh
              key={idx}
              position={[book.x, slot.shelfY + 0.02 + book.h / 2, 0.02]}
              rotation={[0, 0, book.tilt ?? 0]}
              castShadow
            >
              <boxGeometry args={[book.w, book.h, 0.24]} />
              <meshStandardMaterial color={book.color} roughness={0.68} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
