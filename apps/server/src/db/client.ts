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
}
