import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { APP_URL, getRitual, powersOf } from '@/lib/api'
import { Swatch } from '@/components/RitualRow'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const r = await getRitual(slug)
  if (!r) return { title: 'Ritual not found' }
  const description = r.description || `A live ritual using ${powersOf(r.graph.nodes.map((n) => n.type)).join(', ')}.`
  return {
    title: r.title,
    description,
    alternates: { canonical: `/r/${slug}` },
    openGraph: { title: `${r.title} · Singularity`, description, type: 'website', url: `/r/${slug}` },
    twitter: { card: 'summary_large_image', title: r.title, description },
  }
}

export default async function RitualPage({ params }: Props) {
  const { slug } = await params
  const r = await getRitual(slug)
  if (!r) notFound()
  const powers = powersOf(r.graph.nodes.map((n) => n.type))
  return (
    <main className="mx-auto max-w-6xl px-5 pt-32 sm:px-10">
      <div className="grid items-end gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="display text-[clamp(3rem,9vw,7.5rem)]">{r.title}</h1>
          {r.description && <p className="condensed mt-6 max-w-[34rem] text-xl leading-relaxed text-text/85">{r.description}</p>}
          <div className="mt-9 flex flex-wrap gap-3">
            <a className="btn btn-aura" href={`${APP_URL}/r/${slug}`}>
              Run it on my camera
            </a>
          </div>
          <p className="mt-6 max-w-[30rem] text-sm text-muted">
            Uses {powers.join(', ')}. Your browser will ask for camera access{powers.includes('your microphone') ? ' and microphone access' : ''} when you start it.
            {r.parent ? ' Remixed from another ritual.' : ''}
          </p>
        </div>
        <Swatch ritual={r} className="aspect-[16/10] w-full rounded-3xl border border-line" />
      </div>
      <section className="mt-20 border-t border-line pt-8">
        <h2 className="text-xl font-bold tracking-tight">Inside this ritual</h2>
        <p className="mt-2 text-muted">{r.graph.nodes.length} nodes. Open it and press Tab to see and change the wiring; sharing your version makes a new link and keeps this one intact.</p>
      </section>
    </main>
  )
}
