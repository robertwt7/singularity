import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { APP_URL, getChallenge } from '@/lib/api'
import { brag } from './copy'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const c = await getChallenge(slug)
  if (!c) return { title: 'Challenge not found' }
  const title = `${brag(c)} Beat it?`
  const description = 'Rep Coach counts your reps from your camera, in your browser. No app, no sign-up.'
  return {
    title,
    description,
    alternates: { canonical: `/c/${slug}` },
    robots: { index: false },
    openGraph: { title, description, type: 'website', url: `/c/${slug}` },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function ChallengePage({ params }: Props) {
  const { slug } = await params
  const c = await getChallenge(slug)
  if (!c) notFound()
  const beaten = c.attempts.filter((a) => a.beat).length
  return (
    <main className="mx-auto max-w-6xl px-5 pt-32 sm:px-10">
      <div className="grid gap-14 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div>
          <h1 className="display text-[clamp(3rem,8.5vw,7rem)]">{brag(c)}</h1>
          <p className="condensed mt-6 max-w-[34rem] text-xl leading-relaxed text-text/85">
            Think you can beat that? Prop your phone up, press start, and Rep Coach counts every rep from your camera. Half reps don’t count.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a className="btn btn-aura" href={`${APP_URL}/c/${slug}`}>
              Accept the challenge
            </a>
            <span className="text-sm text-muted">Runs in your browser. No video leaves your device.</span>
          </div>
        </div>
        <section aria-labelledby="board" className="rounded-3xl border border-line p-6 sm:p-8">
          <h2 id="board" className="text-xl font-bold tracking-tight">
            {c.attempts.length === 0 ? 'No one has tried yet' : beaten === 0 ? 'Unbeaten so far' : `Beaten ${beaten} ${beaten === 1 ? 'time' : 'times'}`}
          </h2>
          {c.attempts.length === 0 ? (
            <p className="mt-2 text-muted">Be the first name on the board.</p>
          ) : (
            <ol className="mt-4 space-y-2">
              {c.attempts.slice(0, 10).map((a, i) => (
                <li key={`${a.name}-${a.createdAt}`} className="flex items-baseline justify-between gap-4">
                  <span>
                    <span className="mr-3 inline-block w-5 text-muted tabular-nums">{i + 1}</span>
                    {a.name}
                  </span>
                  <span className={`text-lg font-semibold tabular-nums ${a.beat ? 'text-aura' : 'text-muted'}`}>{a.count}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  )
}
