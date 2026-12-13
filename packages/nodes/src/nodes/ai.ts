import * as THREE from 'three'
import { z } from 'zod'
import { defineNode, latestWins } from '@singularity/core'
import type { AppServices, Ctx } from '../services'
import { captureSquare, toBlob } from '../lib/capture'
import { isDetections, isFrame, type AudioValue, type Detection, type FrameValue } from '../values'

// ─── Image generation ────────────────────────────────────────────────────────

interface GenParams {
  mode: 'stream' | 'on-prompt'
  prompt: string
  strength: number
  steps: number
  fps: number
  size: number
}

async function blobToFrame(blob: Blob, frame: number): Promise<FrameValue> {
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.src = url
  await img.decode()
  URL.revokeObjectURL(url)
  const texture = new THREE.Texture(img)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return { kind: 'image', source: img, texture, width: img.naturalWidth, height: img.naturalHeight, mirrored: false, frame }
}

function publish(ctx: Ctx<GenParams>, value: FrameValue) {
  const history = (ctx.state.history ??= []) as FrameValue[]
  history.push(value)
  while (history.length > 4) history.shift()!.texture.dispose()
  ctx.emit('image', value)
}

function openStream(ctx: Ctx<GenParams>) {
  const ws = new WebSocket(ctx.services.api.wsUrl('/api/gen/stream'))
  ws.binaryType = 'blob'
  ctx.state.ws = ws
  ctx.state.inflight = false
  ws.onopen = () => {
    ctx.state.backoff = 500
    sendConfig(ctx)
  }
  ws.onmessage = async (e) => {
    if (typeof e.data === 'string') {
      const msg = JSON.parse(e.data)
      if (msg.type === 'ready' && !msg.provider) ctx.setStatus('needs-key', 'No image provider. Add a fal key or run the GPU sidecar.')
      if (msg.type === 'meta') ctx.setStatus('busy', `${msg.ms} ms / frame`)
      if (msg.type === 'error') {
        ctx.state.inflight = false
        ctx.setStatus(msg.code === 'needs-key' ? 'needs-key' : 'error', msg.message)
      }
      return
    }
    ctx.state.inflight = false
    publish(ctx, await blobToFrame(e.data as Blob, ++ctx.state.count))
  }
  ws.onclose = () => {
    if (ctx.signal.aborted) return
    ctx.state.backoff = Math.min((ctx.state.backoff ?? 500) * 2, 8000)
    setTimeout(() => !ctx.signal.aborted && openStream(ctx), ctx.state.backoff)
  }
}

function sendConfig(ctx: Ctx<GenParams>) {
  const ws = ctx.state.ws as WebSocket | undefined
  if (ws?.readyState !== WebSocket.OPEN) return
  const { strength, steps, size } = ctx.params
  ws.send(JSON.stringify({ type: 'config', prompt: ctx.state.prompt, strength, steps, size, seed: 42, ...ctx.services.api.credentials() }))
}

