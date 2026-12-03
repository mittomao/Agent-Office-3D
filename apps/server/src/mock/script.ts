import type { AgentProfile, OfficeEvent } from "@agent-office/protocol";

export const MOCK_AGENTS: readonly AgentProfile[] = [
  { id: "planner", name: "Planner", role: "planner", color: "#4C8DF6", deskId: "desk-1" },
  { id: "coder", name: "Coder", role: "coder", color: "#5BD68A", deskId: "desk-2" },
  { id: "research", name: "Research", role: "research", color: "#8B5CF6", deskId: "desk-3" },
  { id: "reviewer", name: "Reviewer", role: "reviewer", color: "#F08A5D", deskId: "desk-4" },
];

export const MOCK_EVENT_SCRIPT: readonly OfficeEvent[] = [
  {
    type: "task.update",
    taskId: "task-101",
    title: "Phân tích kiến trúc WebSocket thời gian thực",
    status: "todo",
    assigneeId: "planner",
  },
  {
    type: "agent.state",
    agentId: "planner",
    state: "thinking",
  },
  {
    type: "agent.say",
    agentId: "planner",
    to: "research",
    text: "Hãy kiểm tra các mẫu tối ưu độ trễ cho WebSocket.",
  },
  {
    type: "agent.moveTo",
    agentId: "research",
    target: "desk",
  },
  {
    type: "agent.state",
    agentId: "research",
    state: "working",
  },
  {
    type: "tool.call",
    agentId: "research",
    tool: "search_docs",
    status: "start",
    summary: "Tìm tài liệu Fastify WebSocket & Zod",
  },
  {
    type: "tool.call",
    agentId: "research",
    tool: "search_docs",
    status: "end",
    summary: "Đã tổng hợp 3 khuyến nghị hiệu năng",
  },
  {
    type: "agent.say",
    agentId: "research",
    to: "coder",
    text: "Đã có tài liệu chuẩn, sẵn sàng triển khai.",
  },
  {
    type: "task.update",
    taskId: "task-101",
    title: "Phân tích kiến trúc WebSocket thời gian thực",
    status: "running",
    assigneeId: "coder",
  },
  {
    type: "agent.moveTo",
    agentId: "coder",
    target: { x: 2.5, z: -1.5 },
  },
  {
    type: "agent.state",
    agentId: "coder",
    state: "working",
  },
  {
    type: "tool.call",
    agentId: "coder",
    tool: "edit_file",
    status: "start",
    summary: "Cập nhật handler /ws",
  },
  {
    type: "tool.call",
    agentId: "coder",
    tool: "edit_file",
    status: "end",
    summary: "Hoàn tất validate Zod cho gói tin",
  },
  {
    type: "agent.moveTo",
    agentId: "reviewer",
    target: "meeting",
  },
  {
    type: "agent.state",
    agentId: "reviewer",
    state: "thinking",
  },
  {
    type: "tool.call",
    agentId: "reviewer",
    tool: "run_tests",
    status: "start",
    summary: "Chạy kiểm thử protocol & server",
  },
  {
    type: "tool.call",
    agentId: "reviewer",
    tool: "run_tests",
    status: "end",
    summary: "Tất cả kiểm thử đều đạt",
  },
  {
    type: "agent.say",
    agentId: "reviewer",
    to: "planner",
    text: "Code đạt chuẩn, sẵn sàng phát hành.",
  },
  {
    type: "task.update",
    taskId: "task-101",
    title: "Phân tích kiến trúc WebSocket thời gian thực",
    status: "done",
    assigneeId: "reviewer",
  },
  {
    type: "agent.moveTo",
    agentId: "coder",
    target: "lounge",
  },
  {
    type: "agent.state",
    agentId: "coder",
    state: "idle",
  },
  {
    type: "agent.state",
    agentId: "reviewer",
    state: "idle",
  },
];
