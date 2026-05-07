import type { SegmentParser, ParsedSegment } from "@/types"
import { z } from "zod"

// ─── JSON parser ───────────────────────────────────────────────────────────────
// Handles files in this format:
// {
//   "welcome_message": "Welcome to our app",
//   "login_button": "Log in"
// }
// Or with existing translations:
// [
//   { "source": "Welcome", "target": "Bienvenido" },
//   { "source": "Log in",  "target": "Iniciar sesión" }
// ]

// Zod schemas validate the shape of incoming data at runtime.
// TypeScript types only exist at compile time — Zod catches bad data at runtime.
const SimpleJsonSchema = z.record(z.string(), z.string())

const TranslationPairSchema = z.array(z.object({
  source: z.string().min(1),
  target: z.string().optional(),
}))

export class JsonParser implements SegmentParser {
  // AsyncGenerator syntax:
  //   async function* = async generator function
  //   yield = "here's one item, pause until the consumer asks for the next one"
  async *parse(
    input: string,
    _fileId: string,
    _sourceLocale: string,
    _targetLocale: string,
  ): AsyncGenerator<ParsedSegment> {
    let parsed: unknown

    try {
      parsed = JSON.parse(input)
    } catch {
      throw new Error("Invalid JSON file")
    }

    // Try translation pair format first: [{ source, target }]
    const pairResult = TranslationPairSchema.safeParse(parsed)
    if (pairResult.success) {
      for (const pair of pairResult.data) {
        // `yield` hands this segment to whoever is iterating us,
        // then pauses until they ask for the next one
        yield {
          sourceText: pair.source,
          targetText: pair.target ?? null,
        }
      }
      return
    }

    // Fall back to simple key-value format: { "key": "value" }
    const simpleResult = SimpleJsonSchema.safeParse(parsed)
    if (simpleResult.success) {
      for (const [_key, value] of Object.entries(simpleResult.data)) {
        yield {
          sourceText: value,
          targetText: null,
        }
      }
      return
    }

    throw new Error(
      "JSON must be either an array of {source, target} objects, " +
      "or a flat key-value object of strings"
    )
  }
}
