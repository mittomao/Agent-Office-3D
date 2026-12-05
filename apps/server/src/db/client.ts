import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

export type AppDatabase = NodePgDatabase<typeof schema>;

export interface DbConnection {
  db: AppDatabase;
  pool: pg.Pool;
  close: () => Promise<void>;
}

export function createDbConnection(databaseUrl: string): DbConnection {
  const needsSsl = databaseUrl.includes("supabase.com") || databaseUrl.includes("sslmode=require");
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
  const db = drizzle(pool, { schema });
  return {
    db,
    pool,
    close: async () => {
      await pool.end();
    },
  };
}

export async function ensureUserIsolationSchema(pool: pg.Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS user_id TEXT NOT NULL DEFAULT 'user-demo';
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS tasks_user_idx ON tasks (user_id);
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS agent_metrics (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      user_id TEXT NOT NULL DEFAULT 'user-demo',
      agent_id TEXT NOT NULL,
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      steps INTEGER NOT NULL DEFAULT 1,
      tool_calls INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ok',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS agent_metrics_user_idx ON agent_metrics (user_id);
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS agent_metrics_agent_idx ON agent_metrics (agent_id);
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workspace_files (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'user-demo',
      task_id TEXT,
      path TEXT NOT NULL,
      content TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, path)
    );
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS workspace_files_user_idx ON workspace_files (user_id);
  `);
}
