import { z } from 'zod'
import { MAX_SOURCE_CHARS } from './chunk'
import { PackSchema, type SourcePage } from './pack'
import { cardKey, newCard, type ReviewEntry, type SrsCard } from './srs'
import type { Confidence } from './quiz'

/**
 * The shape of a learner's Study state, wherever it lives: this browser's IndexedDB (guests) or
 * the server (signed in). Both stores use these schemas and `reconcileCards`, so they behave alike.
 */

export type PackOrigin = 'own' | 'shared' | 'sample'

export interface LocalPack {
  id: string
  pack: z.infer<typeof PackSchema>
  /** Source pages for citations; null for packs saved from someone else's link. */
  pages: SourcePage[] | null
  origin: PackOrigin
  /** Server slug once published, or the link it was saved from. */
  slug: string | null
  /** The published version this one was edited from; sharing again records it as the parent. */
  parentSlug?: string | null
  createdAt: number
  updatedAt: number
}

export interface LogEntry extends ReviewEntry {
  confidence: Confidence | null
  hintsUsed: number
}

export interface StudyExport {
  app: 'singularity-study'
  version: 1
  exportedAt: number
  packs: LocalPack[]
  cards: SrsCard[]
  log: LogEntry[]
}

/** Most packs one account keeps. */
export const MAX_STUDY_PACKS = 500

const id = z.string().min(1).max(64)
const time = z.number().int().min(0)

export const SourcePageSchema = z.object({ page: z.number().int().min(1).max(5000), text: z.string() })

export const LocalPackSchema = z.object({
  id,
  pack: PackSchema,
  pages: z
    .array(SourcePageSchema)
    .max(5000)
    .nullable()
    .refine((p) => !p || p.reduce((n, x) => n + x.text.length, 0) <= MAX_SOURCE_CHARS, 'Source pages are too long'),
  origin: z.enum(['own', 'shared', 'sample']),
  slug: z.string().max(40).nullable(),
  parentSlug: z.string().max(40).nullable().optional(),
  createdAt: time,
  updatedAt: time,
}) satisfies z.ZodType<LocalPack, z.ZodTypeDef, unknown>

export const SrsCardSchema = z
  .object({
    key: z.string().max(140),
    packId: id,
    itemId: z.string().min(1).max(40),
    due: time,
    stability: z.number(),
    difficulty: z.number(),
    elapsed_days: z.number(),
    scheduled_days: z.number(),
    learning_steps: z.number(),
    reps: z.number().int().min(0),
    lapses: z.number().int().min(0),
    state: z.number().int().min(0).max(3),
    last_review: time.nullable(),
  })
  .refine((c) => c.key === cardKey(c.packId, c.itemId), 'Card key does not match its pack and item') satisfies z.ZodType<SrsCard, z.ZodTypeDef, unknown>

export const LogEntrySchema = z.object({
  key: z.string().max(140),
  packId: id,
  itemId: z.string().min(1).max(40),
  grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  at: time,
  scheduledDays: z.number(),
  stability: z.number(),
  difficulty: z.number(),
  confidence: z.enum(['guess', 'unsure', 'sure']).nullable(),
  hintsUsed: z.number().int().min(0).max(10),
}) satisfies z.ZodType<LogEntry, z.ZodTypeDef, unknown>

export const StudyExportSchema = z.object({
  app: z.literal('singularity-study'),
  version: z.literal(1),
  exportedAt: time,
  packs: z.array(LocalPackSchema).max(MAX_STUDY_PACKS),
  cards: z.array(SrsCardSchema).max(MAX_STUDY_PACKS * 80),
  log: z.array(LogEntrySchema).max(500_000),
}) satisfies z.ZodType<StudyExport, z.ZodTypeDef, unknown>

/**
 * Reads an export file leniently, like importing always has: it must be a Study export, but a
 * bad pack, card or log line is dropped rather than failing the whole file. Cards and log lines
 * survive only when their pack does.
 */
export function cleanStudyExport(data: unknown): StudyExport {
  const d = data as Partial<Record<keyof StudyExport, unknown>> | null
  if (!d || d.app !== 'singularity-study' || !Array.isArray(d.packs)) throw new Error('That is not a Study Packs export.')
  const packs = d.packs.flatMap((p) => {
    const r = LocalPackSchema.safeParse(p)
    return r.success ? [r.data] : []
  })
  const ids = new Set(packs.map((p) => p.id))
  const keep = <T extends { packId: string }>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, rows: unknown) =>
    (Array.isArray(rows) ? rows : []).flatMap((x) => {
      const r = schema.safeParse(x)
      return r.success && ids.has(r.data.packId) ? [r.data] : []
    })
  return {
    app: 'singularity-study',
    version: 1,
    exportedAt: typeof d.exportedAt === 'number' ? d.exportedAt : Date.now(),
    packs: packs.slice(0, MAX_STUDY_PACKS),
    cards: keep(SrsCardSchema, d.cards),
    log: keep(LogEntrySchema, d.log),
  }
}

/**
 * Keeps a pack's cards in step with its items: a new item gets a card due now, a deleted item
 * loses its card, and every other card keeps its schedule. Returns the changes; the store applies them.
 */
export function reconcileCards(packId: string, itemIds: readonly string[], existing: readonly SrsCard[], now: number): { add: SrsCard[]; remove: string[] } {
  const ids = new Set(itemIds)
  const have = new Set(existing.map((c) => c.itemId))
  return {
    add: [...ids].filter((i) => !have.has(i)).map((i) => newCard(packId, i, now)),
    remove: existing.filter((c) => !ids.has(c.itemId)).map((c) => c.key),
  }
}

/** When two copies of a card meet (claiming a device into an account), the one reviewed last wins. */
export const laterCard = (a: SrsCard, b: SrsCard): SrsCard => ((b.last_review ?? -1) > (a.last_review ?? -1) ? b : a)
