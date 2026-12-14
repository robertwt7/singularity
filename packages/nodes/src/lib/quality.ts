import { normalize } from './cite'
import type { PackOption } from './pack'

/**
 * Deterministic checks for multiple-choice items. LLM-written stems are usually fine, but
 * distractors are the weak point: the key gives itself away by being longer, by matching the
 * article, or by being echoed in the stem. The generator over-produces distractors; this picks the
 * best clean set.
 */

export type Giveaway = 'length' | 'above' | 'duplicate' | 'echo' | 'article'

export interface DraftOption extends PackOption {
  /** Model's own plausibility rank for a distractor, 1 (weak) to 5 (very plausible). */
  plausibility?: number
}

const ABOVE = /\b(all|none|both|neither) of (the )?(above|these)\b/i
const VOWEL_SOUND = /^(a|e|i|o|u|hour|honest|honou?r)/i

export function giveaways(stem: string, options: Pick<PackOption, 'text' | 'correct'>[]): Giveaway[] {
  const flags = new Set<Giveaway>()
  const key = options.find((o) => o.correct)
  const distractors = options.filter((o) => !o.correct)
  if (!key) return []
  if (options.some((o) => ABOVE.test(o.text))) flags.add('above')
  const norms = options.map((o) => normalize(o.text))
  if (new Set(norms).size !== norms.length) flags.add('duplicate')
  const longest = Math.max(...distractors.map((d) => d.text.length), 0)
  if (key.text.length > longest * 1.5 && key.text.length - longest >= 10) flags.add('length')
  const s = normalize(stem)
  const k = normalize(key.text)
  if (k.length >= 4 && s.includes(k) && !distractors.some((d) => s.includes(normalize(d.text)))) flags.add('echo')
  const article = /\b(a|an)$/i.exec(s.replace(/[^\p{L}\p{N} ]+$/u, '').trim())?.[1]
  if (article) {
    const fits = (o: { text: string }) => VOWEL_SOUND.test(o.text.trim()) === (article === 'an')
    if (fits(key) && distractors.filter(fits).length === 0) flags.add('article')
  }
  return [...flags]
}

/** Small seeded PRNG so a pack's option order is stable across devices and reloads. */
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
  return () => {
    h = Math.imul(h ^ (h >>> 15), h | 1)
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61)
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(list: T[], seed: string): T[] {
  const out = list.slice()
  const rand = seeded(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function combos<T>(list: T[], k: number): T[][] {
  if (k === 0) return [[]]
  if (list.length < k) return []
  const [head, ...rest] = list
  return [...combos(rest, k - 1).map((c) => [head, ...c]), ...combos(rest, k)]
}

export interface FinalizedMcq {
  options: PackOption[] | null
  flags: Giveaway[]
}

/**
 * Picks up to three distractors (most plausible first) that leave no giveaway, and shuffles them
 * with the key, seeded by the item id. Returns `options: null` when no clean set of at least two
 * distractors exists, so the caller can drop the item.
 */
export function finalizeMcq(id: string, stem: string, drafts: DraftOption[]): FinalizedMcq {
  const keys = drafts.filter((o) => o.correct)
  if (keys.length !== 1) return { options: null, flags: [] }
  const key = keys[0]
  const seen = new Set([normalize(key.text)])
  const pool = drafts
    .filter((o) => !o.correct && !ABOVE.test(o.text))
    .filter((o) => {
      const n = normalize(o.text)
      if (!n || seen.has(n)) return false
      seen.add(n)
      return true
    })
    .sort((a, b) => (b.plausibility ?? 3) - (a.plausibility ?? 3))
  let lastFlags: Giveaway[] = []
  for (const k of [3, 2]) {
    for (const set of combos(pool, k)) {
      const options = [key, ...set].map(({ text, correct, why }) => ({ text, correct, why: why ?? '' }))
      const flags = giveaways(stem, options)
      if (flags.length === 0) return { options: shuffle(options, id), flags }
      lastFlags = flags
    }
  }
  return { options: null, flags: lastFlags }
}
