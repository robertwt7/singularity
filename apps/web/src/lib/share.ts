import { engine } from '../engine/engine'
import { navigate, shareOrigin } from './router'
import { useStore } from '../store'

/** Save the current graph as a new immutable ritual and copy its share link. */
export async function shareRitual() {
  const s = useStore.getState()
  const thumbnail = await engine.snapshot(800)
  const res = await engine.services.api.fetch('/api/rituals', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: s.title.trim() || 'Untitled ritual',
      description: s.tagline,
      graph: s.graph,
      thumbnail,
      parent: s.slug ?? undefined,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    s.toast(err.error ?? 'Saving failed. Is the server running?', 'warn')
    return
  }
  const { slug } = (await res.json()) as { slug: string }
  const url = `${shareOrigin()}/r/${slug}`
  useStore.getState().set({ slug })
  navigate({ kind: 'ritual', slug }, true)
  try {
    await navigator.clipboard.writeText(url)
    s.toast(`Link copied: ${url}`)
  } catch {
    s.toast(`Saved. Share this link: ${url}`)
  }
}
