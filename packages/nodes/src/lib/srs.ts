import { createEmptyCard, fsrs, generatorParameters, type Card } from 'ts-fsrs'
import type { Grade } from './quiz'

/**
 * Spaced repetition with FSRS (ts-fsrs). Card state is plain JSON with epoch-ms dates so the app can
 * keep it in IndexedDB; everything here is pure and takes `now`, so schedules test deterministically.
 */

export interface SrsCard {
  /** `${packId}:${itemId}` */
  key: string
  packId: string
  itemId: string
  due: number
  stability: number
  difficulty: number
  elapsed_days: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  /** 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: number
  last_review: number | null
}

export interface ReviewEntry {
  key: string
  packId: string
  itemId: string
  grade: Grade
  at: number
  /** Days until the next review this answer scheduled. */
  scheduledDays: number
  stability: number
  difficulty: number
}

/** 90% target recall; no fuzz, so the same history always gives the same schedule. */
const scheduler = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: false }))

export const cardKey = (packId: string, itemId: string) => `${packId}:${itemId}`

const toFsrs = (c: SrsCard): Card => ({
  due: new Date(c.due),
  stability: c.stability,
  difficulty: c.difficulty,
  elapsed_days: c.elapsed_days,
  scheduled_days: c.scheduled_days,
  learning_steps: c.learning_steps,
  reps: c.reps,
  lapses: c.lapses,
  state: c.state,
  last_review: c.last_review === null ? undefined : new Date(c.last_review),
})

const fromFsrs = (key: { packId: string; itemId: string }, c: Card): SrsCard => ({
  key: cardKey(key.packId, key.itemId),
  packId: key.packId,
  itemId: key.itemId,
  due: c.due.getTime(),
  stability: c.stability,
  difficulty: c.difficulty,
  elapsed_days: c.elapsed_days,
  scheduled_days: c.scheduled_days,
  learning_steps: c.learning_steps,
  reps: c.reps,
  lapses: c.lapses,
  state: c.state,
  last_review: c.last_review ? c.last_review.getTime() : null,
})

/** A card that has never been reviewed; due now. */
export const newCard = (packId: string, itemId: string, now: number): SrsCard => fromFsrs({ packId, itemId }, createEmptyCard(new Date(now)))

export function review(card: SrsCard, grade: Grade, now: number): { card: SrsCard; entry: ReviewEntry } {
  const next = scheduler.next(toFsrs(card), new Date(now), grade)
  const updated = fromFsrs(card, next.card)
  return {
    card: updated,
    entry: {
      key: card.key,
      packId: card.packId,
      itemId: card.itemId,
      grade,
      at: now,
      scheduledDays: next.card.scheduled_days,
      stability: next.card.stability,
      difficulty: next.card.difficulty,
    },
  }
}

/** Cards due by `now`, most overdue first. */
export const dueCards = (cards: SrsCard[], now: number) => cards.filter((c) => c.due <= now).sort((a, b) => a.due - b.due)

/** Estimated chance of recalling the card now (0..1); 0 for a card never reviewed. */
export const retrievability = (card: SrsCard, now: number) => (card.state === 0 ? 0 : scheduler.get_retrievability(toFsrs(card), new Date(now), false))
