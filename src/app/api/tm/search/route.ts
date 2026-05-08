import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { glossaryTerms } from "@/lib/db/schema";
import type { ApiResponse, TmMatch } from "@/types";
import { z } from "zod";

// ─── GET /api/tm/search ────────────────────────────────────────────────────────
// The core feature: given a source string, find similar past translations.
//
// Uses pg_trgm's `similarity()` function, which:
//   1. Breaks both strings into trigrams (3-character sequences)
//      e.g. "cat" → {" ca", "cat", "at "}
//   2. Computes (shared trigrams) / (total unique trigrams)
//   3. Returns a score from 0.0 to 1.0
//
// This is significantly better than simple string equality for translation memory
// because "Click here to continue" and "Click here to proceed" share most trigrams
// and get a high similarity score (~0.75), making the old translation reusable.

const SearchSchema = z.object({
  q: z.string().min(1).max(1000),
  sourceLocale: z.string().default("en"),
  targetLocale: z.string().default("es"),
  threshold: z.coerce.number().min(0).max(1).default(0.3), // minimum similarity score
  limit: z.coerce.number().min(1).max(50).default(10),
});

export async function GET(
  req: NextRequest,
): Promise<NextResponse<ApiResponse<TmMatch[]>>> {
  const { searchParams } = new URL(req.url);
  console.log(searchParams);
  const parsed = SearchSchema.safeParse({
    q: searchParams.get("q"),
    sourceLocale: searchParams.get("sourceLocale"),
    targetLocale: searchParams.get("targetLocale"),
    // threshold: searchParams.get("threshold"),
    // limit: searchParams.get("limit"),
  });

  console.log(parsed);

  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "Invalid parameters",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const { q, sourceLocale, targetLocale, threshold, limit } = parsed.data;

  // Raw SQL for the pg_trgm similarity function.
  // Drizzle doesn't have a built-in wrapper for pg_trgm, so we drop to sql``
  // The `sql` tagged template from Drizzle safely parameterizes values (no SQL injection).
  const results = await db.execute(sql`
    SELECT
      id,
      source_text,
      source_locale,
      target_text,
      target_locale,
      file_id,
      created_at,
      similarity(source_text, ${q}) AS similarity_score
    FROM segments
    WHERE
      source_locale  = ${sourceLocale}
      AND target_locale  = ${targetLocale}
      AND target_text IS NOT NULL
      AND similarity(source_text, ${q}) > ${threshold}
    ORDER BY similarity_score DESC
    LIMIT ${limit}
  `);

  // Check glossary terms against the query
  const glossary = await db
    .select()
    .from(glossaryTerms)
    .where(
      sql`source_locale = ${sourceLocale} AND target_locale = ${targetLocale}`,
    );

  const matches: TmMatch[] = results.rows.map((row: any) => {
    // Find any glossary terms that appear in this match's source text
    const flags = glossary
      .filter((term) =>
        row.source_text.toLowerCase().includes(term.sourceTerm.toLowerCase()),
      )
      .map((term) => `"${term.sourceTerm}" → "${term.targetTerm}"`);

    return {
      segment: {
        id: row.id,
        sourceText: row.source_text,
        sourceLocale: row.source_locale,
        targetText: row.target_text,
        targetLocale: row.target_locale,
        fileId: row.file_id,
        createdAt: new Date(row.created_at),
      },
      similarity: Number(Number(row.similarity_score).toFixed(2)),
      glossaryFlags: flags,
    };
  });

  return NextResponse.json({ ok: true, data: matches });
}
