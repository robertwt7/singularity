import type { PackItem, SourcePage } from './pack'

/**
 * Citation checks. Every generated item must quote its page verbatim; anything whose quote can't
 * be found in that page's text is dropped before the learner sees it. Pure and offline, so the
 * grounding guarantee is testable without a model.
 */

const QUOTES: Record<string, string> = { '‘': "'", '’': "'", '‚': "'", '′': "'", '“': '"', '”': '"', '„': '"', '″': '"', '–': '-', '—': '-', '−': '-', '‐': '-' }
const SPACE = /\s/
const LETTER = /[\p{L}\p{N}]/u

export interface Normalized {
  text: string
  /** For each char of `text`, its index in the original string. */
  map: number[]
}

/**
 * Lowercases, unifies quotes and dashes, expands ligatures (NFKC), joins words hyphenated across a
 * line break, and collapses whitespace, keeping a map back to the original offsets.
 */
export function normalizeWithMap(src: string): Normalized {
  let text = ''
  const map: number[] = []
  let pendingSpace = -1
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    // "photo-\nsynthesis" → "photosynthesis": a hyphen, then whitespace containing a line break, between letters.
    if ((ch === '-' || ch === '\u2010' || ch === '\u00ad') && LETTER.test(src[i - 1] ?? '')) {
      let j = i + 1
      let newline = ch === '\u00ad'
      while (j < src.length && SPACE.test(src[j])) {
        if (src[j] === '\n' || src[j] === '\r') newline = true
        j++
      }
      if (newline && LETTER.test(src[j] ?? '')) {
        i = j - 1
        continue
      }
    }
    if (SPACE.test(ch)) {
      if (text.length > 0 && pendingSpace < 0) pendingSpace = i
      continue
    }
    if (pendingSpace >= 0) {
      text += ' '
      map.push(pendingSpace)
      pendingSpace = -1
    }
    const out = (QUOTES[ch] ?? ch).normalize('NFKC').toLowerCase()
    for (const c of out) {
      text += c
      map.push(i)
    }
  }
  return { text, map }
}

export const normalize = (s: string) => normalizeWithMap(s).text

interface Token {
  word: string
  start: number
  end: number
}

function tokens(norm: string): Token[] {
  const out: Token[] = []
  for (const m of norm.matchAll(/[\p{L}\p{N}]+/gu)) out.push({ word: m[0], start: m.index!, end: m.index! + m[0].length })
  return out
}

/** Share of quote tokens found in the best page window of the same length (0..1), and where. */
function bestWindow(q: Token[], page: Token[]): { score: number; from: number; to: number } {
  const n = q.length
  if (n === 0 || page.length === 0) return { score: 0, from: 0, to: 0 }
  const want = new Map<string, number>()
  for (const t of q) want.set(t.word, (want.get(t.word) ?? 0) + 1)
  const width = Math.min(n, page.length)
  const have = new Map<string, number>()
  let hits = 0
  const add = (w: string, d: 1 | -1) => {
    const before = Math.min(have.get(w) ?? 0, want.get(w) ?? 0)
    have.set(w, (have.get(w) ?? 0) + d)
    hits += Math.min(have.get(w)!, want.get(w) ?? 0) - before
  }
  for (let i = 0; i < width; i++) add(page[i].word, 1)
  let best = { score: hits / n, from: 0, to: width - 1 }
  for (let i = width; i < page.length; i++) {
    add(page[i - width].word, -1)
    add(page[i].word, 1)
    if (hits / n > best.score) best = { score: hits / n, from: i - width + 1, to: i }
  }
  return best
}

/** Minimum share of quote words that must appear, in a window of the quote's length, for a fuzzy match. */
export const QUOTE_MATCH = 0.9

/**
 * Where `quote` sits in `pageText`, as original [start, end) offsets, or null if it isn't there.
 * Exact after normalizing; otherwise the best window holding ≥ 90% of the quote's words
 * (PDF extraction drops or splits the odd word). Quotes of fewer than three words must match exactly.
 */
export function locate(quote: string, pageText: string): [number, number] | null {
  const q = normalizeWithMap(quote).text
  if (!q) return null
  const page = normalizeWithMap(pageText)
  const at = page.text.indexOf(q)
  if (at >= 0) return [page.map[at], page.map[at + q.length - 1] + 1]
  const qt = tokens(q)
  if (qt.length < 3) return null
  const pt = tokens(page.text)
  const best = bestWindow(qt, pt)
  if (best.score < QUOTE_MATCH) return null
  return [page.map[pt[best.from].start], page.map[pt[best.to].end - 1] + 1]
}

export const verifyQuote = (quote: string, pageText: string) => locate(quote, pageText) !== null

export type DropReason = 'page' | 'quote'

/** Keeps items whose quote is on their cited page; reports the rest. */
export function verifyItems<T extends Pick<PackItem, 'page' | 'quote'>>(items: T[], pages: SourcePage[]) {
  const byPage = new Map(pages.map((p) => [p.page, p.text]))
  const kept: T[] = []
  const dropped: { item: T; reason: DropReason }[] = []
  for (const item of items) {
    const text = byPage.get(item.page)
    if (text === undefined) dropped.push({ item, reason: 'page' })
    else if (!verifyQuote(item.quote, text)) dropped.push({ item, reason: 'quote' })
    else kept.push(item)
  }
  return { kept, dropped }
}
