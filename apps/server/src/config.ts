import path from "node:path";
import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3005),
  HOST: z.string().min(1).default("0.0.0.0"),
  MOCK: z.string().optional(),
  DATABASE_URL: z.string().min(1).default("postgres://postgres:postgres@localhost:5432/agent_office"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6380"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  WORKSPACE_ROOT: z.string().min(1).default("./workspace-sandbox"),
  MAX_TOKENS_PER_TASK: z.coerce.number().int().positive().default(40000),
  TASK_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),
  AUTH_SECRET: z.string().min(1).default("dev-only-office-secret"),
  SANDBOX_MODE: z.enum(["local", "docker"]).default("local"),
  SANDBOX_DOCKER_IMAGE: z.string().min(1).default("node:20-alpine"),
});

export interface ServerConfig {
  port: number;
  host: string;
  mockMode: boolean;
  databaseUrl: string;
  redisUrl: string;
  geminiApiKey: string;
  geminiModel: string;
  workspaceRoot: string;
  maxTokensPerTask: number;
  taskTimeoutMs: number;
  authSecret: string;
  sandboxMode: "local" | "docker";
  sandboxDockerImage: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = EnvSchema.parse(env);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    mockMode: parsed.MOCK === "1" || parsed.MOCK === "true",
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    geminiApiKey: parsed.GEMINI_API_KEY,
    geminiModel: parsed.GEMINI_MODEL,
    workspaceRoot: path.resolve(parsed.WORKSPACE_ROOT),
    maxTokensPerTask: parsed.MAX_TOKENS_PER_TASK,
    taskTimeoutMs: parsed.TASK_TIMEOUT_MS,
    authSecret: parsed.AUTH_SECRET,
    sandboxMode: parsed.SANDBOX_MODE,
    sandboxDockerImage: parsed.SANDBOX_DOCKER_IMAGE,
  };
}
