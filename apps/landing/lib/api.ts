export interface RitualSummary {
  slug: string
  title: string
  description: string
  featured: boolean
  views: number
  parent: string | null
  createdAt: number
  thumbnail: string | null
}

const API = process.env.API_URL ?? 'http://127.0.0.1:8787'

/** Where "Open" buttons go. Same origin in production; the Vite dev server in development. */
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? (process.env.NODE_ENV === 'production' ? '/app' : 'http://localhost:5173/app')
export const SITE_URL = process.env.SITE_URL ?? 'http://localhost:3000'

export async function listRituals(opts: { featured?: boolean; limit?: number } = {}): Promise<RitualSummary[]> {
  const q = new URLSearchParams({ limit: String(opts.limit ?? 48) })
  if (opts.featured) q.set('featured', '1')
  try {
    const res = await fetch(`${API}/api/rituals?${q}`, { next: { revalidate: 30 } })
    if (!res.ok) return []
    return ((await res.json()) as { rituals: RitualSummary[] }).rituals
  } catch {
    return []
  }
}

export async function getRitual(slug: string): Promise<(RitualSummary & { graph: { nodes: { type: string }[] } }) | null> {
  try {
    const res = await fetch(`${API}/api/rituals/${encodeURIComponent(slug)}?view=0`, { next: { revalidate: 60 } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export async function thumbnailDataUri(slug: string): Promise<string | null> {
  try {
    const res = await fetch(`${API}/api/rituals/${encodeURIComponent(slug)}/thumbnail`)
    if (!res.ok) return null
    const type = res.headers.get('content-type') ?? 'image/jpeg'
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
  } catch {
    return null
  }
}

/** Plain-language list of what a ritual uses, from its node types. */
export function powersOf(types: string[]): string[] {
  const t = new Set(types)
  const out: string[] = []
  if (t.has('input.camera')) out.push('your camera')
  if (t.has('input.mic')) out.push('your microphone')
  if (t.has('vision.hands')) out.push('hand tracking')
  if (t.has('vision.face')) out.push('face tracking')
  if (t.has('vision.pose')) out.push('body pose')
  if (t.has('vision.objects')) out.push('object detection')
  if (t.has('ai.imagegen')) out.push('live image generation')
  if (t.has('ai.llm')) out.push('Claude')
  if (t.has('ai.voice')) out.push('voice cloning')
  if (t.has('fx.particles')) out.push('GPU particles')
  return out
}

/** A stable hue per slug, for rituals without a thumbnail. */
export function hueOf(slug: string) {
  let h = 0
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

export interface Challenge {
  slug: string
  exercise: string
  target: number
  name: string
  createdAt: number
  attempts: { name: string; count: number; formScore: number | null; beat: boolean; createdAt: number }[]
}

export async function getChallenge(slug: string): Promise<Challenge | null> {
  try {
    const res = await fetch(`${API}/api/challenges/${encodeURIComponent(slug)}`, { next: { revalidate: 20 } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

export interface SharedPack {
  slug: string
  author: string
  featured: boolean
  createdAt: number
  pack: {
    title: string
    aiGenerated: true
    size: number
    source: { kind: string; name: string; pages: number }
    items: { id: string; type: 'mcq' | 'cloze'; page: number; prompt: string; options?: string[] }[]
  }
  board: { name: string; score: number; correct: number; total: number; createdAt: number }[]
  attempts: number
  mastery: number
}

export async function getPack(slug: string): Promise<SharedPack | null> {
  try {
    const res = await fetch(`${API}/api/packs/${encodeURIComponent(slug)}`, { next: { revalidate: 20 } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}
