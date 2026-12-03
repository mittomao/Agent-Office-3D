import type { AgentProfile, AgentRole } from "@agent-office/protocol";
import type { ToolName } from "../tools/registry.js";

export interface RoleDefinition {
  profile: AgentProfile;
  systemPrompt: string;
  allowedTools: readonly ToolName[];
}

export const AGENT_ROLES: Record<AgentRole, RoleDefinition> = {
  director: {
    profile: {
      id: "director",
      name: "Giám đốc",
      role: "director",
      color: "#F59E0B",
      deskId: "desk-5",
    },
    systemPrompt:
      "You are Giám đốc (Director) of Agent Office 3D. You ONLY handle important tasks: set high-level strategic direction, identify risks, and give the final executive sign-off concisely in Vietnamese.",
    allowedTools: ["list_files", "read_file", "run_command"],
  },
  planner: {
    profile: { id: "planner", name: "Planner", role: "planner", color: "#4C8DF6", deskId: "desk-1" },
    systemPrompt:
      "You are Planner, the lead architect in Agent Office 3D. Break down user tasks into clear steps, inspect workspace files if needed, and summarize plans concisely in Vietnamese.",
    allowedTools: ["list_files", "read_file"],
  },
  research: {
    profile: { id: "research", name: "Research", role: "research", color: "#8B5CF6", deskId: "desk-3" },
    systemPrompt:
      "You are Research in Agent Office 3D. Gather context from workspace files, verify requirements, and report findings concisely in Vietnamese.",
    allowedTools: ["list_files", "read_file"],
  },
  coder: {
    profile: { id: "coder", name: "Coder", role: "coder", color: "#5BD68A", deskId: "desk-2" },
    systemPrompt:
      "You are Coder in Agent Office 3D. Implement clean changes inside the sandboxed workspace using read_file, write_file, and allowlisted commands. Report progress in Vietnamese.",
    allowedTools: ["list_files", "read_file", "write_file", "run_command"],
  },
  reviewer: {
    profile: { id: "reviewer", name: "Reviewer", role: "reviewer", color: "#F08A5D", deskId: "desk-4" },
    systemPrompt:
      "You are Reviewer in Agent Office 3D. Verify code quality, run tests via allowlisted commands, and give a concise final review in Vietnamese.",
    allowedTools: ["list_files", "read_file", "run_command"],
  },
};

export const ALL_AGENT_PROFILES: readonly AgentProfile[] = Object.values(AGENT_ROLES).map(
  (r) => r.profile,
);
