import Link from 'next/link'
import { hueOf, type RitualSummary } from '@/lib/api'

export function Swatch({ ritual, className = '' }: { ritual: RitualSummary; className?: string }) {
  const h = hueOf(ritual.slug)
  return ritual.thumbnail ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ritual.thumbnail} alt="" className={`object-cover ${className}`} loading="lazy" />
  ) : (
    <div
      className={className}
      style={{ background: `radial-gradient(circle at 30% 35%, hsl(${h} 90% 72% / .9), transparent 45%), radial-gradient(circle at 70% 70%, hsl(${(h + 70) % 360} 85% 60% / .7), transparent 50%), #110e2b` }}
    />
  )
}

/** A ritual as a wide row: the title carries it, the swatch is a glimpse. */
export function RitualRow({ ritual, uses }: { ritual: RitualSummary; uses?: string }) {
  return (
    <Link href={`/r/${ritual.slug}`} className="group grid grid-cols-[5.5rem_1fr] items-center gap-5 border-t border-line py-7 sm:grid-cols-[9rem_1fr] sm:gap-8">
      <Swatch ritual={ritual} className="aspect-square w-full rounded-full transition-transform duration-500 group-hover:scale-105" />
      <div>
        <h3 className="display text-[clamp(2.2rem,6vw,4.6rem)] transition-colors group-hover:text-aura">{ritual.title}</h3>
        <p className="condensed mt-2 max-w-[36rem] text-base text-text/75">{ritual.description}</p>
        {uses && <p className="mt-2 text-sm text-muted">Uses {uses}</p>}
      </div>
    </Link>
  )
}
