import { z } from 'zod'
import { defineNode } from '@singularity/core'
import type { AppServices } from '../services'
import { isAudio, type AudioValue } from '../values'

export const Reactive = defineNode<{ sensitivity: number }, AppServices>({
  type: 'audio.reactive',
  title: 'Audio Reactive',
  category: 'audio',
  description: 'Turns sound into motion: level, bass, treble and beat.',
  inputs: { audio: { type: 'audio' } },
  outputs: { level: { type: 'number' }, bass: { type: 'number' }, treble: { type: 'number' }, beat: { type: 'trigger' } },
  params: z.object({ sensitivity: z.number().min(0.2).max(5).default(1.5).describe('Sensitivity') }),
  setup(ctx) {
    Object.assign(ctx.state, { level: 0, bass: 0, treble: 0, bassAvg: 0, lastBeat: 0, source: null })
  },
  tick(ctx, inputs, time) {
    const audio = inputs.audio
    if (!isAudio(audio)) return
    if (ctx.state.source !== audio.node) {
      ctx.state.analyser?.disconnect()
      const analyser = audio.context.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.6
      audio.node.connect(analyser)
      ctx.state.analyser = analyser
      ctx.state.freq = new Uint8Array(analyser.frequencyBinCount)
      ctx.state.source = audio.node
    }
    const analyser = ctx.state.analyser as AnalyserNode
    const freq = ctx.state.freq as Uint8Array<ArrayBuffer>
    analyser.getByteFrequencyData(freq)
    const band = (from: number, to: number) => {
      let s = 0
      for (let i = from; i < to; i++) s += freq[i]
      return s / ((to - from) * 255)
    }
    const k = ctx.params.sensitivity
    const bass = Math.min(1, band(1, 12) * k)
    const treble = Math.min(1, band(80, 300) * k * 2)
    const level = Math.min(1, band(1, 200) * k * 1.6)
    const ease = (a: number, b: number) => a + (b - a) * (b > a ? 0.6 : 0.12)
    ctx.state.level = ease(ctx.state.level, level)
    ctx.state.bass = ease(ctx.state.bass, bass)
    ctx.state.treble = ease(ctx.state.treble, treble)
    ctx.state.bassAvg = ctx.state.bassAvg * 0.95 + bass * 0.05
    ctx.emit('level', ctx.state.level)
    ctx.emit('bass', ctx.state.bass)
    ctx.emit('treble', ctx.state.treble)
    if (bass > 0.25 && bass > ctx.state.bassAvg * 1.45 && time - ctx.state.lastBeat > 220) {
      ctx.state.lastBeat = time
      ctx.emit('beat', 1)
    }
  },
  dispose(ctx) {
    ctx.state.analyser?.disconnect()
  },
})

