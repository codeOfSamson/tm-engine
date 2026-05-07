import { eq } from "drizzle-orm"
import { db } from "@/lib/db/client"
import { segments, jobs } from "@/lib/db/schema"
import { randomUUID } from "crypto"
import type { SegmentParser, ParsedSegment } from "@/types"

// ─── Streaming segment processor ──────────────────────────────────────────────
// This is the core large-data feature. Here's the problem it solves:
//
// NAIVE approach (bad for large files):
//   1. Read entire file into memory  ← could be 500MB
//   2. Parse all segments into an array  ← another 500MB
//   3. Insert all at once  ← Postgres chokes, request times out
//
// STREAMING approach (what we do):
//   1. Parse yields segments one-at-a-time via AsyncGenerator
//   2. We collect them into small batches (BATCH_SIZE)
//   3. Insert each batch, then discard it from memory
//   4. At peak, we hold only BATCH_SIZE segments in memory, not the whole file
//
// The key TypeScript concept here is AsyncGenerator:
//   - A regular function returns a value
//   - A generator function `yield`s multiple values one at a time
//   - An async generator does the same but can `await` between yields
//   - `for await...of` consumes it, pulling one value at a time

const BATCH_SIZE = 500 // how many segments to insert per DB round-trip

export async function processFileStream(
  fileContent: string,
  jobId: string,
  parser: SegmentParser,
  sourceLocale: string,
  targetLocale: string,
): Promise<void> {

  await db.update(jobs)
    .set({ status: "processing", updatedAt: new Date() })
    .where(eq(jobs.id, jobId))

  try {
    let batch: (typeof segments.$inferInsert)[] = []
    let totalProcessed = 0

    // parser.parse() returns an AsyncGenerator.
    // `for await...of` pulls one segment at a time.
    // This is where backpressure happens naturally:
    // the loop won't ask for the next segment until it's done with the current one.
    for await (const parsed of parser.parse(fileContent, jobId, sourceLocale, targetLocale)) {
      batch.push(buildSegmentRow(parsed, jobId, sourceLocale, targetLocale))

      // When the batch is full, flush it to the database
      if (batch.length >= BATCH_SIZE) {
        await flushBatch(batch, jobId, totalProcessed)
        totalProcessed += batch.length
        batch = [] // discard the batch — this is where memory is freed
      }
    }

    // Flush any remaining segments (the last partial batch)
    if (batch.length > 0) {
      await flushBatch(batch, jobId, totalProcessed)
      totalProcessed += batch.length
    }

    // Mark job complete
    await db.update(jobs)
      .set({
        status: "complete",
        totalSegments: totalProcessed,
        processedSegments: totalProcessed,
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, jobId))

  } catch (err) {
    // If anything goes wrong mid-stream, mark the job failed with the error
    const message = err instanceof Error ? err.message : "Unknown error"
    await db.update(jobs)
      .set({ status: "failed", errorMessage: message, updatedAt: new Date() })
      .where(eq(jobs.id, jobId))
    throw err
  }
}

// Insert one batch and update the job's progress counter
async function flushBatch(
  batch: (typeof segments.$inferInsert)[],
  jobId: string,
  alreadyProcessed: number,
): Promise<void> {
  // onConflictDoNothing: if we re-process a file, skip duplicates gracefully
  await db.insert(segments).values(batch).onConflictDoNothing()

  // Update progress so the UI can show a progress bar
  await db.update(jobs)
    .set({
      processedSegments: alreadyProcessed + batch.length,
      updatedAt: new Date(),
    })
    .where(eq(jobs.id, jobId))
}

function buildSegmentRow(
  parsed: ParsedSegment,
  fileId: string,
  sourceLocale: string,
  targetLocale: string,
): typeof segments.$inferInsert {
  return {
    id: randomUUID(),
    sourceText: parsed.sourceText,
    targetText: parsed.targetText ?? null,
    sourceLocale,
    targetLocale,
    fileId,
    createdAt: new Date(),
  }
}
