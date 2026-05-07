import type { SegmentParser } from "@/types"
import { JsonParser } from "./json-parser"
import { PoParser } from "./po-parser"

// ─── Parser factory ────────────────────────────────────────────────────────────
// A factory function returns the right implementation based on input.
// The caller doesn't need to know which parser it gets — just that it
// implements the SegmentParser interface.
//
// Adding a new format later (e.g. XLIFF, TMX) means:
//   1. Create a new class that implements SegmentParser
//   2. Add one case here
// Nothing else changes.

const SUPPORTED_EXTENSIONS = [".json", ".po"] as const
type SupportedExtension = typeof SUPPORTED_EXTENSIONS[number]

export function getParser(filename: string): SegmentParser {
  const ext = getExtension(filename)

  switch (ext) {
    case ".json": return new JsonParser()
    case ".po":   return new PoParser()
    default:
      throw new Error(
        `Unsupported file type: "${ext}". ` +
        `Supported formats: ${SUPPORTED_EXTENSIONS.join(", ")}`
      )
  }
}

export function isSupportedFile(filename: string): boolean {
  return SUPPORTED_EXTENSIONS.includes(getExtension(filename) as SupportedExtension)
}

function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".")
  return lastDot === -1 ? "" : filename.slice(lastDot).toLowerCase()
}
