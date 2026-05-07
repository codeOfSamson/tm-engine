# TM Engine

A translation memory and glossary API built with Next.js, TypeScript, and Postgres.

Stores past translations and lets you search for similar ones when translating new content — surfacing 87% matches so translators can reuse and tweak instead of starting from scratch.

---

## Architecture

```
Upload file (.json / .po)
        │
        ▼
  POST /api/jobs          ← returns jobId immediately (202 Accepted)
        │
        ▼
  processFileStream()     ← AsyncGenerator pipeline, never loads full file into memory
        │
   [BATCH_SIZE=500]       ← flush to Postgres in chunks, update job progress
        │
        ▼
   segments table         ← GIN index on source_text for fast fuzzy search
        │
        ▼
  GET /api/tm/search      ← pg_trgm similarity(), returns matches with score + glossary flags
```

**Key design decisions:**

- **Streaming over loading**: files are parsed segment-by-segment via `AsyncGenerator`. At peak, only 500 segments live in memory regardless of file size.
- **Job pattern**: uploads return a `jobId` immediately. The client polls `GET /api/jobs/:id` for progress. This avoids HTTP timeouts on large files.
- **pg_trgm for fuzzy matching**: Postgres's built-in trigram extension handles similarity search without a vector database. Fast enough for millions of rows with a GIN index.
- **Parser interface**: `JsonParser` and `PoParser` both implement `SegmentParser`. Adding XLIFF or TMX support means adding one class and one switch case.

---

## Quickstart

```bash
# 1. Start Postgres (runs on port 5432)
docker compose up -d

# 2. Install dependencies
npm install

# 3. Push the schema to the database
npm run db:push

# 4. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/jobs` | Upload a `.json` or `.po` file, returns `{ jobId }` |
| GET | `/api/jobs/:id` | Poll job status and progress |
| GET | `/api/tm/search?q=...` | Fuzzy search the translation memory |
| GET | `/api/glossary` | List glossary terms (paginated) |
| POST | `/api/glossary` | Add a glossary term |

### Search parameters

```
GET /api/tm/search?q=Click here to continue&sourceLocale=en&targetLocale=es&threshold=0.3
```

- `threshold` — minimum similarity score (0–1), default 0.3
- `limit` — max results, default 10

---

## Running tests

```bash
npm test
```

Tests cover both parsers including edge cases (empty translations, invalid input, multi-line .po entries).

---

## What I'd add next

- **Server-Sent Events** on `GET /api/jobs/:id/stream` — push progress updates instead of polling
- **pgvector + OpenAI embeddings** — semantic search alongside trigram search, so "click to proceed" matches "tap to continue" even with low trigram overlap
- **XLIFF / TMX parser** — industry-standard formats, same `SegmentParser` interface, no other changes required
- **GCS upload** — stream large files directly from cloud storage rather than through the API server
- **Redis job queue (BullMQ)** — proper background processing with retries, concurrency limits, and dead-letter queue

---

## Stack

- **Next.js 14** (App Router, route handlers)
- **TypeScript** (strict mode)
- **Drizzle ORM** + **Postgres 16**
- **pg_trgm** (fuzzy string matching)
- **Zod** (runtime validation)
- **Vitest** (unit tests)
- **Docker Compose** (local Postgres)
# tm-engine
