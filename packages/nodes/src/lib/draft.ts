import { verifyQuote } from './cite'
import { BLANK, BLOOM, ItemSchema, type PackItem, type SourcePage } from './pack'
import { finalizeMcq, type DraftOption } from './quality'

/**
 * What the generator returns before any checks, and the gate between it and the learner: every
 * item must quote its page, multiple-choice items must survive the giveaway checks, and the result
 * must validate. Anything else is dropped and counted, never silently "fixed".
 */

export interface DraftItem {
  type: PackItem['type']
  page: number
  quote: string
  prompt: string
  answer: string
  accept: string[]
  explanation: string
  hints: string[]
  bloom: string
  /** MCQ only: the key plus 4–5 distractors. */
  options: DraftOption[]
  /** Short answer only. */
  rubric: string[]
  /** Index of another draft item easily confused with this one, or -1. */
  confusedWithIndex: number
}

export interface DropCounts {
  /** Cited a page that wasn't in the source. */
  page: number
  /** Quote not found on the cited page. */
  quote: number
  /** No clean set of distractors. */
  giveaway: number
  /** Malformed (e.g. a cloze with no blank). */
  invalid: number
}

const clean = (s: unknown) => (typeof s === 'string' ? s.trim() : '')

export function buildItems(drafts: DraftItem[], pages: SourcePage[]): { items: PackItem[]; dropped: DropCounts } {
  const byPage = new Map(pages.map((p) => [p.page, p.text]))
  const dropped: DropCounts = { page: 0, quote: 0, giveaway: 0, invalid: 0 }
  const built: { index: number; item: PackItem; confusedWithIndex: number }[] = []
  drafts.forEach((d, index) => {
    const id = `i${index + 1}`
    const text = byPage.get(d.page)
    if (text === undefined) return void dropped.page++
    if (!verifyQuote(clean(d.quote), text)) return void dropped.quote++
    let prompt = clean(d.prompt)
    let options: PackItem['options']
    if (d.type === 'mcq') {
      const final = finalizeMcq(id, prompt, (d.options ?? []).map((o) => ({ ...o, text: clean(o.text), why: clean(o.why) })))
      if (!final.options) return void dropped.giveaway++
      options = final.options
    }
    if (d.type === 'cloze') prompt = prompt.replace(/_{3,}/, BLANK)
    const rubric = d.type === 'short' ? (d.rubric ?? []).map(clean).filter(Boolean).slice(0, 4) : []
    const parsed = ItemSchema.safeParse({
      id,
      type: d.type,
      page: d.page,
      quote: clean(d.quote),
      prompt,
      answer: clean(d.answer) || (options?.find((o) => o.correct)?.text ?? ''),
      accept: d.type === 'cloze' ? (d.accept ?? []).map(clean).filter(Boolean).slice(0, 8) : [],
      explanation: clean(d.explanation).slice(0, 800),
      hints: (d.hints ?? []).map(clean).filter(Boolean).slice(0, 2),
      bloom: (BLOOM as readonly string[]).includes(d.bloom) ? d.bloom : 'remember',
      ...(options ? { options } : {}),
      ...(rubric.length ? { rubric } : {}),
    })
    if (!parsed.success) return void dropped.invalid++
    built.push({ index, item: parsed.data, confusedWithIndex: d.confusedWithIndex })
  })
  const idOf = new Map(built.map((b) => [b.index, b.item.id]))
  const items = built.map(({ item, index, confusedWithIndex }) => {
    const other = confusedWithIndex !== index ? idOf.get(confusedWithIndex) : undefined
    return other ? { ...item, confusedWith: other } : item
  })
  return { items, dropped }
}

export const droppedTotal = (d: DropCounts) => d.page + d.quote + d.giveaway + d.invalid
