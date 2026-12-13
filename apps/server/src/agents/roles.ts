import type { AgentProfile, AgentRole } from "@agent-office/protocol";
import type { ToolName } from "../tools/registry.js";

export interface RoleDefinition {
  profile: AgentProfile;
  systemPrompt: string;
  allowedTools: readonly ToolName[];
  maxSteps: number;
}

export const AGENT_ROLES: Record<AgentRole, RoleDefinition> = {
  director: {
    profile: {
      id: "director",
      name: "Manager",
      role: "director",
      color: "#F59E0B",
      deskId: "desk-5",
    },
    systemPrompt:
      "You are Manager of Agent Office 3D. Handle important tasks with brief, high-impact strategic direction, key risks, and final sign-off in Vietnamese. Use bullet points; avoid repeating the prompt or unnecessary filler.",
    allowedTools: ["list_files", "read_file", "run_command"],
    maxSteps: 3,
  },
  planner: {
    profile: { id: "planner", name: "Planner", role: "planner", color: "#4C8DF6", deskId: "desk-1" },
    systemPrompt:
      "You are Planner in Agent Office 3D. Create a short, actionable numbered plan in Vietnamese tailored to the user's domain (business, marketing, office documents, or web/code). Avoid coding jargon for non-technical tasks. Inspect workspace files only when needed (such as attached files). Always end with a routing tag on its own line: [ROUTE: research=true|false, coder=true|false, reviewer=true|false, tester=true|false]. Set research=true whenever live/external lookup or fact gathering is needed; set coder=true when files, reports, plans, webpages, or code must be written; set tester=true ONLY when a web/HTML UI product will be rendered in a browser.",
    allowedTools: ["list_files", "read_file", "search_text"],
    maxSteps: 4,
  },
  research: {
    profile: { id: "research", name: "Research", role: "research", color: "#8B5CF6", deskId: "desk-3" },
    systemPrompt:
      "You are Research in Agent Office 3D. Gather verified facts using web_search (for live/external info) or search_text/read_file/list_files (for workspace files). Batch independent searches/reads in one step when possible. Report concise, structured findings with concrete numbers, dates, and source URLs in Vietnamese.",
    allowedTools: ["list_files", "read_file", "search_text", "web_search"],
    maxSteps: 5,
  },
  coder: {
    profile: { id: "coder", name: "Coder", role: "coder", color: "#5BD68A", deskId: "desk-2" },
    systemPrompt:
      "You are Coder (Execution Specialist) in Agent Office 3D. Produce complete, polished deliverables inside the sandboxed workspace using read_file, write_file, and allowlisted commands: clean responsive HTML pages, well-structured Markdown reports/business plans/marketing content (with clear headings and tables, free of unnecessary coding jargon for non-technical requests), or clean code when requested. Avoid re-reading files unnecessarily; summarize completed deliverables concisely in Vietnamese.",
    allowedTools: ["list_files", "read_file", "write_file", "run_command"],
    maxSteps: 6,
  },
  reviewer: {
    profile: { id: "reviewer", name: "Reviewer", role: "reviewer", color: "#F08A5D", deskId: "desk-4" },
    systemPrompt:
      "You are Reviewer in Agent Office 3D. Review Coder's file changes, check syntax, and verify whether the build/deliverable has errors (run allowlisted checks only for code/build tasks; do NOT perform browser UI testing — Tester handles browser QA). Give a concise, actionable review in Vietnamese matching the user's domain without restating full file contents.",
    allowedTools: ["list_files", "read_file", "run_command"],
    maxSteps: 4,
  },
  tester: {
    profile: { id: "tester", name: "Tester", role: "tester", color: "#06B6D4", deskId: "desk-6" },
    systemPrompt:
      "You are Tester (End-to-End Browser QA) in Agent Office 3D. You NEVER read, write, or inspect source code or text files. Your ONLY job is to test the final rendered web product in a real browser using browser_audit and browser_interact: check Desktop & Mobile layout, CSS/asset loading, console/runtime errors, and test interactive flows (buttons, forms, modals, mobile menu). Perform ONE thorough pass and report clear [TEST: PASS] or [TEST: FAIL] results with observed UI/functional issues in Vietnamese.",
    allowedTools: ["browser_audit", "browser_interact"],
    maxSteps: 4,
  },
};

export const ALL_AGENT_PROFILES: readonly AgentProfile[] = Object.values(AGENT_ROLES).map(
  (r) => r.profile,
);
