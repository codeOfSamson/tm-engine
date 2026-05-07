import { describe, it, expect } from "vitest"
import { JsonParser } from "@/lib/parsers/json-parser"
import { PoParser }   from "@/lib/parsers/po-parser"

// ─── Helper: collect all values from an AsyncGenerator into an array ───────────
// This is a common pattern when testing generators.
async function collect<T>(gen: AsyncGenerator<T>): Promise<T[]> {
  const results: T[] = []
  for await (const item of gen) {
    results.push(item)
  }
  return results
}

// ─── JsonParser tests ──────────────────────────────────────────────────────────
describe("JsonParser", () => {
  const parser = new JsonParser()

  it("parses a flat key-value object", async () => {
    const input = JSON.stringify({
      welcome: "Welcome to the app",
      login:   "Log in",
    })

    const segments = await collect(parser.parse(input, "file-1", "en", "es"))

    expect(segments).toHaveLength(2)
    expect(segments[0]).toEqual({ sourceText: "Welcome to the app", targetText: null })
    expect(segments[1]).toEqual({ sourceText: "Log in", targetText: null })
  })

  it("parses translation pair format", async () => {
    const input = JSON.stringify([
      { source: "Hello", target: "Hola" },
      { source: "Goodbye" },
    ])

    const segments = await collect(parser.parse(input, "file-1", "en", "es"))

    expect(segments).toHaveLength(2)
    expect(segments[0]).toEqual({ sourceText: "Hello", targetText: "Hola" })
    expect(segments[1]).toEqual({ sourceText: "Goodbye", targetText: null })
  })

  it("throws on invalid JSON", async () => {
    await expect(
      collect(parser.parse("not json", "file-1", "en", "es"))
    ).rejects.toThrow("Invalid JSON")
  })
})

// ─── PoParser tests ────────────────────────────────────────────────────────────
describe("PoParser", () => {
  const parser = new PoParser()

  it("parses basic msgid/msgstr pairs", async () => {
    const input = `
# translator comment
msgid "Click here to continue"
msgstr "Haga clic aquí para continuar"

msgid "Welcome"
msgstr ""
`.trim()

    const segments = await collect(parser.parse(input, "file-1", "en", "es"))

    expect(segments).toHaveLength(2)
    expect(segments[0]).toEqual({
      sourceText: "Click here to continue",
      targetText: "Haga clic aquí para continuar",
    })
    expect(segments[1]).toEqual({
      sourceText: "Welcome",
      targetText: null, // empty msgstr → null
    })
  })

  it("returns null targetText for empty msgstr", async () => {
    const input = `msgid "Hello"\nmsgstr ""`
    const segments = await collect(parser.parse(input, "file-1", "en", "es"))
    expect(segments[0]?.targetText).toBeNull()
  })
})
