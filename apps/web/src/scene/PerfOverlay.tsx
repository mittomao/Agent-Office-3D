import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState, type MutableRefObject } from "react";

export interface PerfStats {
  fps: number;
  drawCalls: number;
  triangles: number;
}

export function PerfTracker({ statsRef }: { statsRef: MutableRefObject<PerfStats> }) {
  const gl = useThree((state) => state.gl);
  let frames = 0;
  let elapsed = 0;

  useEffect(() => {
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);

  useFrame((_, delta) => {
    frames += 1;
    elapsed += delta;
    if (elapsed >= 0.5) {
      statsRef.current.fps = Math.round(frames / elapsed);
      statsRef.current.drawCalls = gl.info.render.calls;
      statsRef.current.triangles = gl.info.render.triangles;
      frames = 0;
      elapsed = 0;
    }
    gl.info.reset();
  });

  return null;
}

function formatTriangles(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

export function PerfOverlay({ statsRef }: { statsRef: MutableRefObject<PerfStats> }) {
  const [visible, setVisible] = useState(import.meta.env.DEV);
  const [display, setDisplay] = useState<PerfStats>({ fps: 0, drawCalls: 0, triangles: 0 });

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement && target.isContentEditable)
      ) {
        return;
      }
      if (!event.metaKey && !event.ctrlKey && !event.altKey && (event.key === "p" || event.key === "P")) {
        setVisible((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV || !visible) return;
    const timer = window.setInterval(() => {
      setDisplay({ ...statsRef.current });
    }, 300);
    return () => {
      window.clearInterval(timer);
    };
  }, [statsRef, visible]);

  if (!import.meta.env.DEV || !visible) {
    return null;
  }

  const fpsColor =
    display.fps >= 50
      ? "text-[#5BD68A]"
      : display.fps >= 30
        ? "text-[#F59E0B]"
        : "text-rose-400";

  return (
    <div
      aria-label="Chỉ số FPS"
      className="pointer-events-none absolute right-4 top-3 z-20 flex items-center gap-2 rounded-lg border border-slate-700/60 bg-[#0F141B]/75 px-2.5 py-1 font-mono text-[11px] tabular-nums shadow-md backdrop-blur-sm"
    >
      <span className={`font-bold ${fpsColor}`}>
        {display.fps} <span className="text-[9px] font-semibold opacity-80">FPS</span>
      </span>
      <span className="h-2.5 w-px bg-slate-700/80" aria-hidden="true" />
      <span className={display.drawCalls > 150 ? "text-rose-400" : "text-slate-400"}>
        {display.drawCalls} DC
      </span>
      <span className="text-slate-500">·</span>
      <span className="text-slate-400">{formatTriangles(display.triangles)} △</span>
    </div>
  );
}