type SpeechRecognitionCtor = new () => {
  continuous: boolean
  interimResults: boolean
  lang: string
  start(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

const speechRecognition = (): SpeechRecognitionCtor | undefined =>
  typeof window === 'undefined' ? undefined : ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition)

/**
 * Speech to text. "server" records utterances with a simple voice-activity detector and sends them
 * to Whisper (GPU sidecar or fal). "browser" uses the Web Speech API: free, zero setup.
 */
export const SpeechToText = defineNode<{ engine: 'auto' | 'server' | 'browser'; language: string; threshold: number }, AppServices>({
  type: 'audio.stt',
  title: 'Speech to Text',
  category: 'audio',
  runtime: 'server',
  description: 'Listens for speech and emits what you said.',
  inputs: { audio: { type: 'audio' } },
  outputs: { text: { type: 'text' }, partial: { type: 'text' }, listening: { type: 'number' } },
  params: z.object({
    engine: z.enum(['auto', 'server', 'browser']).default('auto').describe('Engine'),
    language: z.string().default('en-US').describe('Language'),
    threshold: z.number().min(0.005).max(0.2).default(0.03).describe('Voice threshold'),
  }),
  setup(ctx) {
    const caps = ctx.services.api.caps()
    const engine = ctx.params.engine === 'auto' ? (caps?.stt ? 'server' : speechRecognition() ? 'browser' : 'server') : ctx.params.engine
    ctx.state.engine = engine
    if (engine === 'browser') {
      const Ctor = speechRecognition()
      if (!Ctor) return ctx.setStatus('error', 'This browser has no built-in speech recognition. Use Chrome, or the server engine.')
      const start = () => {
        if (ctx.signal.aborted) return
        const rec = new Ctor()
        rec.continuous = true
        rec.interimResults = true
        rec.lang = ctx.params.language
        rec.onresult = (e) => {
          if (performance.now() < ctx.services.media.speakingUntil) return
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i]
            const text = r[0].transcript.trim()
            if (!text) continue
            if (r.isFinal) ctx.emit('text', text)
            else ctx.emit('partial', text)
          }
        }
        rec.onerror = (e) => {
          if (e.error === 'not-allowed') ctx.setStatus('error', 'Microphone permission denied')
        }
        rec.onend = () => setTimeout(start, 250)
        try {
          rec.start()
        } catch {
          setTimeout(start, 1000)
        }
        ctx.state.rec = rec
      }
      start()
      ctx.setStatus('ready', 'browser speech')
    } else if (!caps?.stt) {
      ctx.setStatus('needs-key', 'No Whisper provider. Add a fal key or run the GPU sidecar.')
    }
    Object.assign(ctx.state, { recording: false, quietSince: 0, startedAt: 0, chunks: [] as Blob[] })
  },
  tick(ctx, inputs, time) {
    if (ctx.state.engine !== 'server') return
    const audio = inputs.audio as AudioValue | undefined
    if (!isAudio(audio) || !audio.stream) return
    if (!ctx.state.analyser) {
      const analyser = audio.context.createAnalyser()
      analyser.fftSize = 1024
      audio.node.connect(analyser)
      ctx.state.analyser = analyser
      ctx.state.buf = new Float32Array(analyser.fftSize)
    }
    const buf = ctx.state.buf as Float32Array<ArrayBuffer>
    ;(ctx.state.analyser as AnalyserNode).getFloatTimeDomainData(buf)
    let sum = 0
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
    const rms = Math.sqrt(sum / buf.length)
    const voiced = rms > ctx.params.threshold && performance.now() > ctx.services.media.speakingUntil
    ctx.emit('listening', ctx.state.recording ? 1 : 0)

    if (voiced) ctx.state.quietSince = time
    if (!ctx.state.recording && voiced) {
      const recorder = new MediaRecorder(audio.stream, { mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '' })
      ctx.state.chunks = []
      recorder.ondataavailable = (e) => e.data.size && ctx.state.chunks.push(e.data)
      recorder.onstop = () => {
        const duration = time - ctx.state.startedAt
        const blob = new Blob(ctx.state.chunks, { type: recorder.mimeType || 'audio/webm' })
        if (duration < 450 || ctx.signal.aborted) return
        ctx.setStatus('busy', 'transcribing…')
        ctx.services.api
          .fetch('/api/stt', { method: 'POST', body: blob, headers: { 'content-type': blob.type } })
          .then(async (res) => {
            if (res.status === 402) return ctx.setStatus('needs-key', 'No Whisper provider available')
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `STT ${res.status}`)
            const { text } = (await res.json()) as { text: string }
            ctx.setStatus('ready')
            if (text && !/^\s*(thank you\.?|you|\.)\s*$/i.test(text)) ctx.emit('text', text.trim())
          })
          .catch((err) => ctx.setStatus('error', err.message))
      }
      recorder.start(250)
      ctx.state.recorder = recorder
      ctx.state.recording = true
      ctx.state.startedAt = time
    } else if (ctx.state.recording && (time - ctx.state.quietSince > 750 || time - ctx.state.startedAt > 15000)) {
      ctx.state.recording = false
      ctx.state.recorder?.stop()
    }
  },
  dispose(ctx) {
    ctx.state.rec?.abort()
    if (ctx.state.recorder?.state === 'recording') ctx.state.recorder.stop()
    ctx.state.analyser?.disconnect()
  },
})
