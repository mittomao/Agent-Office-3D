import * as THREE from "three";
import type { RobotFsmState } from "../agents/agentStore";

export interface AgentWorkRow {
  name: string;
  color: string;
  state: RobotFsmState;
  taskOrTool: string;
}

export interface TodoScreenItem {
  title: string;
  status: "todo" | "running";
  priority?: "normal" | "important";
  assigneeName: string;
}

const STATE_BADGE: Record<RobotFsmState, { label: string; bg: string; fg: string }> = {
  working: { label: "Đang làm", bg: "#14532D", fg: "#4ADE80" },
  thinking: { label: "Đang nghĩ", bg: "#1E3A8A", fg: "#93C5FD" },
  walking: { label: "Đang đi", bg: "#4C1D95", fg: "#C4B5FD" },
  talking: { label: "Đang họp", bg: "#7C2D12", fg: "#FDBA74" },
  sitting: { label: "Sẵn sàng", bg: "#1E293B", fg: "#CBD5E1" },
  idle: { label: "Nghỉ", bg: "#1E293B", fg: "#94A3B8" },
};

export function createLiveCanvasTexture(width = 512, height = 256): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, ctx, texture };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function drawCenterAgentWorkScreen(
  ctx: CanvasRenderingContext2D | null,
  rows: readonly AgentWorkRow[],
): void {
  if (!ctx) return;
  ctx.fillStyle = "#060D1A";
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = "#1E3A5F";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 508, 252);

  // Header
  ctx.fillStyle = "#0F1B2E";
  ctx.fillRect(4, 4, 504, 34);
  ctx.fillStyle = "#38BDF8";
  ctx.beginPath();
  ctx.arc(22, 21, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 15px "Space Grotesk", Arial, sans-serif';
  ctx.fillText("CÔNG VIỆC NHÂN VIÊN • THỜI GIAN THỰC", 36, 26);

  rows.slice(0, 5).forEach((row, idx) => {
    const y = 46 + idx * 41;
    ctx.fillStyle = idx % 2 === 0 ? "#0B1526" : "#0E1A2E";
    ctx.fillRect(12, y, 488, 35);

    // Role color indicator
    ctx.fillStyle = row.color;
    ctx.fillRect(12, y, 5, 35);

    // Agent name
    ctx.fillStyle = "#F1F5F9";
    ctx.font = '700 14px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(row.name, 26, y + 22);

    // State badge
    const badge = STATE_BADGE[row.state];
    ctx.fillStyle = badge.bg;
    ctx.fillRect(118, y + 7, 82, 21);
    ctx.fillStyle = badge.fg;
    ctx.font = '700 12px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(badge.label, 125, y + 21);

    // Current task or tool
    ctx.fillStyle = "#CBD5E1";
    ctx.font = '500 13px "Space Grotesk", Arial, sans-serif';
    const label = truncateText(ctx, row.taskOrTool, 280);
    ctx.fillText(label, 210, y + 22);
  });
}

export function drawMeetingTodoScreen(
  ctx: CanvasRenderingContext2D | null,
  todos: readonly TodoScreenItem[],
): void {
  if (!ctx) return;
  ctx.fillStyle = "#070E1C";
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 508, 252);

  // Header
  ctx.fillStyle = "#111C31";
  ctx.fillRect(4, 4, 504, 36);
  ctx.fillStyle = "#F59E0B";
  ctx.font = '800 15px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(`CÔNG VIỆC CẦN LÀM (${String(todos.length)})`, 18, 27);

  if (todos.length === 0) {
    ctx.fillStyle = "#64748B";
    ctx.font = '600 16px "Space Grotesk", Arial, sans-serif';
    ctx.fillText("Hiện chưa có công việc cần làm.", 120, 140);
    return;
  }

  todos.slice(0, 5).forEach((item, idx) => {
    const y = 48 + idx * 40;
    ctx.fillStyle = "#0D1729";
    ctx.fillRect(12, y, 488, 34);

    const isRunning = item.status === "running";
    const isImportant = item.priority === "important";
    const tagColor = isRunning ? "#3B82F6" : isImportant ? "#F59E0B" : "#64748B";
    const tagText = isRunning ? "ĐANG CHẠY" : isImportant ? "ƯU TIÊN" : "CẦN LÀM";

    ctx.fillStyle = tagColor;
    ctx.fillRect(18, y + 7, 78, 20);
    ctx.fillStyle = "#060D1A";
    ctx.font = '800 11px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(tagText, 24, y + 21);

    ctx.fillStyle = "#F1F5F9";
    ctx.font = '600 13px "Space Grotesk", Arial, sans-serif';
    const title = truncateText(ctx, item.title, 285);
    ctx.fillText(title, 106, y + 21);

    ctx.fillStyle = "#94A3B8";
    ctx.font = '600 12px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(item.assigneeName, 405, y + 21);
  });
}

