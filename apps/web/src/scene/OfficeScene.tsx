import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useRef, type ComponentRef, type MutableRefObject } from "react";
import { useOfficeThemeStore, type LightingPreset } from "../stores/officeThemeStore";
import { RobotAgents } from "./agents/RobotAgents";
import { BackWalls } from "./furniture/BackWalls";
import { Bookshelf } from "./furniture/Bookshelf";
import { CoffeeBar } from "./furniture/CoffeeBar";
import { Desk } from "./furniture/Desk";
import { FilingCabinet } from "./furniture/FilingCabinet";
import { Floor } from "./furniture/Floor";
import { FloorLamp } from "./furniture/FloorLamp";
import { MeetingTable } from "./furniture/MeetingTable";
import { InstancedOfficeChairs } from "./furniture/OfficeChair";
import { OfficePrinter } from "./furniture/OfficePrinter";
import { InstancedPlants } from "./furniture/Plant";
import { PoolTable } from "./furniture/PoolTable";
import { Rug } from "./furniture/Rug";
import { ServerRack } from "./furniture/ServerRack";
import { Sofa } from "./furniture/Sofa";
import {
  BOOKSHELF,
  CHAIRS,
  COFFEE_BAR,
  DESKS,
  FILING_CABINET,
  FLOOR_LAMP,
  MEETING_TABLE,
  OFFICE_PRINTER,
  PLANTS,
  POOL_TABLE,
  RUGS,
  SERVER_RACK,
  SOFA,
  SOFA_CENTER,
  SOFA_CORNER,
} from "./layout";
import { PerfOverlay, PerfTracker, type PerfStats } from "./PerfOverlay";

const BASE_AZIMUTH = Math.PI / 4;
const MAX_AZIMUTH_DELTA = (25 * Math.PI) / 180;
const PAN_LIMIT = 4.5;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const LIGHTING_CONFIG: Record<
  LightingPreset,
  { ambient: number; ambientColor: string; sun: number; sunColor: string; point: number }
> = {
  sunset: { ambient: 0.6, ambientColor: "#dce8f8", sun: 1.55, sunColor: "#ffd6a5", point: 34 },
  night: { ambient: 0.36, ambientColor: "#93b4e8", sun: 0.75, sunColor: "#7ea8e8", point: 46 },
  day: { ambient: 0.85, ambientColor: "#f1f5f9", sun: 1.75, sunColor: "#fff7ed", point: 22 },
};

