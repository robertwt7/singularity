import { z } from 'zod'

/**
 * A Study Pack: retrieval-practice items generated from someone's own material. Every item cites
 * the page it came from and a verbatim quote, so the learner (and `cite.ts`) can check it.
 * Shared by the server (validation), the app (rendering) and the landing (share pages).
 */

/** A page of source text: a PDF page, a section of pasted notes, or one transcribed photo. */
export interface SourcePage {
  page: number
  text: string
}

export const ITEM_TYPES = ['card', 'mcq', 'cloze', 'short'] as const
export type ItemType = (typeof ITEM_TYPES)[number]
export const BLOOM = ['remember', 'understand', 'apply', 'analyse'] as const

/** The blank in a cloze prompt. */
export const BLANK = '____'

export const OptionSchema = z.object({
  text: z.string().trim().min(1).max(200),
  correct: z.boolean(),
  /** Why a distractor is wrong (the misconception it targets); empty for the key. */
  why: z.string().max(400).default(''),
})

export const ItemSchema = z
  .object({
    id: z.string().min(1).max(40),
    type: z.enum(ITEM_TYPES),
    page: z.number().int().min(1).max(5000),
    quote: z.string().trim().min(1).max(600),
    prompt: z.string().trim().min(1).max(600),
    answer: z.string().trim().min(1).max(800),
    /** Other answers that count as right (cloze). */
    accept: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
    explanation: z.string().max(800).default(''),
    /** Hint ladder: two hints, then the answer. */
    hints: z.array(z.string().max(300)).max(2).default([]),
    bloom: z.enum(BLOOM).default('remember'),
    options: z.array(OptionSchema).min(3).max(6).optional(),
    /** Atomic criteria a short answer must meet. */
    rubric: z.array(z.string().trim().min(1).max(200)).max(4).optional(),
    /** Id of an item that is easily confused with this one. */
    confusedWith: z.string().max(40).optional(),
  })
  .superRefine((item, ctx) => {
    if (item.type === 'mcq') {
      const correct = item.options?.filter((o) => o.correct).length ?? 0
      if (correct !== 1) ctx.addIssue({ code: 'custom', path: ['options'], message: 'A multiple-choice item needs exactly one correct option' })
    }
    if (item.type === 'cloze' && !item.prompt.includes(BLANK)) ctx.addIssue({ code: 'custom', path: ['prompt'], message: `A cloze prompt needs a ${BLANK} blank` })
  })

export const PackSchema = z
  .object({
    v: z.literal(1),
    title: z.string().trim().min(1).max(80),
    language: z.string().max(12).default('en'),
    /** EU AI Act Art. 50: machine-readable marking of generated content. */
    aiGenerated: z.literal(true),
    generator: z.object({ model: z.string().max(60), at: z.number().int() }),
    source: z.object({
      kind: z.enum(['pdf', 'text', 'photo', 'sample']),
      name: z.string().max(120).default(''),
      pages: z.number().int().min(0).max(5000),
    }),
    items: z.array(ItemSchema).min(1).max(80),
  })
  .superRefine((pack, ctx) => {
    const ids = pack.items.map((i) => i.id)
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Item ids must be unique' })
  })

export type PackOption = z.infer<typeof OptionSchema>
export type PackItem = z.infer<typeof ItemSchema>
export type Pack = z.infer<typeof PackSchema>

/** Item types a shared quiz can score without a human or a model. */
export const QUIZ_TYPES: ItemType[] = ['mcq', 'cloze']

export interface PublicItem {
  id: string
  type: 'mcq' | 'cloze'
  page: number
  prompt: string
  options?: string[]
}

export interface PublicPack {
  title: string
  language: string
  aiGenerated: true
  generator: Pack['generator']
  source: Pack['source']
  /** Every item in the pack, of any type (the quiz uses only `items`). */
  size: number
  items: PublicItem[]
}

/** Auto-scorable items, minus any hidden by reports. */
export function quizItems(pack: Pack, hidden: ReadonlySet<string> = new Set()): PackItem[] {
  return pack.items.filter((i) => QUIZ_TYPES.includes(i.type) && !hidden.has(i.id))
}

/**
 * What a challenger sees before answering: prompts and options only. Answers, explanations,
 * hints and quotes (a cloze quote contains its answer) stay on the server until submission.
 */
export function publicView(pack: Pack, hidden: ReadonlySet<string> = new Set()): PublicPack {
  return {
    title: pack.title,
    language: pack.language,
    aiGenerated: true,
    generator: pack.generator,
    source: pack.source,
    size: pack.items.length,
    items: quizItems(pack, hidden).map((i) => ({
      id: i.id,
      type: i.type as 'mcq' | 'cloze',
      page: i.page,
      prompt: i.prompt,
      ...(i.type === 'mcq' ? { options: i.options!.map((o) => o.text) } : {}),
    })),
  }
}