export function drawTokenTelemetryScreen(
  ctx: CanvasRenderingContext2D | null,
  tokensUsed: number,
  tokenBudget: number,
): void {
  if (!ctx) return;
  ctx.fillStyle = "#080D16";
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  const safeBudget = Math.max(tokenBudget, 1);
  const ratio = Math.min(1, tokensUsed / safeBudget);
  const remainingPct = Math.max(0, (1 - ratio) * 100);
  const barColor = ratio > 0.9 ? "#F43F5E" : ratio > 0.7 ? "#F59E0B" : "#4ADE80";

  ctx.fillStyle = "#94A3B8";
  ctx.font = '700 16px "Space Grotesk", Arial, sans-serif';
  ctx.fillText("BẢNG HIỆU SUẤT • SỐ TOKEN TIÊU THỤ", 26, 40);

  ctx.fillStyle = barColor;
  ctx.font = '800 56px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(tokensUsed.toLocaleString("en-US"), 26, 114);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = '600 20px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(`/ ${safeBudget.toLocaleString("en-US")} tokens`, 26, 148);

  // Progress bar track
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(26, 170, 460, 22);
  ctx.fillStyle = barColor;
  ctx.fillRect(26, 170, Math.max(6, Math.round(460 * ratio)), 22);

  ctx.fillStyle = "#94A3B8";
  ctx.font = '600 15px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(`Ngân sách còn lại: ${remainingPct.toFixed(1)}%`, 26, 224);
}

export function drawCompanyMarqueeSign(
  ctx: CanvasRenderingContext2D | null,
  scrollPx: number,
  text = "MAO OFFICE  •  VĂN PHÒNG AI AGENT  •  ",
): void {
  if (!ctx) return;
  const w = 512;
  const h = 160;

  ctx.fillStyle = "#080D16";
  ctx.fillRect(0, 0, w, h);

  const drawRoundedRect = (x: number, y: number, rw: number, rh: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + rw - r, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
    ctx.lineTo(x + rw, y + rh - r);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    ctx.lineTo(x + r, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Clip scrolling text inside inner neon frame
  ctx.save();
  drawRoundedRect(24, 24, 464, 112, 16);
  ctx.clip();

  ctx.font = '800 54px "Space Grotesk", Arial, sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const textWidth = Math.max(ctx.measureText(text).width, 1);
  const offset = ((scrollPx % textWidth) + textWidth) % textWidth;

  ctx.fillStyle = "#E0F2FE";
  for (let x = -offset; x < w; x += textWidth) {
    ctx.fillText(text, x, 82);
  }
  ctx.restore();

  // Outer neon border
  ctx.strokeStyle = "#38BDF8";
  ctx.lineWidth = 8;
  drawRoundedRect(10, 10, 492, 140, 26);
  ctx.stroke();

  // Inner bright ring
  ctx.strokeStyle = "#93C5FD";
  ctx.lineWidth = 3;
  drawRoundedRect(22, 22, 468, 116, 18);
  ctx.stroke();
}
