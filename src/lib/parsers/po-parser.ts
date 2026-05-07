import type { SegmentParser, ParsedSegment } from "@/types"

// ─── PO file parser ────────────────────────────────────────────────────────────
// .po files are the standard GNU gettext translation format. They look like:
//
//   msgid "Click here to continue"
//   msgstr "Haga clic aquí para continuar"
//
//   msgid "Welcome"
//   msgstr ""
//
// Lines starting with # are comments and are ignored.
// msgid = source text, msgstr = translation (empty string means untranslated)

export class PoParser implements SegmentParser {
  async *parse(
    input: string,
    _fileId: string,
    _sourceLocale: string,
    _targetLocale: string,
  ): AsyncGenerator<ParsedSegment> {
    const lines = input.split("\n")

    let currentMsgid: string | null = null
    let currentMsgstr: string | null = null
    let inMsgid = false
    let inMsgstr = false

    for (const rawLine of lines) {
      const line = rawLine.trim()

      // Skip comments and empty lines
      if (line.startsWith("#") || line === "") {
        // If we were building an entry and hit a blank line, yield it
        if (currentMsgid !== null) {
          yield this.buildSegment(currentMsgid, currentMsgstr)
          currentMsgid = null
          currentMsgstr = null
          inMsgid = false
          inMsgstr = false
        }
        continue
      }

      if (line.startsWith('msgid "')) {
        inMsgid = true
        inMsgstr = false
        currentMsgid = this.extractQuoted(line)
        continue
      }

      if (line.startsWith('msgstr "')) {
        inMsgid = false
        inMsgstr = true
        currentMsgstr = this.extractQuoted(line)
        continue
      }

      // Multi-line continuation: lines that are just a quoted string
      // e.g.  "continuation of previous line"
      if (line.startsWith('"') && line.endsWith('"')) {
        const continuation = this.extractQuoted(line)
        if (inMsgid && currentMsgid !== null) {
          currentMsgid += continuation
        } else if (inMsgstr && currentMsgstr !== null) {
          currentMsgstr += continuation
        }
      }
    }

    // Yield the last entry if the file doesn't end with a blank line
    if (currentMsgid !== null) {
      yield this.buildSegment(currentMsgid, currentMsgstr)
    }
  }

  private buildSegment(msgid: string, msgstr: string | null): ParsedSegment {
    return {
      sourceText: msgid,
      // Empty string msgstr means "not yet translated" in .po format
      targetText: msgstr && msgstr.length > 0 ? msgstr : null,
    }
  }

  // Extracts the string between the first and last double-quote on a line
  // e.g. 'msgid "Hello world"' → 'Hello world'
  private extractQuoted(line: string): string {
    const firstQuote = line.indexOf('"')
    const lastQuote = line.lastIndexOf('"')
    if (firstQuote === -1 || firstQuote === lastQuote) return ""
    return line.slice(firstQuote + 1, lastQuote)
  }
}
