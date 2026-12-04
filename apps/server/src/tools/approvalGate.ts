import crypto from "node:crypto";
import fs from "node:fs";
import type { OfficeStore } from "../db/eventStore.js";
import { resolveSafePath } from "./workspaceSandbox.js";

export interface ApprovalDecision {
  approved: boolean;
  extraTokens?: number;
}

interface PendingEntry {
  resolve: (decision: ApprovalDecision) => void;
  timer: NodeJS.Timeout;
}

const pendingApprovals = new Map<string, PendingEntry>();

export function needsToolApproval(
  toolName: string,
  rawArgs: unknown,
  workspaceRoot: string,
): { required: true; summary: string } | { required: false } {
  const args = (rawArgs && typeof rawArgs === "object" ? rawArgs : {}) as Record<string, unknown>;

  if (toolName === "run_command") {
    const cmd = typeof args.command === "string" ? args.command : "unknown";
    const cmdArgs = Array.isArray(args.args) ? args.args.map(String).join(" ") : "";
    return {
      required: true,
      summary: `Chạy lệnh: ${cmd}${cmdArgs ? ` ${cmdArgs}` : ""}`,
    };
  }

  if (toolName === "write_file" && typeof args.path === "string") {
    try {
      const targetPath = resolveSafePath(workspaceRoot, args.path);
      if (fs.existsSync(targetPath)) {
        return {
          required: true,
          summary: `Ghi đè file đã tồn tại: ${args.path}`,
        };
      }
    } catch {
      return { required: false };
    }
  }

  return { required: false };
}

export async function requestApprovalDecision(params: {
  taskId: string;
  agentId: string;
  tool: string;
  summary: string;
  store: OfficeStore;
  timeoutMs?: number;
}): Promise<ApprovalDecision> {
  const { taskId, agentId, tool, summary, store, timeoutMs = 60_000 } = params;
  const approvalId = `apr-${crypto.randomUUID().slice(0, 8)}`;

  await store.appendEvent(taskId, {
    type: "approval.request",
    approvalId,
    agentId,
    tool,
    summary,
    status: "pending",
  });

  const decision = await new Promise<ApprovalDecision>((resolve) => {
    const timer = setTimeout(() => {
      if (pendingApprovals.delete(approvalId)) {
        resolve({ approved: false });
      }
    }, timeoutMs);

    pendingApprovals.set(approvalId, { resolve, timer });
  });

  await store.appendEvent(taskId, {
    type: "approval.request",
    approvalId,
    agentId,
    tool,
    summary,
    status: decision.approved ? "approved" : "denied",
  });

  return decision;
}

export async function requestToolApproval(params: {
  taskId: string;
  agentId: string;
  tool: string;
  summary: string;
  store: OfficeStore;
  timeoutMs?: number;
}): Promise<boolean> {
  const decision = await requestApprovalDecision(params);
  return decision.approved;
}

export function resolveToolApproval(
  approvalId: string,
  approved: boolean,
  extraTokens?: number,
): boolean {
  const entry = pendingApprovals.get(approvalId);
  if (!entry) return false;
  clearTimeout(entry.timer);
  pendingApprovals.delete(approvalId);
  entry.resolve({ approved, extraTokens });
  return true;
}
