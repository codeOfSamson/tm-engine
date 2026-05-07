import type { Config } from "drizzle-kit"

export default {
  schema:    "./src/lib/db/schema.ts",
  out:       "./drizzle",
  dialect:   "postgresql",
  dbCredentials: {
    url: process.env["DATABASE_URL"] ?? "postgresql://tm_user:tm_pass@localhost:5432/tm_engine",
  },
} satisfies Config
