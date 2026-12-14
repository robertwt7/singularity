import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { APP_URL, getPack } from '@/lib/api'

type Props = { params: Promise<{ slug: string }> }

const BLANK = '____'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const p = await getPack(slug)
  if (!p) return { title: 'Quiz not found' }
  const title = `${p.pack.title}: a ${p.pack.items.length}-question quiz`
  const description = 'AI-generated practice questions, each citing its source. Take it in your browser: no app, no sign-up.'
  return {
    title,
    description,
    alternates: { canonical: `/s/${slug}` },
    // Shared packs are user-made and only lightly moderated: keep them out of search.
    robots: { index: false },
    openGraph: { title, description, type: 'website', url: `/s/${slug}` },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function PackPage({ params }: Props) {
  const { slug } = await params
  const p = await getPack(slug)
  if (!p) notFound()
  const sample = p.pack.items.slice(0, 3)
  return (
    <main className="mx-auto max-w-6xl px-5 pt-32 sm:px-10">
      <div className="grid gap-14 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <div>
          <p className="text-sm text-muted">
            {p.author ? `Shared by ${p.author}` : 'A shared quiz'} · AI-generated practice
          </p>
          <h1 className="display mt-3 text-[clamp(3rem,8.5vw,7rem)]">{p.pack.title}</h1>
          <p className="condensed mt-6 max-w-[34rem] text-xl leading-relaxed text-text/85">
            {p.pack.items.length} questions. No timer, no sign-up. Your first try goes on the board, and every answer shows the quote it came from.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <a className="btn btn-aura" href={`${APP_URL}/s/${slug}`}>
              Take the quiz
            </a>
            <span className="text-sm text-muted">Runs in your browser.</span>
          </div>
          {sample.length > 0 && (
            <ol className="mt-12 max-w-[36rem] space-y-3 text-text/80">
              {sample.map((q, i) => (
                <li key={q.id}>
                  <span className="mr-2 text-muted">{i + 1}.</span>
                  {q.prompt.replaceAll(BLANK, '_____')}
                </li>
              ))}
            </ol>
          )}
        </div>
        <section aria-labelledby="board" className="rounded-3xl border border-line p-6 sm:p-8">
          <h2 id="board" className="text-xl font-bold tracking-tight">
            {p.attempts === 0 ? 'No one has tried yet' : `${p.attempts} ${p.attempts === 1 ? 'person has' : 'people have'} tried`}
          </h2>
          {p.attempts === 0 ? (
            <p className="mt-2 text-muted">Be the first name on the board.</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">Together they get {p.mastery}% right.</p>
              <ol className="mt-4 space-y-2">
                {p.board.map((a, i) => (
                  <li key={`${a.name}-${a.createdAt}`} className="flex items-baseline justify-between gap-4">
                    <span>
                      <span className="mr-3 inline-block w-5 text-muted tabular-nums">{i + 1}</span>
                      {a.name}
                    </span>
                    <span className="text-lg font-semibold tabular-nums">
                      {a.correct}/{a.total}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
