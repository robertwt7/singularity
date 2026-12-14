import type { SourcePage } from './pack'

/** Turning raw material into numbered pages a generator can cite. */

/** Roughly a printed page. */
export const SECTION_CHARS = 1500
/** Input budget for one generation: about a 30-page chapter (~30k tokens). */
export const MAX_SOURCE_CHARS = 120_000

const tidy = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

/** Splits pasted notes into sections of about `target` chars, on paragraph then sentence boundaries. */
export function notesToPages(text: string, target = SECTION_CHARS): SourcePage[] {
  const paragraphs = tidy(text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  const pieces: string[] = []
  for (const p of paragraphs) {
    if (p.length <= target * 1.5) {
      pieces.push(p)
      continue
    }
    let buf = ''
    for (const sentence of p.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [p]) {
      if (buf && buf.length + sentence.length > target) {
        pieces.push(buf.trim())
        buf = ''
      }
      buf += sentence
    }
    if (buf.trim()) pieces.push(buf.trim())
  }
  const pages: SourcePage[] = []
  let buf = ''
  for (const piece of pieces) {
    if (buf && buf.length + piece.length > target) {
      pages.push({ page: pages.length + 1, text: buf })
      buf = ''
    }
    buf = buf ? `${buf}\n\n${piece}` : piece
  }
  if (buf) pages.push({ page: pages.length + 1, text: buf })
  return pages
}

/** Cleans extracted page text and drops empty pages (keeping original page numbers). */
export function cleanPages(pages: SourcePage[]): SourcePage[] {
  return pages.map((p) => ({ page: p.page, text: tidy(p.text) })).filter((p) => p.text.length > 0)
}

export interface CappedPages {
  pages: SourcePage[]
  /** Pages left out because the budget ran out (never silent: the screen says so). */
  droppedPages: number
  droppedChars: number
}

/** Keeps whole pages, in order, until `maxChars` is reached. */
export function capPages(pages: SourcePage[], maxChars = MAX_SOURCE_CHARS): CappedPages {
  const kept: SourcePage[] = []
  let used = 0
  let droppedChars = 0
  let full = false
  for (const p of pages) {
    full ||= used + p.text.length > maxChars && kept.length > 0
    if (full) droppedChars += p.text.length
    else {
      const text = p.text.slice(0, maxChars)
      kept.push({ page: p.page, text })
      used += text.length
      droppedChars += p.text.length - text.length
    }
  }
  return { pages: kept, droppedPages: pages.length - kept.length, droppedChars }
}

export const sourceChars = (pages: SourcePage[]) => pages.reduce((n, p) => n + p.text.length, 0)

/** Page-tagged text for the generator prompt. */
export const pagesToPrompt = (pages: SourcePage[]) => pages.map((p) => `<page n="${p.page}">\n${p.text}\n</page>`).join('\n')
