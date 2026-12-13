import { motion } from 'motion/react'
import { useState } from 'react'
import { engine } from '../engine/engine'
import { useStore } from '../store'
import { COACHES } from '@singularity/nodes'
import { navigate } from '../lib/router'

export function Gate() {
  const title = useStore((s) => s.title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const begin = async () => {
    setBusy(true)
    setError(null)
    try {
      engine.services.media.audioContext()
      await engine.services.media.camera({ width: 1280, height: 720 })
      useStore.getState().set({ started: true })
      engine.apply(useStore.getState().graph, true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The camera could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <motion.section
      className="fixed inset-0 z-30 flex items-end p-6 sm:p-12"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, filter: 'blur(12px)', transition: { duration: 0.9 } }}
    >
      <div className="max-w-[44rem]">
        <motion.h1
          className="display text-[clamp(3.4rem,11vw,9.5rem)]"
          initial={{ opacity: 0, y: 40, letterSpacing: '0.04em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '-0.035em' }}
          transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
        >
          Singularity
        </motion.h1>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7, duration: 0.8 }}>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-text/85 [font-variation-settings:'wdth'_90]">
            Wire your camera, your voice and open AI models into live rituals you can share with a link.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button className="btn btn-aura h-12 px-6 text-base" onClick={begin} disabled={busy}>
              {busy ? 'Opening camera…' : title ? `Turn on camera and start ${title}` : 'Turn on camera'}
            </button>
          </div>
          {error && <p className="mt-4 text-sm text-cat-fx" role="alert">{error}</p>}
          <p className="mt-6 text-sm text-text/80">
            Or train with a coach:{' '}
            {COACHES.map((c, i) => (
              <span key={c.id}>
                <a
                  className="underline decoration-text/30 underline-offset-4 hover:decoration-aura"
                  href={`${import.meta.env.BASE_URL}coach/${c.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    navigate({ kind: 'coach', coach: c.id })
                  }}
                >
                  {c.title}
                </a>
                {i < COACHES.length - 2 ? ', ' : i === COACHES.length - 2 ? ' or ' : '.'}
              </span>
            ))}
          </p>
          <p className="mt-6 max-w-[30rem] text-sm leading-relaxed text-muted">
            Video is processed on this device. Only nodes that generate images, voices or text send a frame or a clip to a model, and they’re marked in the graph.
          </p>
        </motion.div>
      </div>
    </motion.section>
  )
}
