import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import * as THREE from "three";
import { useMusicStore } from "../../stores/musicStore";
import type { RobotFsmState } from "../agents/agentStore";

export interface RobotSkeletonRefs {
  body: RefObject<THREE.Group | null>;
  torso: RefObject<THREE.Group | null>;
  head: RefObject<THREE.Group | null>;
  armL: RefObject<THREE.Group | null>;
  armR: RefObject<THREE.Group | null>;
  legL: RefObject<THREE.Group | null>;
  legR: RefObject<THREE.Group | null>;
  thinkDots: RefObject<THREE.Group | null>;
}

const DAMP_SPEED = 10;

export function useRobotAnimation(
  refs: RobotSkeletonRefs,
  getState: () => RobotFsmState,
): void {
  useFrame((clockState, delta) => {
    const t = clockState.clock.elapsedTime;
    const state = getState();

    let targetBodyY = 0;
    let targetTorsoY = 0.62;
    let targetTorsoPitch = 0;
    let targetHeadPitch = 0;
    let targetHeadYaw = 0;
    let targetHeadRoll = 0;
    let targetArmLPitch = 0;
    let targetArmRPitch = 0;
    let targetLegLPitch = 0;
    let targetLegRPitch = 0;

    switch (state) {
      case "idle": {
        targetTorsoY = 0.62 + Math.sin(t * 2.2) * 0.015;
        targetHeadYaw = Math.sin(t * 1.1) * 0.14;
        targetArmLPitch = Math.sin(t * 2.2) * 0.04;
        targetArmRPitch = -Math.sin(t * 2.2) * 0.04;
        break;
      }
      case "walking": {
        const swing = Math.sin(t * 9.5) * 0.65;
        targetBodyY = Math.abs(Math.sin(t * 9.5)) * 0.05;
        targetTorsoPitch = 0.06;
        targetLegLPitch = swing;
        targetLegRPitch = -swing;
        targetArmLPitch = -swing * 0.8;
        targetArmRPitch = swing * 0.8;
        break;
      }
      case "sitting": {
        targetBodyY = 0.0;
        targetLegLPitch = -Math.PI / 2;
        targetLegRPitch = -Math.PI / 2;
        targetArmLPitch = -0.35;
        targetArmRPitch = -0.35;
        targetHeadYaw = Math.sin(t * 0.9) * 0.08;
        break;
      }
      case "working": {
        targetBodyY = 0.0;
        targetTorsoPitch = 0.08;
        targetHeadPitch = 0.1;
        targetLegLPitch = -Math.PI / 2;
        targetLegRPitch = -Math.PI / 2;
        targetArmLPitch = -0.95 + Math.sin(t * 18) * 0.22;
        targetArmRPitch = -0.95 + Math.cos(t * 18) * 0.22;
        break;
      }
      case "talking": {
        targetHeadPitch = Math.sin(t * 8) * 0.14;
        targetHeadYaw = Math.sin(t * 3.5) * 0.18;
        targetArmLPitch = -0.35 + Math.sin(t * 6) * 0.2;
        targetArmRPitch = -0.45 + Math.cos(t * 6) * 0.22;
        break;
      }
      case "thinking": {
        targetHeadRoll = 0.2;
        targetHeadPitch = -0.12;
        targetArmRPitch = -0.85;
        break;
      }
    }

    if (useMusicStore.getState().isPlaying && state !== "walking") {
      targetHeadPitch += Math.sin(t * 5.2) * 0.09;
      targetHeadRoll += Math.sin(t * 2.6) * 0.08;
      targetTorsoY += Math.abs(Math.sin(t * 2.6)) * 0.015;
    }

    const body = refs.body.current;
    const torso = refs.torso.current;
    const head = refs.head.current;
    const armL = refs.armL.current;
    const armR = refs.armR.current;
    const legL = refs.legL.current;
    const legR = refs.legR.current;
    const thinkDots = refs.thinkDots.current;

    if (body) {
      body.position.y = THREE.MathUtils.damp(body.position.y, targetBodyY, DAMP_SPEED, delta);
    }
    if (torso) {
      torso.position.y = THREE.MathUtils.damp(torso.position.y, targetTorsoY, DAMP_SPEED, delta);
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, targetTorsoPitch, DAMP_SPEED, delta);
    }
    if (head) {
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x, targetHeadPitch, DAMP_SPEED, delta);
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y, targetHeadYaw, DAMP_SPEED, delta);
      head.rotation.z = THREE.MathUtils.damp(head.rotation.z, targetHeadRoll, DAMP_SPEED, delta);
    }
    if (armL) {
      armL.rotation.x = THREE.MathUtils.damp(armL.rotation.x, targetArmLPitch, DAMP_SPEED, delta);
    }
    if (armR) {
      armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, targetArmRPitch, DAMP_SPEED, delta);
    }
    if (legL) {
      legL.rotation.x = THREE.MathUtils.damp(legL.rotation.x, targetLegLPitch, DAMP_SPEED, delta);
    }
    if (legR) {
      legR.rotation.x = THREE.MathUtils.damp(legR.rotation.x, targetLegRPitch, DAMP_SPEED, delta);
    }
    if (thinkDots) {
      const showDots = state === "thinking";
      thinkDots.visible = showDots;
      if (showDots) {
        thinkDots.position.y = 1.42 + Math.sin(t * 3.5) * 0.05;
        thinkDots.rotation.y = t * 1.4;
      }
    }
  });
}
