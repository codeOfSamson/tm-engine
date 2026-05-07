// ─── Core domain types ────────────────────────────────────────────────────────
// These are the "nouns" of the application. Everything else operates on these.

// A segment is one translatable unit of text — a sentence, a UI label, a heading.
// It is the fundamental unit of work in any translation platform.
export type Segment = {
  id: string
  sourceText: string        // the original string, e.g. "Click here to continue"
  sourceLocale: string      // e.g. "en"
  targetText: string | null // the translation, null if not yet translated
  targetLocale: string      // e.g. "es"
  fileId: string            // which uploaded file this came from
  createdAt: Date
}

// A glossary term enforces consistent translation of specific words.
// e.g. "cloud" must always become "nube" in Spanish, never "cielo"
export type GlossaryTerm = {
  id: string
  sourceTerm: string    // e.g. "cloud"
  targetTerm: string    // e.g. "nube"
  sourceLocale: string
  targetLocale: string
  createdAt: Date
}

// A TM match is what comes back when you search the translation memory.
// It pairs a past segment with a similarity score (0–1).
export type TmMatch = {
  segment: Segment
  similarity: number         // 0.0 to 1.0, e.g. 0.87 = 87% match
  glossaryFlags: string[]    // any glossary terms found in this match
}

// A job tracks the processing of an uploaded file.
// This is what lets large files run in the background without blocking the user.
export type Job = {
  id: string
  filename: string
  status: JobStatus
  totalSegments: number
  processedSegments: number
  errorMessage: string | null
  createdAt: Date
  updatedAt: Date
}

export type JobStatus = "pending" | "processing" | "complete" | "failed"

// ─── Parser interface ──────────────────────────────────────────────────────────
// Any file format we support must implement this interface.
// This is the abstraction pattern that makes the system extensible.
//
// TypeScript interfaces define a "contract" — they say:
// "I don't care how you do it, but you must give me these methods"
export interface SegmentParser {
  // Takes raw file text, returns an async generator of segments.
  // AsyncGenerator means it yields segments one-at-a-time as it finds them
  // rather than parsing the whole file and returning a big array.
  // This is key for large file handling.
  parse(
    input: string,
    fileId: string,
    sourceLocale: string,
    targetLocale: string
  ): AsyncGenerator<ParsedSegment>
}

// What a parser yields — just the text, no IDs yet (DB handles those)
export type ParsedSegment = {
  sourceText: string
  targetText: string | null
}

// ─── API response shapes ───────────────────────────────────────────────────────
// Consistent wrapper for all API responses. Makes the frontend predictable.
export type ApiSuccess<T> = {
  ok: true
  data: T
}

export type ApiError = {
  ok: false
  error: string
  details?: unknown
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError

// Pagination — always included on list endpoints
export type Paginated<T> = {
  items: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}
