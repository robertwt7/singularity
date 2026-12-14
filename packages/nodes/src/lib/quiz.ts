import { normalize } from './cite'
import { quizItems, type Pack, type PackItem } from './pack'

/**
 * Scoring and the honest mapping from an answer to a review rating. Shared quizzes are scored on
 * the server with `scoreAttempt`, so answers never ship to the challenger before they submit.
 */

const loose = (s: string) =>
  normalize(s)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .replace(/^(the|a|an) /, '')
    .replace(/\s+/g, ' ')
    .trim()

function editDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

/** Right if it matches the answer or an accepted alternative, ignoring case, punctuation and accents; one typo is forgiven in words of 6+ letters. */
export function checkCloze(item: Pick<PackItem, 'answer' | 'accept'>, given: string): boolean {
  const g = loose(given)
  if (!g) return false
  return [item.answer, ...(item.accept ?? [])].some((a) => {
    const want = loose(a)
    return want === g || (want.length >= 6 && editDistance(want, g, 1) <= 1)
  })
}

export function checkMcq(item: Pick<PackItem, 'options'>, given: string): boolean {
  const key = item.options?.find((o) => o.correct)
  return !!key && normalize(key.text) === normalize(given)
}

/** Auto-scores one item; null for types that need a person or a model (cards, short answers). */
export function autoScore(item: PackItem, given: string): boolean | null {
  if (item.type === 'mcq') return checkMcq(item, given)
  if (item.type === 'cloze') return checkCloze(item, given)
  return null
}

export interface ItemResult {
  id: string
  correct: boolean
  given: string
  answer: string
  explanation: string
  page: number
  quote: string
  /** For a wrong MCQ choice: why that distractor is wrong. */
  why?: string
}

export interface AttemptScore {
  correct: number
  total: number
  /** 0-100 */
  score: number
  perItem: ItemResult[]
}

/** Scores a shared-quiz attempt. Unanswered items count as wrong. */
export function scoreAttempt(pack: Pack, answers: Record<string, string>, hidden: ReadonlySet<string> = new Set()): AttemptScore {
  const items = quizItems(pack, hidden)
  const perItem = items.map((item): ItemResult => {
    const given = String(answers[item.id] ?? '').slice(0, 200)
    const correct = autoScore(item, given) === true
    const chosen = item.type === 'mcq' ? item.options?.find((o) => normalize(o.text) === normalize(given)) : undefined
    return {
      id: item.id,
      correct,
      given,
      answer: item.answer,
      explanation: item.explanation,
      page: item.page,
      quote: item.quote,
      ...(chosen && !chosen.correct && chosen.why ? { why: chosen.why } : {}),
    }
  })
  const correct = perItem.filter((r) => r.correct).length
  return { correct, total: items.length, score: items.length ? Math.round((correct / items.length) * 100) : 0, perItem }
}

/** FSRS grades: 1 Again, 2 Hard, 3 Good, 4 Easy. */
export type Grade = 1 | 2 | 3 | 4
export type Outcome = 'right' | 'partial' | 'wrong'
export type Confidence = 'guess' | 'unsure' | 'sure'

/**
 * How a practice answer schedules the card. Seeing the answer counts as forgetting it; help and
 * lucky guesses keep the card coming back soon. Only an unaided, confident, right answer is Easy.
 */
export function toGrade(a: { outcome: Outcome; confidence: Confidence; hintsUsed: number; revealed: boolean }): Grade {
  if (a.revealed || a.outcome === 'wrong') return 1
  if (a.outcome === 'partial' || a.hintsUsed > 0 || a.confidence === 'guess') return 2
  return a.confidence === 'sure' ? 4 : 3
}
