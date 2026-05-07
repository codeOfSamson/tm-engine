import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

// ─── Database connection ───────────────────────────────────────────────────────
// We use a connection pool, not a single connection.
// A pool keeps several connections open and reuses them across requests.
// This matters under load — opening a new DB connection for every request
// is expensive (100-300ms each). A pool amortizes that cost.

const pool = new Pool({
  connectionString: process.env["DATABASE_URL"] ?? "postgresql://tm_user:tm_pass@localhost:5432/tm_engine",
  max: 10,          // maximum connections in the pool
  idleTimeoutMillis: 30_000,  // close idle connections after 30s
})

// Singleton pattern: reuse the same db instance across the whole app.
// In Next.js dev mode, hot reloads would create a new pool on every reload
// without this. The `global` trick prevents that.
const globalForDb = global as unknown as { db: ReturnType<typeof drizzle> }

export const db = globalForDb.db || drizzle(pool, { schema })

if (process.env["NODE_ENV"] !== "production") {
  globalForDb.db = db
}
