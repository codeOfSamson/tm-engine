import { NextRequest, NextResponse } from "next/server"
import { eq, and, sql } from "drizzle-orm"
import { randomUUID } from "crypto"
import { db } from "@/lib/db/client"
import { glossaryTerms } from "@/lib/db/schema"
import type { ApiResponse, GlossaryTerm, Paginated } from "@/types"
import { z } from "zod"

const CreateTermSchema = z.object({
  sourceTerm:   z.string().min(1).max(200),
  targetTerm:   z.string().min(1).max(200),
  sourceLocale: z.string().min(2).max(10),
  targetLocale: z.string().min(2).max(10),
})

// ─── GET /api/glossary ─────────────────────────────────────────────────────────
export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse<Paginated<GlossaryTerm>>>> {
  const { searchParams } = new URL(req.url)
  const page     = Math.max(1, Number(searchParams.get("page") ?? 1))
  const pageSize = Math.min(100, Number(searchParams.get("pageSize") ?? 20))
  const sourceLocale = searchParams.get("sourceLocale")
  const targetLocale = searchParams.get("targetLocale")

  const conditions = []
  if (sourceLocale) conditions.push(eq(glossaryTerms.sourceLocale, sourceLocale))
  if (targetLocale) conditions.push(eq(glossaryTerms.targetLocale, targetLocale))

  const [countResult, terms] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(glossaryTerms)
      .where(conditions.length ? and(...conditions) : undefined),
    db.select().from(glossaryTerms)
      .where(conditions.length ? and(...conditions) : undefined)
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .orderBy(glossaryTerms.sourceTerm),
  ])

  const total = Number(countResult[0]?.count ?? 0)

  return NextResponse.json({
    ok: true,
    data: {
      items: terms.map(mapTerm),
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total,
    }
  })
}

// ─── POST /api/glossary ────────────────────────────────────────────────────────
export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse<GlossaryTerm>>> {
  const body = await req.json().catch(() => null)
  const parsed = CreateTermSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid term data", details: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { sourceTerm, targetTerm, sourceLocale, targetLocale } = parsed.data

  const inserted = await db.insert(glossaryTerms).values({
    id: randomUUID(),
    sourceTerm,
    targetTerm,
    sourceLocale,
    targetLocale,
    createdAt: new Date(),
  }).returning()

  return NextResponse.json({ ok: true, data: mapTerm(inserted[0]!) }, { status: 201 })
}

function mapTerm(t: typeof glossaryTerms.$inferSelect): GlossaryTerm {
  return {
    id:           t.id,
    sourceTerm:   t.sourceTerm,
    targetTerm:   t.targetTerm,
    sourceLocale: t.sourceLocale,
    targetLocale: t.targetLocale,
    createdAt:    t.createdAt,
  }
}
