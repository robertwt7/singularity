import { CONSENT_LINE } from '@singularity/core'
import { useEffect, useRef, useState } from 'react'
import { engine } from '../engine/engine'
import { encodeWav } from '../lib/wav'
import { useStore } from '../store'
import { Modal } from './Modal'

type Phase = 'ready' | 'recording' | 'uploading' | 'error'

/**
 * Voice cloning only ever uses a clip recorded here, live, of the person reading the consent
 * line. The line doubles as the transcript the voice model needs.
 */
export function VoiceConsent() {
  const request = useStore((s) => s.voiceRequest)
  const set = useStore((s) => s.set)
  const [phase, setPhase] = useState<Phase>('ready')
  const [error, setError] = useState('')
  const [level, setLevel] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const rec = useRef<{ recorder: MediaRecorder; stop: () => void } | null>(null)

  useEffect(() => {
    if (request) {
      setPhase('ready')
      setError('')
      setSeconds(0)
    }
  }, [request])

  const close = (id: string | null) => {
    rec.current?.stop()
    request?.(id)
    set({ voiceRequest: null })
  }

  const start = async () => {
    try {
      const stream = await engine.services.media.mic()
      const ctx = engine.services.media.audioContext()
      const analyser = ctx.createAnalyser()
      const src = ctx.createMediaStreamSource(stream)
      src.connect(analyser)
      const buf = new Float32Array(analyser.fftSize)
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => chunks.push(e.data)
      const began = performance.now()
      let raf = 0
      const meter = () => {
        analyser.getFloatTimeDomainData(buf)
        setLevel(Math.min(1, Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length) * 6))
        const s = (performance.now() - began) / 1000
        setSeconds(s)
        if (s > 15) recorder.stop()
        raf = requestAnimationFrame(meter)
      }
      meter()
      recorder.onstop = async () => {
        cancelAnimationFrame(raf)
        src.disconnect()
        rec.current = null
        const secs = (performance.now() - began) / 1000
        if (secs < 3) {
          setPhase('error')
          setError('That was too short. Read the whole line, then press Done.')
          return
        }
        setPhase('uploading')
        try {
          const audio = await ctx.decodeAudioData(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer())
          const form = new FormData()
          form.set('audio', encodeWav(audio), 'voice.wav')
          form.set('text', CONSENT_LINE)
          const res = await engine.services.api.fetch('/api/voices', { method: 'POST', body: form })
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Upload failed')
          const { id } = (await res.json()) as { id: string }
          useStore.getState().toast('Voice saved. Only this browser can use it.')
          close(id)
        } catch (err) {
          setPhase('error')
          setError(err instanceof Error ? err.message : 'Upload failed')
        }
      }
      recorder.start()
      rec.current = { recorder, stop: () => recorder.state === 'recording' && recorder.stop() }
      setPhase('recording')
    } catch (err) {
      setPhase('error')
      setError(err instanceof Error ? err.message : 'Microphone unavailable')
    }
  }

  return (
    <Modal open={!!request} onClose={() => close(null)} title="Lend it your voice">
      <p className="text-sm leading-relaxed text-muted">Read this line aloud, in your normal voice. The recording becomes the sample your cloned voice is built from. It is tied to this browser, and nobody opening your shared rituals can use it.</p>
      <blockquote className="my-6 text-2xl font-semibold leading-snug tracking-tight [font-variation-settings:'opsz'_48]">“{CONSENT_LINE}”</blockquote>
      <div className="mb-6 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <div className="h-full rounded-full bg-aura transition-[width] duration-75" style={{ width: `${phase === 'recording' ? level * 100 : 0}%` }} />
      </div>
      {error && <p className="mb-4 text-sm text-cat-fx" role="alert">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {phase === 'recording' ? (
          <button className="btn btn-aura" onClick={() => rec.current?.stop()}>
            Done ({seconds.toFixed(0)}s)
          </button>
        ) : (
          <button className="btn btn-aura" disabled={phase === 'uploading'} onClick={start}>
            {phase === 'uploading' ? 'Saving voice…' : phase === 'error' ? 'Record again' : 'Start recording'}
          </button>
        )}
        <button className="btn" onClick={() => close(null)}>
          Use the browser voice instead
        </button>
      </div>
    </Modal>
  )
}
