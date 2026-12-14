import type { AttemptScore, DropCounts, Pack, PackItem, PublicPack, SourcePage } from '@singularity/nodes/study'
import { engine } from '../../engine/engine'

/** Study Packs server calls. Every result says ok or carries a message a learner can read. */

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string }

async function call<T>(path: string, body?: unknown): Promise<Result<T>> {
  const init: RequestInit = body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
  let res: Response
  try {
    res = await engine.services.api.fetch(path, init)
  } catch {
    return { ok: false, status: 0, error: 'Could not reach the server. Check your connection.' }
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null
  if (res.ok && json) return { ok: true, data: json }
  return { ok: false, status: res.status, error: json?.error ?? `Something went wrong (${res.status}).`, code: json?.code }
}

export interface Generated {
  title: string
  items: PackItem[]
  dropped: DropCounts
  droppedTotal: number
  model: string
}

export const generate = (body: { pages: SourcePage[]; title?: string; count: number }) => call<Generated>('/api/study/generate', body)

export const transcribe = (images: string[]) => call<{ pages: SourcePage[] }>('/api/study/transcribe', { images })

export interface Graded {
  verdict: 'correct' | 'partial' | 'wrong'
  met: boolean[]
  missing: string
  feedback: string
}

export const grade = (body: { prompt: string; answer: string; rubric: string[]; quote: string; response: string }) => call<Graded>('/api/study/grade', body)

export const publish = (pack: Pack, author: string, parentSlug?: string) => call<{ slug: string }>('/api/packs', { pack, author, ...(parentSlug ? { parentSlug } : {}) })

export interface BoardRow {
  name: string
  score: number
  correct: number
  total: number
  durationMs: number
  createdAt: number
}

export interface SharedPack {
  slug: string
  author: string
  featured: boolean
  createdAt: number
  pack: PublicPack
  board: BoardRow[]
  attempts: number
  mastery: number
  you: { name: string; score: number; correct: number; total: number; rank: number } | null
}

export const getShared = (slug: string) => call<SharedPack>(`/api/packs/${encodeURIComponent(slug)}`)

export interface AttemptResult extends AttemptScore {
  firstAttempt: boolean
  boardScore: number
  rank: number | null
  pack: Pack
}

export const submitAttempt = (slug: string, body: { name: string; answers: Record<string, string>; durationMs: number }) =>
  call<AttemptResult>(`/api/packs/${encodeURIComponent(slug)}/attempts`, body)

export const FLAG_REASONS = [
  { value: 'wrong-answer', label: 'The answer is wrong' },
  { value: 'unclear', label: 'The question is unclear' },
  { value: 'not-in-source', label: 'Not in the material' },
  { value: 'offensive', label: 'Offensive or unsafe' },
  { value: 'other', label: 'Something else' },
] as const
export type FlagReason = (typeof FLAG_REASONS)[number]['value']

export const flag = (slug: string, itemId: string, reason: FlagReason) => call<{ ok: true }>(`/api/packs/${encodeURIComponent(slug)}/flags`, { itemId, reason })

/** Shrinks a photo to Claude's sweet spot (long edge ≤ 1568 px) as JPEG before upload. */
export async function photoToDataUrl(file: File, maxEdge = 1568): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}
