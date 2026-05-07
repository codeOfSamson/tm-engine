import { pgTable, text, real, integer, timestamp, index } from "drizzle-orm/pg-core"

// ─── Database schema ───────────────────────────────────────────────────────────
// Drizzle lets you define your database tables in TypeScript.
// The types you define here are automatically inferred — no duplication.

export const jobs = pgTable("jobs", {
  id:                text("id").primaryKey(),
  filename:          text("filename").notNull(),
  status:            text("status").notNull().default("pending"),  // pending | processing | complete | failed
  totalSegments:     integer("total_segments").notNull().default(0),
  processedSegments: integer("processed_segments").notNull().default(0),
  errorMessage:      text("error_message"),
  createdAt:         timestamp("created_at").notNull().defaultNow(),
  updatedAt:         timestamp("updated_at").notNull().defaultNow(),
})

export const segments = pgTable("segments", {
  id:           text("id").primaryKey(),
  sourceText:   text("source_text").notNull(),
  sourceLocale: text("source_locale").notNull(),   // e.g. "en"
  targetText:   text("target_text"),               // nullable — might not have a translation yet
  targetLocale: text("target_locale").notNull(),   // e.g. "es"
  fileId:       text("file_id").notNull(),
  createdAt:    timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  // This GIN index is what makes pg_trgm fuzzy search fast on large datasets.
  // Without it, every search would scan every row. With it, Postgres builds
  // a trigram index and searches are O(log n) instead of O(n).
  sourceTextIdx: index("segments_source_text_trgm_idx")
    .on(table.sourceText),

  localeIdx: index("segments_locale_idx")
    .on(table.sourceLocale, table.targetLocale),
}))

export const glossaryTerms = pgTable("glossary_terms", {
  id:           text("id").primaryKey(),
  sourceTerm:   text("source_term").notNull(),
  targetTerm:   text("target_term").notNull(),
  sourceLocale: text("source_locale").notNull(),
  targetLocale: text("target_locale").notNull(),
  createdAt:    timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  // Prevent duplicate terms for the same locale pair
  termLocaleIdx: index("glossary_term_locale_idx")
    .on(table.sourceTerm, table.sourceLocale, table.targetLocale),
}))

// Drizzle infers TypeScript types directly from the schema.
// These are the types you use when reading from the DB.
export type DbJob            = typeof jobs.$inferSelect
export type DbSegment        = typeof segments.$inferSelect
export type DbGlossaryTerm   = typeof glossaryTerms.$inferSelect

// These are the types you use when inserting into the DB.
export type NewJob           = typeof jobs.$inferInsert
export type NewSegment       = typeof segments.$inferInsert
export type NewGlossaryTerm  = typeof glossaryTerms.$inferInsert
