import type { Metadata } from 'next'
import Link from 'next/link'
import { listRituals } from '@/lib/api'
import { Swatch } from '@/components/RitualRow'

export const revalidate = 30
export const metadata: Metadata = { title: 'Gallery', description: 'Rituals people wired together in Singularity: camera, voice and AI models, live in the browser.' }

export default async function Gallery() {
  const rituals = await listRituals({ limit: 96 })
  return (
    <main className="mx-auto max-w-6xl px-5 pt-32 sm:px-10">
      <h1 className="display text-[clamp(3rem,9vw,7rem)]">Gallery</h1>
      <p className="condensed mt-4 max-w-[34rem] text-lg text-text/80">Every ritual anyone has shared, newest first. Open one to run it on your own camera.</p>
      <ul className="mt-14 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {rituals.map((r) => (
          <li key={r.slug}>
            <Link href={`/r/${r.slug}`} className="group block">
              <Swatch ritual={r} className="aspect-[16/10] w-full rounded-2xl border border-line transition-transform duration-500 group-hover:scale-[1.02]" />
              <h2 className="mt-4 text-xl font-bold tracking-tight group-hover:text-aura">{r.title}</h2>
              <p className="mt-1 line-clamp-2 text-sm text-muted">{r.description}</p>
            </Link>
          </li>
        ))}
      </ul>
      {rituals.length === 0 && <p className="mt-10 text-muted">Nothing here yet. Make something in the playground and press Share.</p>}
    </main>
  )
}
