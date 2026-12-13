import { APP_URL, listRituals } from '@/lib/api'
import { FieldTeaser } from '@/components/FieldTeaser'
import { RitualRow } from '@/components/RitualRow'
import { COACHES } from '@singularity/nodes/coaches'

export const revalidate = 60

const USES: Record<string, string> = {
  'particle-mirror': 'your camera, hand and face tracking. Runs entirely in your browser.',
  dreamwalk: 'your camera, your voice and SDXL-Turbo.',
  echo: 'your microphone, Claude and a clone of your voice.',
  'oracle-eye': 'your camera, object detection and Claude.',
}

const FAMILIES = [
  { name: 'Inputs', color: 'var(--color-cat-input)', what: 'Camera, microphone' },
  { name: 'Vision', color: 'var(--color-cat-vision)', what: 'Hands and gesture commands, 478-point face mesh, posture, heart rate, body pose, objects' },
  { name: 'Sound', color: 'var(--color-cat-audio)', what: 'Beat and level detection, speech to text' },
  { name: 'Generative AI', color: 'var(--color-cat-ai)', what: 'Real-time image generation, Claude, voice cloning, on-device translation' },
  { name: 'Logic', color: 'var(--color-cat-transform)', what: 'Prompt templates, keyword triggers, slow waves' },
  { name: 'Visuals', color: 'var(--color-cat-fx)', what: '262k GPU particles, shader looks, 3D text and AR labels' },
]

function Diagram() {
  const node = (x: number, label: string, color: string) => (
    <g transform={`translate(${x} 0)`}>
      <rect width="150" height="56" rx="14" fill="#110e2b" stroke="rgb(170 160 255 / .25)" />
      <circle cx="20" cy="28" r="5" fill={color} />
      <text x="34" y="33" fill="#eeebfa" fontSize="16" fontWeight="600">
        {label}
      </text>
    </g>
  )
  const wire = (x1: number, x2: number, color: string) => <path d={`M${x1} 28 C ${x1 + 30} 28, ${x2 - 30} 28, ${x2} 28`} stroke={color} strokeWidth="2.5" fill="none" strokeDasharray="5 5" />
  return (
    <svg viewBox="0 0 800 56" className="w-full max-w-3xl" role="img" aria-label="Camera feeds Hands, Hands feed Particle Field, Particle Field feeds Stage">
      {wire(150, 216, '#6fe3f5')}
      {wire(366, 432, '#b39bff')}
      {wire(582, 648, '#ff9fae')}
      {node(0, 'Camera', '#6fe3f5')}
      {node(216, 'Hands', '#b39bff')}
      {node(432, 'Particles', '#ff9fae')}
      {node(648, 'Stage', '#f4f2ff')}
    </svg>
  )
}

export default async function Home() {
  const order = Object.keys(USES)
  const featured = (await listRituals({ featured: true, limit: 8 })).sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug))
  return (
    <main>
      <section className="relative flex min-h-[100dvh] items-end overflow-hidden">
        <FieldTeaser />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />
        <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 sm:px-10 sm:pb-24">
          <h1 className="display text-[clamp(3.6rem,13vw,11rem)]">Singularity</h1>
          <p className="condensed mt-6 max-w-[36rem] text-xl leading-relaxed text-text/85">
            A playground where your camera, your voice and open AI models wire together into live rituals. Open one, change it, share the link.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a className="btn btn-aura" href={`${APP_URL}/`}>
              Open the playground
            </a>
            <a className="btn btn-ghost" href="/gallery">
              See what people made
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-24 sm:px-10">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Use it every day</h2>
        <p className="mt-3 max-w-[38rem] text-muted">Six everyday tools built from the same nodes. Open one on your phone or laptop; nothing to install, and your camera never leaves your device.</p>
        <div className="mt-10 grid gap-x-10 gap-y-12 border-t border-line pt-10 md:grid-cols-3">
          {COACHES.map((c) => (
            <a key={c.id} href={`${APP_URL}/coach/${c.id}`} className="group block">
              <h3 className="display text-[clamp(2.2rem,4.4vw,3.4rem)] transition-colors group-hover:text-aura">{c.title}</h3>
              <p className="mt-3 text-lg font-semibold">{c.tagline}</p>
              <p className="condensed mt-2 text-base text-text/75">{c.description}</p>
              <p className="mt-4 text-sm text-muted underline decoration-line underline-offset-4 group-hover:decoration-aura">Open {c.title}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-28 sm:px-10">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Start from a ritual</h2>
        <p className="mt-3 max-w-[38rem] text-muted">Each one is a small graph of nodes you can open, rewire and save as your own.</p>
        <div className="mt-10 border-b border-line">
          {featured.map((r) => (
            <RitualRow key={r.slug} ritual={r} uses={USES[r.slug]} />
          ))}
          {featured.length === 0 && <p className="border-t border-line py-8 text-muted">The ritual server isn’t reachable right now. Start it with pnpm dev.</p>}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-28 sm:px-10">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Every power is a node</h2>
        <p className="mt-3 max-w-[40rem] text-muted">
          Press Tab in the playground and the scene lifts to reveal its wiring. Drag a wire from your hands to the particles and your hands start moving them. Coloured ports only fit where the data makes sense.
        </p>
        <div className="mt-10">
          <Diagram />
        </div>
        <dl className="mt-14 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {FAMILIES.map((f) => (
            <div key={f.name}>
              <dt className="flex items-center gap-2 font-semibold">
                <span className="size-2 rounded-full" style={{ background: f.color }} />
                {f.name}
              </dt>
              <dd className="mt-1 text-sm text-muted">{f.what}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-28 sm:px-10">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Your browser, your GPU, or the cloud</h2>
        <div className="mt-8 grid gap-10 lg:grid-cols-3">
          <p className="text-text/80">
            <strong className="block text-text">In your browser</strong>
            Hand, face, pose and object tracking run on-device with MediaPipe. Shared links always work, with no keys at all.
          </p>
          <p className="text-text/80">
            <strong className="block text-text">On your own GPU</strong>
            A small Python sidecar runs SDXL-Turbo for live image generation, F5-TTS for voice cloning and Whisper for speech.
          </p>
          <p className="text-text/80">
            <strong className="block text-text">In the cloud</strong>
            Paste a fal.ai or Anthropic key and the same nodes run there instead. Keys stay in your browser.
          </p>
        </div>
        <pre className="mt-12 overflow-x-auto rounded-2xl border border-line bg-ink-2 p-6 text-sm leading-relaxed text-text/90">
          <code>{`pnpm install
pnpm dev          # app on :5173/app, landing on :3000, API on :8787
pnpm gpu          # optional: local image generation, voice cloning, Whisper`}</code>
        </pre>
      </section>
    </main>
  )
}
