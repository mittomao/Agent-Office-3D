import { Html, RoundedBox } from "@react-three/drei";
import { useRef, useState } from "react";
import type * as THREE from "three";
import { useMusicStore } from "../../stores/musicStore";
import type { RobotFsmState } from "../agents/agentStore";
import { useRobotAnimation } from "./useRobotAnimation";

const STATE_BADGES: Record<RobotFsmState, { icon: string; label: string }> = {
  idle: { icon: "●", label: "Nghỉ" },
  walking: { icon: "➜", label: "Đang đi" },
  sitting: { icon: "🪑", label: "Ngồi" },
  working: { icon: "⌨", label: "Làm việc" },
  talking: { icon: "💬", label: "Nói" },
  thinking: { icon: "💭", label: "Suy nghĩ" },
};

export interface RobotProps {
  color: string;
  name: string;
  state: RobotFsmState;
  speechText?: string | null;
  getRuntimeState?: () => RobotFsmState;
}

export function Robot({
  color,
  name,
  state,
  speechText = null,
  getRuntimeState,
}: RobotProps) {
  const [hovered, setHovered] = useState(false);
  const bodyRef = useRef<THREE.Group | null>(null);
  const torsoRef = useRef<THREE.Group | null>(null);
  const headRef = useRef<THREE.Group | null>(null);
  const armLRef = useRef<THREE.Group | null>(null);
  const armRRef = useRef<THREE.Group | null>(null);
  const legLRef = useRef<THREE.Group | null>(null);
  const legRRef = useRef<THREE.Group | null>(null);
  const thinkDotsRef = useRef<THREE.Group | null>(null);

  useRobotAnimation(
    {
      body: bodyRef,
      torso: torsoRef,
      head: headRef,
      armL: armLRef,
      armR: armRRef,
      legL: legLRef,
      legR: legRRef,
      thinkDots: thinkDotsRef,
    },
    getRuntimeState ?? (() => state),
  );

  const isMusicPlaying = useMusicStore((s) => s.isPlaying);
  const badge = isMusicPlaying ? { icon: "🎧", label: "Chill" } : STATE_BADGES[state];

  return (
    <group
      ref={bodyRef}
      scale={1.25}
      name={`robot-${name.toLowerCase()}`}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Torso + upper body */}
      <group ref={torsoRef} name="torso" position={[0, 0.62, 0]}>
        <RoundedBox args={[0.36, 0.34, 0.24]} radius={0.055} castShadow>
          <meshStandardMaterial color="#273142" roughness={0.5} metalness={0.25} />
        </RoundedBox>
        {/* Pelvis / waist collar */}
        <RoundedBox args={[0.3, 0.08, 0.2]} radius={0.025} position={[0, -0.18, 0]}>
          <meshStandardMaterial color="#18202C" roughness={0.6} metalness={0.2} />
        </RoundedBox>
        {/* Accent chest plate */}
        <RoundedBox args={[0.2, 0.14, 0.03]} radius={0.01} position={[0, 0.02, 0.12]}>
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.35}
            roughness={0.35}
            metalness={0.2}
          />
        </RoundedBox>
        {/* Neck cylinder */}
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 0.09, 10]} />
          <meshStandardMaterial color="#18202C" metalness={0.45} roughness={0.45} />
        </mesh>

        {/* Square head with two dark eye rectangles */}
        <group ref={headRef} name="head" position={[0, 0.4, 0]}>
          <RoundedBox args={[0.45, 0.38, 0.38]} radius={0.08} castShadow>
            <meshStandardMaterial color={color} roughness={0.38} metalness={0.22} />
          </RoundedBox>
          {/* Side ear-pods */}
          <mesh position={[-0.245, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.05, 12]} />
            <meshStandardMaterial color="#18202C" metalness={0.5} roughness={0.38} />
          </mesh>
          <mesh position={[0.245, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.065, 0.065, 0.05, 12]} />
            <meshStandardMaterial color="#18202C" metalness={0.5} roughness={0.38} />
          </mesh>
          {/* Small top antenna */}
          <mesh position={[0, 0.22, -0.02]}>
            <cylinderGeometry args={[0.012, 0.016, 0.08, 8]} />
            <meshStandardMaterial color="#18202C" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.27, -0.02]}>
            <sphereGeometry args={[0.026, 8, 8]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
          </mesh>
          {/* Glossy dark visor faceplate */}
          <RoundedBox args={[0.32, 0.2, 0.03]} radius={0.012} position={[0, 0, 0.185]}>
            <meshStandardMaterial color="#121822" roughness={0.18} metalness={0.25} />
          </RoundedBox>
          {/* Left dark eye */}
          <mesh position={[-0.075, 0.01, 0.203]}>
            <boxGeometry args={[0.06, 0.082, 0.01]} />
            <meshStandardMaterial color="#07090D" roughness={0.3} />
          </mesh>
          {/* Right dark eye */}
          <mesh position={[0.075, 0.01, 0.203]}>
            <boxGeometry args={[0.06, 0.082, 0.01]} />
            <meshStandardMaterial color="#07090D" roughness={0.3} />
          </mesh>
        </group>

        {/* Left Arm with shoulder joint + hand */}
        <group ref={armLRef} name="armL" position={[-0.24, 0.1, 0]}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#18202C" metalness={0.4} roughness={0.45} />
          </mesh>
          <RoundedBox args={[0.095, 0.24, 0.095]} radius={0.03} position={[0, -0.13, 0]} castShadow>
            <meshStandardMaterial color="#344155" roughness={0.52} metalness={0.2} />
          </RoundedBox>
          <mesh position={[0, -0.26, 0.01]}>
            <sphereGeometry args={[0.048, 10, 10]} />
            <meshStandardMaterial color="#18202C" roughness={0.5} />
          </mesh>
        </group>

        {/* Right Arm with shoulder joint + hand */}
        <group ref={armRRef} name="armR" position={[0.24, 0.1, 0]}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#18202C" metalness={0.4} roughness={0.45} />
          </mesh>
          <RoundedBox args={[0.095, 0.24, 0.095]} radius={0.03} position={[0, -0.13, 0]} castShadow>
            <meshStandardMaterial color="#344155" roughness={0.52} metalness={0.2} />
          </RoundedBox>
          <mesh position={[0, -0.26, 0.01]}>
            <sphereGeometry args={[0.048, 10, 10]} />
            <meshStandardMaterial color="#18202C" roughness={0.5} />
          </mesh>
        </group>
      </group>

      {/* Left Leg + shoe */}
      <group ref={legLRef} name="legL" position={[-0.1, 0.42, 0]}>
        <RoundedBox args={[0.115, 0.32, 0.125]} radius={0.03} position={[0, -0.17, 0]} castShadow>
          <meshStandardMaterial color="#1E2634" roughness={0.62} metalness={0.18} />
        </RoundedBox>
        <RoundedBox args={[0.13, 0.075, 0.18]} radius={0.025} position={[0, -0.35, 0.025]} castShadow>
          <meshStandardMaterial color="#121720" roughness={0.5} metalness={0.25} />
        </RoundedBox>
      </group>

      {/* Right Leg + shoe */}
      <group ref={legRRef} name="legR" position={[0.1, 0.42, 0]}>
        <RoundedBox args={[0.115, 0.32, 0.125]} radius={0.03} position={[0, -0.17, 0]} castShadow>
          <meshStandardMaterial color="#1E2634" roughness={0.62} metalness={0.18} />
        </RoundedBox>
        <RoundedBox args={[0.13, 0.075, 0.18]} radius={0.025} position={[0, -0.35, 0.025]} castShadow>
          <meshStandardMaterial color="#121720" roughness={0.5} metalness={0.25} />
        </RoundedBox>
      </group>

      {/* Floating thinking dots */}
      <group ref={thinkDotsRef} position={[0, 1.48, 0]} visible={false}>
        {[-0.12, 0, 0.12].map((xPos, idx) => (
          <mesh key={idx} position={[xPos, Math.abs(xPos) * 0.2, 0]}>
            <sphereGeometry args={[0.04, 8, 8]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2} />
          </mesh>
        ))}
      </group>

      {/* Overhead UI: name tag only on hover, speech bubble when active */}
      {(hovered || speechText) && (
        <Html position={[0, 1.68, 0]} center zIndexRange={[10, 0]}>
          <div className="pointer-events-none flex flex-col items-center gap-1 select-none">
            {speechText && (
              <div className="line-clamp-3 max-w-[180px] rounded-lg border border-slate-700 bg-[#1A212C]/95 px-2.5 py-1 text-center text-[8.25px] leading-snug text-slate-100 shadow-lg">
                {speechText}
              </div>
            )}
            {hovered && (
              <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-700/90 bg-[#0F141B]/90 px-2 py-0.5 text-[8.25px] font-medium text-slate-100 shadow">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                <span>{name}</span>
                <span className="text-[7.5px] text-slate-400">
                  {badge.icon} {badge.label}
                </span>
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
