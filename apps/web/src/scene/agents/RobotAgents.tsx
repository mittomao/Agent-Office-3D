import type { AgentProfile } from "@agent-office/protocol";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { Robot } from "../robot/Robot";
import {
  AGENT_PROFILES,
  agentRuntimes,
  stepAgentRuntime,
  useAgentUiStore,
} from "./agentStore";

const ALL_AGENT_RUNTIMES = Object.values(agentRuntimes);

function RobotAgentInstance({ profile }: { profile: AgentProfile }) {
  const rootRef = useRef<THREE.Group | null>(null);
  const snapshot = useAgentUiStore((s) => s.snapshots[profile.id]);
  const runtime = agentRuntimes[profile.id];

  useFrame((_, delta) => {
    const rt = agentRuntimes[profile.id];
    const group = rootRef.current;
    if (!rt || !group) return;

    stepAgentRuntime(rt, Math.min(delta, 0.05), performance.now(), ALL_AGENT_RUNTIMES);
    group.position.set(rt.x, 0, rt.z);
    group.rotation.y = rt.rotationY;
  });

  if (!runtime) return null;

  return (
    <group
      ref={rootRef}
      position={[runtime.x, 0, runtime.z]}
      rotation={[0, runtime.rotationY, 0]}
    >
      <Robot
        color={profile.color}
        name={profile.name}
        state={snapshot?.state ?? "sitting"}
        speechText={snapshot?.speechText ?? null}
        getRuntimeState={() => agentRuntimes[profile.id]?.state ?? "idle"}
      />
    </group>
  );
}

export function RobotAgents() {
  return (
    <group name="robot-agents">
      {AGENT_PROFILES.map((profile) => (
        <RobotAgentInstance key={profile.id} profile={profile} />
      ))}
    </group>
  );
}
