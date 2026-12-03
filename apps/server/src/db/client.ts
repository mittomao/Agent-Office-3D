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
