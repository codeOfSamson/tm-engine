import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { db } from "@/lib/db/client"
import { jobs } from "@/lib/db/schema"
import { getParser, isSupportedFile } from "@/lib/parsers"
import { processFileStream } from "@/lib/stream/processor"
import type { ApiResponse, Job } from "@/types"

// ─── POST /api/jobs ────────────────────────────────────────────────────────────
// Accepts a file upload, creates a job, and starts processing in the background.
//
// The key design decision: we return the jobId immediately (202 Accepted)
// rather than waiting for processing to finish (which could take minutes
// for a large file and would time out the HTTP request).
//
// The client then polls GET /api/jobs/:id to check progress.

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse<{ jobId: string }>>> {
  const formData = await req.formData()
  const file = formData.get("file")
  const sourceLocale = formData.get("sourceLocale")?.toString() ?? "en"
  const targetLocale = formData.get("targetLocale")?.toString() ?? "es"

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "No file provided" }, { status: 400 })
  }

  if (!isSupportedFile(file.name)) {
    return NextResponse.json(
      { ok: false, error: `Unsupported file type. Use .json or .po` },
      { status: 400 }
    )
  }

  // Create the job record first, so we have an ID to return
  const jobId = randomUUID()
  await db.insert(jobs).values({
    id: jobId,
    filename: file.name,
    status: "pending",
    totalSegments: 0,
    processedSegments: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  // Read file content
  const content = await file.text()
  const parser = getParser(file.name)

  // Start processing in the background.
  // `waitUntil` tells Next.js "keep this function alive until this promise resolves"
  // even after the response has been sent. Without it, serverless environments
  // can kill the process mid-job the moment the response is returned.
  const processingPromise = processFileStream(content, jobId, parser, sourceLocale, targetLocale)
    .catch((err) => {
      console.error(`Job ${jobId} failed:`, err)
    })

  // Use waitUntil if the runtime supports it (Next.js edge / Vercel),
  // otherwise just let it run — fine for a local Node.js server
  if (typeof globalThis !== "undefined" && "waitUntil" in globalThis) {
    ;(globalThis as any).waitUntil(processingPromise)
  }

  // Return 202 Accepted: "I got your request and I'm working on it"
  return NextResponse.json(
    { ok: true, data: { jobId } },
    { status: 202 }
  )
}

// ─── GET /api/jobs ─────────────────────────────────────────────────────────────
// Returns a paginated list of all jobs
export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse<Job[]>>> {
  const { searchParams } = new URL(req.url)
  const page = Math.max(1, Number(searchParams.get("page") ?? 1))
  const pageSize = Math.min(50, Number(searchParams.get("pageSize") ?? 20))

  const allJobs = await db.select().from(jobs)
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const mapped: Job[] = allJobs.map(j => ({
    id: j.id,
    filename: j.filename,
    status: j.status as Job["status"],
    totalSegments: j.totalSegments,
    processedSegments: j.processedSegments,
    errorMessage: j.errorMessage ?? null,
    createdAt: j.createdAt,
    updatedAt: j.updatedAt,
  }))

  return NextResponse.json({ ok: true, data: mapped })
}
