import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { buildServer } from "./app.js";
import { loadConfig } from "./config.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(currentDir, "../../../.env");
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

async function main(): Promise<void> {
  const config = loadConfig();
  const { fastify, mockRunner, closeAll } = await buildServer(config);

  const shutdown = async (): Promise<void> => {
    await closeAll();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });

  await fastify.listen({ port: config.port, host: config.host });
  if (mockRunner) {
    mockRunner.start();
    fastify.log.info("Mock mode enabled: emitting agent events every 2-4s");
  }
}

void main().catch((error: unknown) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
