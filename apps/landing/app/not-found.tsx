import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-6xl px-5 pt-40 sm:px-10">
      <h1 className="display text-[clamp(3rem,9vw,7rem)]">Nothing here</h1>
      <p className="mt-4 text-muted">This ritual link doesn’t exist. It may have been mistyped.</p>
      <Link className="btn btn-ghost mt-8" href="/gallery">
        Browse the gallery
      </Link>
    </main>
  )
}
