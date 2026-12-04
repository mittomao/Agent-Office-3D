import { useOfficeThemeStore } from "../stores/officeThemeStore";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!useOfficeThemeStore.getState().soundEnabled) return null;
  if (!audioCtx) {
    const AudioCtxCtor =
      (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
        .AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;
    audioCtx = new AudioCtxCtor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, durationSec: number, type: OscillatorType = "sine", gainPeak = 0.045): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playUiClick(): void {
  playTone(620, 0.06, "triangle", 0.03);
}

export function playTaskDoneChime(): void {
  playTone(523.25, 0.14, "sine", 0.05);
  setTimeout(() => {
    playTone(659.25, 0.2, "sine", 0.05);
  }, 90);
}

export function playApprovalAlert(): void {
  playTone(440, 0.12, "triangle", 0.06);
  setTimeout(() => {
    playTone(587.33, 0.16, "triangle", 0.06);
  }, 110);
}

export function playAgentPop(): void {
  playTone(740, 0.05, "sine", 0.02);
}
