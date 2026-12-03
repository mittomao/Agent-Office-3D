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

export function PerfOverlay({ statsRef }: { statsRef: MutableRefObject<PerfStats> }) {
  const [visible, setVisible] = useState(import.meta.env.DEV);
  const [display, setDisplay] = useState<PerfStats>({ fps: 0, drawCalls: 0, triangles: 0 });

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "p" || event.key === "P") {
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

  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-30 rounded-lg border border-slate-700/80 bg-[#1A212C]/90 px-3.5 py-2.5 font-mono text-xs text-slate-200 shadow-lg backdrop-blur">
      <div className="mb-1 text-[10px] uppercase tracking-wider text-[#4C8DF6]">
        Hiệu năng (Phím P)
      </div>
      <div className="flex gap-4">
        <span>FPS: {display.fps}</span>
        <span className={display.drawCalls > 150 ? "text-rose-400" : "text-[#5BD68A]"}>
          Draw calls: {display.drawCalls}
        </span>
        <span>Triangles: {display.triangles.toLocaleString("en-US")}</span>
      </div>
    </div>
  );
}
