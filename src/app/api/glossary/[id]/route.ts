import { NextRequest, NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db/client"
import { glossaryTerms } from "@/lib/db/schema"
import type { ApiResponse } from "@/types"

// ─── DELETE /api/glossary/:id ──────────────────────────────────────────────────
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse<ApiResponse<{ deleted: boolean }>>> {
  const existing = await db.select().from(glossaryTerms)
    .where(eq(glossaryTerms.id, params.id))
    .limit(1)

  if (existing.length === 0) {
    return NextResponse.json({ ok: false, error: "Term not found" }, { status: 404 })
  }

  await db.delete(glossaryTerms).where(eq(glossaryTerms.id, params.id))

  return NextResponse.json({ ok: true, data: { deleted: true } })
}