function OfficeContents({ statsRef }: { statsRef: MutableRefObject<PerfStats> }) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const lightingPreset = useOfficeThemeStore((s) => s.lightingPreset);
  const qualityPreset = useOfficeThemeStore((s) => s.qualityPreset);
  const showNeonRugs = useOfficeThemeStore((s) => s.showNeonRugs);
  const lightCfg = LIGHTING_CONFIG[lightingPreset];

  const handleControlsChange = () => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.target.x = clamp(controls.target.x, -PAN_LIMIT, PAN_LIMIT);
    controls.target.y = clamp(controls.target.y, -0.5, 1.5);
    controls.target.z = clamp(controls.target.z, -PAN_LIMIT, PAN_LIMIT);
  };

  return (
    <>
      <color attach="background" args={["#0F141B"]} />

      {/* Baked procedural IBL for crisp glass, metal, and visor reflections */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#b8d4ff"
          position={[8, 6, -10]}
          scale={[14, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#ffd49e"
          position={[-8, 6, -6]}
          scale={[10, 6, 1]}
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          color="#e2e8f0"
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[12, 12, 1]}
        />
      </Environment>

      {/* Exactly 4 realtime lights */}
      <ambientLight intensity={lightCfg.ambient} color={lightCfg.ambientColor} />
      <directionalLight
        position={[12, 14, -8]}
        intensity={lightCfg.sun}
        color={lightCfg.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={45}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0004}
      />
      <pointLight
        position={[-5.4, 2.7, -4.8]}
        intensity={lightCfg.point}
        distance={11}
        decay={1.5}
        color="#ffbe73"
      />
      <pointLight
        position={[6.85, 2.1, 6.0]}
        intensity={lightCfg.point}
        distance={10}
        decay={1.5}
        color="#ffb86c"
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minAzimuthAngle={BASE_AZIMUTH - MAX_AZIMUTH_DELTA}
        maxAzimuthAngle={BASE_AZIMUTH + MAX_AZIMUTH_DELTA}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.6}
        minZoom={28}
        maxZoom={90}
        onChange={handleControlsChange}
      />

      {/* Architecture */}
      <Floor />
      {qualityPreset !== "low" && (
        <ContactShadows
          position={[0, 0.016, 0]}
          opacity={0.45}
          scale={22}
          blur={1.8}
          far={2.5}
          resolution={qualityPreset === "high" ? 512 : 256}
          frames={1}
        />
      )}
      <BackWalls />

      {/* Rugs */}
      {RUGS.map((rug) => (
        <Rug
          key={rug.id}
          {...rug}
          borderColor={showNeonRugs ? rug.borderColor : undefined}
        />
      ))}

      {/* Agent desks */}
      {DESKS.map((desk) => (
        <Desk
          key={desk.id}
          position={desk.position}
          rotationY={desk.rotationY}
          screenColor={desk.screenColor}
          roleLabel={desk.roleLabel}
        />
      ))}

      {/* Meeting room, lounge & entertainment */}
      <MeetingTable position={MEETING_TABLE.position} rotationY={MEETING_TABLE.rotationY} />
      <Sofa position={SOFA_CENTER.position} rotationY={SOFA_CENTER.rotationY} />
      <Sofa position={SOFA_CORNER.position} rotationY={SOFA_CORNER.rotationY} showCoffeeTable={false} />
      <Sofa position={SOFA.position} rotationY={SOFA.rotationY} />
      <Bookshelf position={BOOKSHELF.position} rotationY={BOOKSHELF.rotationY} />
      <PoolTable position={POOL_TABLE.position} rotationY={POOL_TABLE.rotationY} />
      <CoffeeBar position={COFFEE_BAR.position} rotationY={COFFEE_BAR.rotationY} />
      <group scale={[0.85, 0.85, 0.85]} position={SERVER_RACK.position} rotation={[0, SERVER_RACK.rotationY, 0]}>
        <ServerRack position={[0, 0, 0]} rotationY={0} />
      </group>
      <group scale={[0.75, 0.75, 0.75]} position={OFFICE_PRINTER.position} rotation={[0, OFFICE_PRINTER.rotationY, 0]}>
        <OfficePrinter position={[0, 0, 0]} rotationY={0} />
      </group>
      <FilingCabinet position={FILING_CABINET.position} rotationY={FILING_CABINET.rotationY} />
      <FloorLamp position={FLOOR_LAMP.position} rotationY={FLOOR_LAMP.rotationY} />

      {/* Instanced repeated items */}
      <InstancedOfficeChairs items={CHAIRS} />
      <InstancedPlants items={PLANTS} />

      {/* Animated Robot Agents */}
      <RobotAgents />

      {import.meta.env.DEV && <PerfTracker statsRef={statsRef} />}

      {qualityPreset === "high" && (
        <EffectComposer multisampling={0}>
          <N8AO aoRadius={0.45} intensity={1.7} distanceFalloff={0.8} />
          <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.65} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
      {qualityPreset === "medium" && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.6} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  );
}

export function OfficeScene() {
  const statsRef = useRef<PerfStats>({ fps: 0, drawCalls: 0, triangles: 0 });
  const qualityPreset = useOfficeThemeStore((s) => s.qualityPreset);
  const dprRange: [number, number] =
    qualityPreset === "low" ? [1, 1] : qualityPreset === "medium" ? [1, 1.5] : [1, 2];

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows={qualityPreset !== "low"}
        dpr={dprRange}
        orthographic
        camera={{ position: [18, 14.5, 18], zoom: 44, near: 0.1, far: 120 }}
      >
        <OfficeContents statsRef={statsRef} />
      </Canvas>
      <PerfOverlay statsRef={statsRef} />
    </div>
  );
}