export const ImageGen = defineNode<GenParams, AppServices>({
  type: 'ai.imagegen',
  title: 'Image Gen',
  category: 'ai',
  runtime: 'server',
  description: 'SDXL-Turbo / Lightning. Stream mode repaints the camera several times a second.',
  inputs: { video: { type: 'video', description: 'Frame to repaint (optional)' }, prompt: { type: 'text' } },
  outputs: { image: { type: 'image' } },
  params: z.object({
    mode: z.enum(['stream', 'on-prompt']).default('stream').describe('Mode'),
    prompt: z.string().default('a bioluminescent jungle, cinematic').describe('Prompt'),
    strength: z.number().min(0.1).max(1).default(0.55).describe('Strength'),
    steps: z.number().int().min(1).max(8).default(2).describe('Steps'),
    fps: z.number().min(0.5).max(15).default(8).describe('Max FPS'),
    size: z.number().int().min(256).max(768).default(512).describe('Size'),
  }),
  setup(ctx) {
    ctx.state.prompt = ctx.params.prompt
    ctx.state.count = 0
    ctx.state.canvas = document.createElement('canvas')
    if (!ctx.services.api.caps()?.image) ctx.setStatus('needs-key', 'No image provider. Add a fal key or run the GPU sidecar.')
    if (ctx.params.mode === 'stream') openStream(ctx)
    else {
      ctx.state.run = latestWins(
        async ({ prompt, frame }: { prompt: string; frame?: FrameValue }) => {
          ctx.setStatus('busy', 'generating…')
          const form = new FormData()
          form.set('prompt', prompt)
          form.set('strength', String(ctx.params.strength))
          form.set('steps', String(ctx.params.steps))
          form.set('size', String(ctx.params.size))
          if (frame) form.set('image', await toBlob(captureSquare(frame, ctx.params.size, ctx.state.canvas)), 'frame.jpg')
          const res = await ctx.services.api.fetch('/api/gen/image', { method: 'POST', body: form })
          if (res.status === 402) throw Object.assign(new Error('No image provider available'), { needsKey: true })
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`)
          return blobToFrame(await res.blob(), ++ctx.state.count)
        },
        (value) => {
          ctx.setStatus('ready')
          publish(ctx, value)
        },
        (err: any) => ctx.setStatus(err?.needsKey ? 'needs-key' : 'error', err?.message),
      )
      ctx.state.run({ prompt: ctx.state.prompt })
    }
  },
  onInput(ctx, port, value) {
    if (port !== 'prompt' || typeof value !== 'string' || !value.trim() || value === ctx.state.prompt) return
    ctx.state.prompt = value
    if (ctx.params.mode === 'stream') sendConfig(ctx)
    else ctx.state.run?.({ prompt: value, frame: isFrame(ctx.state.lastFrame) ? ctx.state.lastFrame : undefined })
  },
  tick(ctx, inputs, time) {
    const frame = inputs.video
    if (isFrame(frame)) ctx.state.lastFrame = frame
    // Without a provider, pass the camera straight through so the ritual still shows something.
    if (!ctx.services.api.caps()?.image) {
      if (isFrame(frame) && frame.width) ctx.emit('image', frame)
      return
    }
    if (ctx.params.mode !== 'stream' || !isFrame(frame) || !frame.width) return
    const ws = ctx.state.ws as WebSocket
    if (ws?.readyState !== WebSocket.OPEN || ctx.state.inflight || ctx.state.encoding) return
    if (time - (ctx.state.lastSent ?? 0) < 1000 / ctx.params.fps) return
    ctx.state.lastSent = time
    ctx.state.encoding = true
    toBlob(captureSquare(frame, ctx.params.size, ctx.state.canvas), 0.7)
      .then((blob) => {
        if (ws.readyState === WebSocket.OPEN) {
          ctx.state.inflight = true
          ws.send(blob)
          // Safety valve: if a reply is lost, don't stall forever.
          setTimeout(() => (ctx.state.inflight = false), 4000)
        }
      })
      .finally(() => (ctx.state.encoding = false))
  },
  dispose(ctx) {
    ;(ctx.state.ws as WebSocket | undefined)?.close()
    ;(ctx.state.run as { cancel(): void } | undefined)?.cancel()
    for (const v of (ctx.state.history ?? []) as FrameValue[]) v.texture.dispose()
  },
})

// ─── LLM ─────────────────────────────────────────────────────────────────────

interface LlmParams {
  mode: 'on-text' | 'interval'
  every: number
  prompt: string
  system: string
  vision: boolean
}

const describeDetections = (d: Detection[]) => {
  if (!d.length) return 'No objects detected.'
  const counts = new Map<string, number>()
  for (const x of d) counts.set(x.label, (counts.get(x.label) ?? 0) + 1)
  return 'Detected objects: ' + [...counts].map(([l, n]) => (n > 1 ? `${n}× ${l}` : l)).join(', ') + '.'
}

export const Llm = defineNode<LlmParams, AppServices>({
  type: 'ai.llm',
  title: 'Claude',
  category: 'ai',
  runtime: 'server',
  description: 'Claude, thinking out loud. Streams text as it is written; sees the camera if wired.',
  inputs: { prompt: { type: 'text' }, detections: { type: 'detections' }, image: { type: 'video', description: 'Camera snapshot for vision' } },
  outputs: { text: { type: 'text', description: 'Streaming' }, final: { type: 'text', description: 'Complete reply' }, done: { type: 'trigger' } },
  params: z.object({
    mode: z.enum(['on-text', 'interval']).default('on-text').describe('Trigger'),
    every: z.number().min(3).max(120).default(10).describe('Interval (s)'),
    prompt: z.string().default('Describe what you see in one evocative sentence.').describe('Prompt'),
    system: z.string().default('').describe('Persona (system prompt)'),
    vision: z.boolean().default(true).describe('Send camera snapshot'),
  }),
  setup(ctx) {
    if (!ctx.services.api.caps()?.llm) ctx.setStatus('needs-key', 'Add an Anthropic key in Settings.')
    ctx.state.canvas = document.createElement('canvas')
    ctx.state.lastRun = -Infinity
    ctx.state.run = latestWins(
      async (prompt: string) => {
        ctx.setStatus('busy', 'thinking…')
        const parts = [prompt]
        const det = ctx.state.detections
        if (isDetections(det)) parts.push(describeDetections(det))
        let image: string | undefined
        if (ctx.params.vision && isFrame(ctx.state.image) && ctx.state.image.width) image = captureSquare(ctx.state.image, 448, ctx.state.canvas).toDataURL('image/jpeg', 0.7)
        const res = await ctx.services.api.fetch('/api/llm', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ prompt: parts.join('\n\n'), system: ctx.params.system || undefined, image }),
        })
        if (res.status === 402) throw Object.assign(new Error('Add an Anthropic key in Settings.'), { needsKey: true })
        if (!res.ok || !res.body) throw new Error(`LLM ${res.status}`)
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
        let text = ''
        for (;;) {
          const { value, done } = await reader.read()
          if (done || ctx.signal.aborted) break
          text += value
          ctx.emit('text', text)
        }
        return text.trim()
      },
      (text) => {
        ctx.setStatus('ready')
        ctx.emit('final', text)
        ctx.emit('done', 1)
      },
      (err: any) => ctx.setStatus(err?.needsKey ? 'needs-key' : 'error', err?.message),
    )
  },
  onInput(ctx, port, value) {
    if (port === 'prompt' && !ctx.services.api.caps()?.llm) return ctx.setStatus('needs-key', 'Add an Anthropic key in Settings.')
    if (port === 'prompt' && ctx.params.mode === 'on-text' && typeof value === 'string' && value.trim()) {
      ctx.state.run(ctx.params.prompt && ctx.params.prompt !== 'Describe what you see in one evocative sentence.' ? `${ctx.params.prompt}\n\n${value}` : value)
    }
  },
  tick(ctx, inputs, time) {
    ctx.state.detections = inputs.detections
    ctx.state.image = inputs.image
    if (ctx.params.mode !== 'interval' || ctx.state.run.busy() || !ctx.services.api.caps()?.llm) return
    if (performance.now() < ctx.services.media.speakingUntil) return
    if (time - ctx.state.lastRun < ctx.params.every * 1000) return
    ctx.state.lastRun = time
    ctx.state.run(ctx.params.prompt)
  },
  dispose(ctx) {
    ctx.state.run?.cancel()
  },
})

// ─── Voice ───────────────────────────────────────────────────────────────────

const VOICE_KEY = 'singularity.voiceId'

async function ensureVoice(ctx: Ctx<{ engine: string }>): Promise<string | null> {
  const existing = localStorage.getItem(VOICE_KEY)
  if (existing) return existing
  if (ctx.state.asking) return null
  ctx.state.asking = true
  try {
    const id = await ctx.services.ui.requestVoice()
    if (id) localStorage.setItem(VOICE_KEY, id)
    return id
  } finally {
    ctx.state.asking = false
  }
}

function browserSpeak(ctx: Ctx<{ engine: string }>, text: string) {
  return new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1.02
    u.pitch = 0.9
    // Browsers don't expose speechSynthesis audio, so drive the analyser with a wobbling tone.
    const media = ctx.services.media
    const context = media.audioContext()
    const osc = context.createOscillator()
    const amp = context.createGain()
    osc.frequency.value = 90
    amp.gain.value = 0
    osc.connect(amp).connect(ctx.state.out as GainNode)
    osc.start()
    const wobble = setInterval(() => (amp.gain.value = 0.2 + Math.random() * 0.8), 70)
    u.onboundary = () => (amp.gain.value = 1)
    const end = () => {
      clearInterval(wobble)
      osc.stop()
      media.speakingUntil = performance.now() + 300
      resolve()
    }
    u.onend = end
    u.onerror = end
    media.speakingUntil = performance.now() + 60_000
    speechSynthesis.cancel()
    speechSynthesis.speak(u)
  })
}

export const Voice = defineNode<{ engine: 'clone' | 'browser'; volume: number }, AppServices>({
  type: 'ai.voice',
  title: 'Voice',
  category: 'ai',
  runtime: 'server',
  description: 'Speaks text in a clone of your own voice (F5-TTS), recorded live with consent.',
  inputs: { text: { type: 'text' } },
  outputs: { audio: { type: 'audio' }, speaking: { type: 'number' } },
  params: z.object({
    engine: z.enum(['clone', 'browser']).default('clone').describe('Voice'),
    volume: z.number().min(0).max(1.5).default(1).describe('Volume'),
  }),
  actions: [
    {
      id: 'record',
      label: 'Record my voice',
      async run(ctx) {
        localStorage.removeItem(VOICE_KEY)
        const id = await ensureVoice(ctx)
        if (id) ctx.setStatus('ready', 'voice cloned')
      },
    },
    {
      id: 'forget',
      label: 'Forget my voice',
      run(ctx) {
        localStorage.removeItem(VOICE_KEY)
        ctx.setStatus('idle', 'voice forgotten')
      },
    },
  ],
  setup(ctx) {
    const context = ctx.services.media.audioContext()
    const out = context.createGain()
    const speaker = context.createGain()
    speaker.gain.value = ctx.params.volume
    speaker.connect(context.destination)
    Object.assign(ctx.state, { out, speaker, value: { context, node: out } satisfies AudioValue })
    if (ctx.params.engine === 'clone' && !ctx.services.api.caps()?.voice) ctx.setStatus('ready', 'No clone provider: using the browser voice')
    else if (ctx.params.engine === 'clone' && !localStorage.getItem(VOICE_KEY)) ctx.setStatus('idle', 'Will ask to record your voice on first use')

    ctx.state.run = latestWins(
      async (text: string) => {
        const useClone = ctx.params.engine === 'clone' && ctx.services.api.caps()?.voice
        if (!useClone) return browserSpeak(ctx, text)
        const voiceId = await ensureVoice(ctx)
        if (!voiceId) return browserSpeak(ctx, text)
        ctx.setStatus('busy', 'synthesising…')
        const res = await ctx.services.api.fetch('/api/voice/speak', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ voiceId, text }),
        })
        if (res.status === 404) {
          localStorage.removeItem(VOICE_KEY)
          throw new Error('Voice expired. Record it again.')
        }
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Voice ${res.status}`)
        const buffer = await context.decodeAudioData(await res.arrayBuffer())
        ctx.setStatus('ready')
        await new Promise<void>((resolve) => {
          const src = context.createBufferSource()
          src.buffer = buffer
          src.connect(out)
          src.connect(speaker)
          ctx.services.media.speakingUntil = performance.now() + buffer.duration * 1000 + 350
          src.onended = () => resolve()
          src.start()
          ctx.state.src = src
        })
      },
      () => {},
      (err: any) => ctx.setStatus('error', err?.message),
    )
  },
  onParams(ctx, p) {
    ctx.state.speaker.gain.value = p.volume
  },
  onInput(ctx, port, value) {
    if (port === 'text' && typeof value === 'string' && value.trim()) ctx.state.run(value.trim().slice(0, 600))
  },
  tick(ctx) {
    ctx.emit('audio', ctx.state.value)
    ctx.emit('speaking', performance.now() < ctx.services.media.speakingUntil ? 1 : 0)
  },
  dispose(ctx) {
    ctx.state.run?.cancel()
    try {
      ctx.state.src?.stop()
    } catch {
      /* already stopped */
    }
    ctx.state.speaker?.disconnect()
    ctx.state.out?.disconnect()
  },
})
