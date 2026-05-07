import { NextRequest, NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db/client"
import { jobs } from "@/lib/db/schema"
import type { ApiResponse, Job } from "@/types"

// ─── GET /api/jobs/:id ─────────────────────────────────────────────────────────
// The client polls this endpoint to check job progress.
// Returns the current status + how many segments have been processed.
//
// A more advanced version would use Server-Sent Events (SSE) to push updates
// instead of polling. That's a natural next step if you want to extend this.

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
): Promise<NextResponse<ApiResponse<Job>>> {
  const job = await db.select().from(jobs).where(eq(jobs.id, params.id)).limit(1)

  if (job.length === 0) {
    return NextResponse.json({ ok: false, error: "Job not found" }, { status: 404 })
  }

  const j = job[0]!

  return NextResponse.json({
    ok: true,
    data: {
      id: j.id,
      filename: j.filename,
      status: j.status as Job["status"],
      totalSegments: j.totalSegments,
      processedSegments: j.processedSegments,
      errorMessage: j.errorMessage ?? null,
      createdAt: j.createdAt,
      updatedAt: j.updatedAt,
    }
  })
}
