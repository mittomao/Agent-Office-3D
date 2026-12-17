import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { apiFetch } from "../../lib/api";
import { useEventStore, type ApiTaskSummary } from "../../stores/eventStore";
import { PRESET_MUSIC_TRACKS, useMusicStore } from "../../stores/musicStore";
import { useOfficeThemeStore } from "../../stores/officeThemeStore";
import { AGENT_PROFILES, useAgentUiStore } from "../agents/agentStore";
import { FLOOR_SIZE } from "../layout";
import {
  createLiveCanvasTexture,
  drawCenterAgentWorkScreen,
  drawCompanyMarqueeSign,
  drawMeetingTodoScreen,
  drawTokenTelemetryScreen,
  drawYouTubeMusicScreen,
} from "../textures/liveScreenTextures";
import {
  getNightSkylineTexture,
  getRoleSignTexture,
  getSunsetSkylineTexture,
} from "../textures/proceduralTextures";

const WALL_HEIGHT = 3.2;
const WALL_THICKNESS = 0.2;

const FRAME_COLOR = "#10161F";
const TOP_TRIM_COLOR = "#334155";

export function BackWalls() {
  const halfW = FLOOR_SIZE.width / 2;
  const halfD = FLOOR_SIZE.depth / 2;
  const lightingPreset = useOfficeThemeStore((s) => s.lightingPreset);
  const sunsetSkylineTexture = useMemo(() => getSunsetSkylineTexture(), []);
  const nightSkylineTexture = useMemo(() => getNightSkylineTexture(), []);
  const skylineTexture = lightingPreset === "night" ? nightSkylineTexture : sunsetSkylineTexture;
  const directorDoorSign = useMemo(() => getRoleSignTexture("PHÒNG GIÁM ĐỐC", "#F59E0B"), []);
  const meetingDoorSign = useMemo(() => getRoleSignTexture("PHÒNG HỌP", "#4C8DF6"), []);

  const centerScreen = useMemo(() => createLiveCanvasTexture(512, 256), []);
  const meetingScreen = useMemo(() => createLiveCanvasTexture(512, 256), []);
  const telemetryScreen = useMemo(() => createLiveCanvasTexture(512, 256), []);
  const companyMarquee = useMemo(() => createLiveCanvasTexture(512, 160), []);
  const marqueeScrollRef = useRef(0);
  const marqueeTimerRef = useRef(0);
  const musicPhaseRef = useRef(0);
  const musicTimerRef = useRef(0);
  const initialTasksSyncedRef = useRef(false);

  const isMusicPlaying = useMusicStore((s) => s.isPlaying);
  const musicScreenMode = useMusicStore((s) => s.screenMode);
  const currentTrackId = useMusicStore((s) => s.currentTrackId);
  const customTracks = useMusicStore((s) => s.customTracks);
  const currentTrack = useMemo(
    () =>
      [...customTracks, ...PRESET_MUSIC_TRACKS].find((t) => t.id === currentTrackId) ??
      PRESET_MUSIC_TRACKS[0],
    [customTracks, currentTrackId],
  );
  const showYouTubeScreen =
    musicScreenMode === "youtube" || (musicScreenMode === "auto" && isMusicPlaying);

  const snapshots = useAgentUiStore((s) => s.snapshots);
  const liveTasks = useEventStore((s) => s.tasks);
  const apiTasks = useEventStore((s) => s.apiTasks);
  const agentTools = useEventStore((s) => s.agentTools);
  const setApiTasks = useEventStore((s) => s.setApiTasks);

  useEffect(() => {
    drawCompanyMarqueeSign(companyMarquee.ctx, 0);
    companyMarquee.texture.needsUpdate = true;
    return () => {
      centerScreen.texture.dispose();
      meetingScreen.texture.dispose();
      telemetryScreen.texture.dispose();
      companyMarquee.texture.dispose();
    };
  }, [centerScreen, companyMarquee, meetingScreen, telemetryScreen]);

  useFrame((_, delta) => {
    if (typeof document !== "undefined" && document.hidden) return;

    marqueeScrollRef.current += delta * 110;
    marqueeTimerRef.current += delta;
    if (marqueeTimerRef.current >= 0.033) {
      marqueeTimerRef.current = 0;
      drawCompanyMarqueeSign(companyMarquee.ctx, marqueeScrollRef.current);
      companyMarquee.texture.needsUpdate = true;
    }

    if (showYouTubeScreen && isMusicPlaying && currentTrack) {
      musicPhaseRef.current += delta * 3.2;
      musicTimerRef.current += delta;
      if (musicTimerRef.current >= 0.065) {
        musicTimerRef.current = 0;
        drawYouTubeMusicScreen(centerScreen.ctx, {
          title: currentTrack.title,
          subtitle: currentTrack.subtitle,
          isPlaying: true,
          phase: musicPhaseRef.current,
        });
        centerScreen.texture.needsUpdate = true;
      }
    }
  });

  useEffect(() => {
    let active = true;
    const syncTasks = async () => {
      try {
        const res = await apiFetch("/tasks");
        if (!res.ok) return;
        const data = (await res.json()) as { tasks?: ApiTaskSummary[] };
        if (active && Array.isArray(data.tasks)) {
          setApiTasks(data.tasks);
        }
      } catch {
        // Ignore network errors during background sync
      }
    };
    if (!initialTasksSyncedRef.current) {
      initialTasksSyncedRef.current = true;
      void syncTasks();
      return () => {
        active = false;
      };
    }

    const timer = window.setTimeout(() => {
      void syncTasks();
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [liveTasks, setApiTasks]);

  useEffect(() => {
    const mergedMap = new Map<string, ApiTaskSummary>();
    for (const t of apiTasks) {
      mergedMap.set(t.id, t);
    }
    for (const lt of Object.values(liveTasks)) {
      const existing = mergedMap.get(lt.taskId);
      mergedMap.set(lt.taskId, {
        id: lt.taskId,
        title: lt.title,
        status: lt.status,
        priority: lt.priority ?? existing?.priority,
        assigneeId: lt.assigneeId ?? existing?.assigneeId ?? null,
        tokenBudget: lt.tokenBudget ?? existing?.tokenBudget ?? 40000,
        tokensUsed: lt.tokensUsed ?? existing?.tokensUsed ?? 0,
      });
    }
    const allTasks = Array.from(mergedMap.values());

    // 1. Center screen: YouTube Music or live per-agent current work
    if (showYouTubeScreen && currentTrack) {
      drawYouTubeMusicScreen(centerScreen.ctx, {
        title: currentTrack.title,
        subtitle: currentTrack.subtitle,
        isPlaying: isMusicPlaying,
        phase: musicPhaseRef.current,
      });
    } else {
      const agentRows = AGENT_PROFILES.map((profile) => {
        const snap = snapshots[profile.id];
        const runningTask = allTasks.find(
          (t) => t.status === "running" && t.assigneeId === profile.id,
        );
        const toolText = agentTools[profile.id];
        const taskOrTool =
          runningTask?.title ?? toolText ?? snap?.speechText ?? "Chờ phân công tác vụ";
        return {
          name: profile.name,
          color: profile.color,
          state: snap?.state ?? "idle",
          taskOrTool,
        };
      });
      drawCenterAgentWorkScreen(centerScreen.ctx, agentRows);
    }
    centerScreen.texture.needsUpdate = true;

    // 2. Meeting room screen: todo & running tasks
    const todos = allTasks
      .filter((t) => t.status === "todo" || t.status === "running")
      .map((t) => {
        const assignee = AGENT_PROFILES.find((a) => a.id === t.assigneeId);
        return {
          title: t.title,
          status: t.status as "todo" | "running",
          priority: t.priority,
          assigneeName: assignee?.name ?? "Chưa giao",
        };
      });
    drawMeetingTodoScreen(meetingScreen.ctx, todos);
    meetingScreen.texture.needsUpdate = true;

    // 3. Telemetry screen: live token usage
    const totalUsed = allTasks.reduce((sum, t) => sum + t.tokensUsed, 0);
    const totalBudget =
      allTasks.length > 0 ? allTasks.reduce((sum, t) => sum + t.tokenBudget, 0) : 40000;
    drawTokenTelemetryScreen(telemetryScreen.ctx, totalUsed, totalBudget);
    telemetryScreen.texture.needsUpdate = true;
  }, [
    agentTools,
    apiTasks,
    centerScreen,
    currentTrack,
    isMusicPlaying,
    liveTasks,
    meetingScreen,
    showYouTubeScreen,
    snapshots,
    telemetryScreen,
  ]);

  return (
    <group name="office-walls">
      {/* Back-Left solid wall (x = -8): KPI Monitor + Clock + Coffee Bar */}
      <group position={[-halfW + WALL_THICKNESS / 2, 0, 0]}>
        <mesh position={[0, WALL_HEIGHT / 2, 0]} receiveShadow castShadow>
          <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, FLOOR_SIZE.depth]} />
          <meshStandardMaterial color="#1E2430" roughness={0.78} metalness={0.1} />
        </mesh>
        <mesh position={[0, WALL_HEIGHT + 0.03, 0]}>
          <boxGeometry args={[WALL_THICKNESS + 0.04, 0.06, FLOOR_SIZE.depth]} />
          <meshStandardMaterial color={TOP_TRIM_COLOR} roughness={0.5} />
        </mesh>

        {/* Wall-mounted Meeting Room Presentation Display (z = -4.8) */}
        <group position={[WALL_THICKNESS / 2 + 0.04, 1.9, -4.8]} rotation={[0, Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.95, 1.05, 0.06]} />
            <meshStandardMaterial color="#0A0F18" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.035]}>
            <planeGeometry args={[1.84, 0.94]} />
            <meshStandardMaterial
              map={meetingScreen.texture}
              emissiveMap={meetingScreen.texture}
              emissive="#FFFFFF"
              emissiveIntensity={1.15}
              roughness={0.25}
            />
          </mesh>
        </group>

        {/* Wall-mounted Telemetry / KPI Monitor ("81.7% còn lại") above Server Rack */}
        <group position={[WALL_THICKNESS / 2 + 0.04, 2.48, 2.5]} rotation={[0, Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.95, 1.05, 0.06]} />
            <meshStandardMaterial color="#0A0F18" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.035]}>
            <planeGeometry args={[1.84, 0.94]} />
            <meshStandardMaterial
              map={telemetryScreen.texture}
              emissiveMap={telemetryScreen.texture}
              emissive="#FFFFFF"
              emissiveIntensity={1.15}
              roughness={0.25}
            />
          </mesh>
        </group>

        {/* Company neon sign "Mao Office" above entrance door */}
        <group position={[WALL_THICKNESS / 2 + 0.04, 2.7, 6.1]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <boxGeometry args={[1.44, 0.5, 0.05]} />
            <meshStandardMaterial color="#090E17" roughness={0.65} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.028]}>
            <planeGeometry args={[1.38, 0.45]} />
            <meshBasicMaterial map={companyMarquee.texture} />
          </mesh>
        </group>

        {/* Entrance door at far-left corner edge (z = 6.1) */}
        <group position={[WALL_THICKNESS / 2 + 0.02, 1.15, 6.1]} rotation={[0, Math.PI / 2, 0]}>
          {/* Dark aluminum door frame */}
          <mesh>
            <boxGeometry args={[1.18, 2.3, 0.08]} />
            <meshStandardMaterial color="#0F172A" metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Warm wood/slate door leaf */}
          <mesh position={[0, -0.02, 0.02]}>
            <boxGeometry args={[1.02, 2.18, 0.05]} />
            <meshStandardMaterial color="#334155" roughness={0.65} metalness={0.15} />
          </mesh>
          {/* Frosted glass vertical vision panel */}
          <mesh position={[0.24, 0.12, 0.05]}>
            <planeGeometry args={[0.24, 1.35]} />
            <meshStandardMaterial color="#94A3B8" opacity={0.65} transparent roughness={0.6} />
          </mesh>
          {/* Silver door handle */}
          <mesh position={[-0.36, -0.1, 0.065]}>
            <boxGeometry args={[0.14, 0.035, 0.04]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.2} />
          </mesh>
        </group>
      </group>

      {/* Back-Right wall behind Meeting Room (z = -7, x = -8 to -2.8) */}
      <mesh
        position={[-5.4, WALL_HEIGHT / 2, -halfD + WALL_THICKNESS / 2]}
        receiveShadow
        castShadow
      >
        <boxGeometry args={[5.2, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#1E2430" roughness={0.78} metalness={0.1} />
      </mesh>
      <mesh position={[-5.4, WALL_HEIGHT + 0.03, -halfD + WALL_THICKNESS / 2]}>
        <boxGeometry args={[5.2, 0.06, WALL_THICKNESS + 0.04]} />
        <meshStandardMaterial color={TOP_TRIM_COLOR} roughness={0.5} />
      </mesh>

      {/* Full-height Panoramic Sunset Skyline Window (z = -7, x = -2.8 to 8.0) */}
      <group position={[2.6, WALL_HEIGHT / 2, -halfD + WALL_THICKNESS / 2]}>
        <mesh position={[0, 1.44, 0]}>
          <boxGeometry args={[10.8, 0.32, WALL_THICKNESS]} />
          <meshStandardMaterial color="#1E2430" roughness={0.75} />
        </mesh>
        <mesh position={[0, -1.42, 0]}>
          <boxGeometry args={[10.8, 0.36, WALL_THICKNESS]} />
          <meshStandardMaterial color="#1E2430" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.02, -0.02]}>
          <planeGeometry args={[10.6, 2.55]} />
          <meshStandardMaterial
            map={skylineTexture}
            emissiveMap={skylineTexture}
            emissive="#FFFFFF"
            emissiveIntensity={1.15}
            roughness={0.25}
          />
        </mesh>
        {[-5.2, -2.6, 0, 2.6, 5.2].map((xPos) => (
          <mesh key={xPos} position={[xPos, 0.02, 0.04]}>
            <boxGeometry args={[0.07, 2.55, 0.12]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Large Stand-Mounted Center Screen along Back-Left Wall (x = -7.35, z = -0.35) */}
      <group position={[-7.35, 0, -0.35]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[-0.75, 0.8, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.6, 8]} />
          <meshStandardMaterial color="#10161F" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.75, 0.8, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 1.6, 8]} />
          <meshStandardMaterial color="#10161F" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.82, 0]} castShadow>
          <boxGeometry args={[2.35, 1.22, 0.07]} />
          <meshStandardMaterial color="#090E17" roughness={0.35} metalness={0.45} />
        </mesh>
        <mesh position={[0, 1.82, 0.04]}>
          <planeGeometry args={[2.22, 1.1]} />
          <meshStandardMaterial
            map={centerScreen.texture}
            emissiveMap={centerScreen.texture}
            emissive="#FFFFFF"
            emissiveIntensity={1.2}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Top-Left Glass Meeting Room: right frosted glass partition (x = -2.8, z = -6.8..-4.2; doorway -4.2..-2.6) */}
      <group position={[-2.8, WALL_HEIGHT / 2, -5.5]}>
        <mesh>
          <boxGeometry args={[0.03, WALL_HEIGHT - 0.12, 2.6]} />
          <meshStandardMaterial
            color="#7C98B6"
            transparent
            opacity={0.52}
            roughness={0.72}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2 - 0.05, 0]}>
          <boxGeometry args={[0.09, 0.08, 2.68]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, -WALL_HEIGHT / 2 + 0.04, 0]}>
          <boxGeometry args={[0.09, 0.08, 2.68]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {[-1.25, 0, 1.25].map((zPos) => (
          <mesh key={zPos} position={[0, 0, zPos]}>
            <boxGeometry args={[0.07, WALL_HEIGHT - 0.08, 0.06]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Top-Left Glass Meeting Room: front frosted glass partition (z = -2.6, x = -7.8..-2.8) */}
      <group position={[-5.3, WALL_HEIGHT / 2, -2.6]}>
        <mesh>
          <boxGeometry args={[5.0, WALL_HEIGHT - 0.12, 0.03]} />
          <meshStandardMaterial
            color="#7C98B6"
            transparent
            opacity={0.52}
            roughness={0.72}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2 - 0.05, 0]}>
          <boxGeometry args={[5.08, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, -WALL_HEIGHT / 2 + 0.04, 0]}>
          <boxGeometry args={[5.08, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {[-2.45, 0, 2.45].map((xPos) => (
          <mesh key={xPos} position={[xPos, 0, 0]}>
            <boxGeometry args={[0.06, WALL_HEIGHT - 0.08, 0.07]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Meeting Room doorway header + "PHÒNG HỌP" sign (x = -2.8, z = -4.2..-2.6) */}
      <group position={[-2.8, 2.7, -3.4]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[1.65, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.18, 0.44, 0.05]} />
          <meshStandardMaterial color="#090E17" roughness={0.45} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[1.12, 0.4]} />
          <meshStandardMaterial
            map={meetingDoorSign}
            emissiveMap={meetingDoorSign}
            emissive="#FFFFFF"
            emissiveIntensity={1.15}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Warm hanging pendant dome lamp inside Top-Left Glass Meeting Room */}
      <group position={[-5.4, 2.85, -4.8]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.7, 6]} />
          <meshStandardMaterial color="#10161F" />
        </mesh>
        <mesh>
          <coneGeometry args={[0.28, 0.2, 16, 1, true]} />
          <meshStandardMaterial color="#D97706" roughness={0.35} metalness={0.4} side={2} />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial color="#FEF3C7" emissive="#FBBF24" emissiveIntensity={2.0} />
        </mesh>
      </group>

      {/* Director Private Frosted Glass Office: left partition (x = 3.2, z = -6.8..-2.2) */}
      <group position={[3.2, WALL_HEIGHT / 2, -4.5]}>
        <mesh>
          <boxGeometry args={[0.03, WALL_HEIGHT - 0.12, 4.6]} />
          <meshStandardMaterial
            color="#7C98B6"
            transparent
            opacity={0.52}
            roughness={0.72}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2 - 0.05, 0]}>
          <boxGeometry args={[0.09, 0.08, 4.68]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, -WALL_HEIGHT / 2 + 0.04, 0]}>
          <boxGeometry args={[0.09, 0.08, 4.68]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {[-2.25, 0, 2.25].map((zPos) => (
          <mesh key={zPos} position={[0, 0, zPos]}>
            <boxGeometry args={[0.07, WALL_HEIGHT - 0.08, 0.06]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Director Private Frosted Glass Office: front partition (z = -2.2, x = 4.8..7.9; doorway 3.2..4.8) */}
      <group position={[6.35, WALL_HEIGHT / 2, -2.2]}>
        <mesh>
          <boxGeometry args={[3.1, WALL_HEIGHT - 0.12, 0.03]} />
          <meshStandardMaterial
            color="#7C98B6"
            transparent
            opacity={0.52}
            roughness={0.72}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, WALL_HEIGHT / 2 - 0.05, 0]}>
          <boxGeometry args={[3.16, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh position={[0, -WALL_HEIGHT / 2 + 0.04, 0]}>
          <boxGeometry args={[3.16, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        {[-1.5, 0, 1.5].map((xPos) => (
          <mesh key={xPos} position={[xPos, 0, 0]}>
            <boxGeometry args={[0.06, WALL_HEIGHT - 0.08, 0.07]} />
            <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Director doorway header + "PHÒNG GIÁM ĐỐC" sign */}
      <group position={[4.0, 2.7, -2.2]}>
        <mesh position={[0, 0.45, 0]}>
          <boxGeometry args={[1.65, 0.08, 0.09]} />
          <meshStandardMaterial color={FRAME_COLOR} metalness={0.55} roughness={0.35} />
        </mesh>
        <mesh>
          <boxGeometry args={[1.38, 0.44, 0.05]} />
          <meshStandardMaterial color="#090E17" roughness={0.45} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.028]}>
          <planeGeometry args={[1.32, 0.4]} />
          <meshStandardMaterial
            map={directorDoorSign}
            emissiveMap={directorDoorSign}
            emissive="#FFFFFF"
            emissiveIntensity={1.15}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  );
}
