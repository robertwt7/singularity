import { ProviderError, type Binary, type ImageRequest, type Provider, type SpeakRequest } from './types'

/** Cached health probe for the Python GPU sidecar (services/gpu). */
export class GpuHealth {
  private ok = false
  private checkedAt = 0
  private inflight: Promise<void> | null = null
  constructor(private url?: string, private ttlMs = 10_000) {}

  healthy() {
    if (this.url && Date.now() - this.checkedAt > this.ttlMs) void this.refresh()
    return this.ok
  }

  refresh(): Promise<void> {
    if (!this.url) return Promise.resolve()
    if (this.inflight) return this.inflight
    this.inflight = fetch(`${this.url}/health`, { signal: AbortSignal.timeout(1500) })
      .then((r) => {
        this.ok = r.ok
      })
      .catch(() => {
        this.ok = false
      })
      .finally(() => {
        this.checkedAt = Date.now()
        this.inflight = null
      })
    return this.inflight
  }
}

const blob = (bytes: Uint8Array, type: string) => new Blob([bytes as BlobPart], { type })

async function expectBinary(res: Response): Promise<Binary> {
  if (!res.ok) throw new ProviderError(`GPU sidecar: ${res.status} ${await res.text().catch(() => '')}`.trim())
  return { bytes: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get('content-type') ?? 'application/octet-stream' }
}

export function localProvider(baseUrl: string): Provider {
  return {
    async image(req: ImageRequest) {
      const form = new FormData()
      form.set('prompt', req.prompt)
      form.set('strength', String(req.strength))
      form.set('steps', String(req.steps))
      form.set('size', String(req.size))
      if (req.seed !== undefined) form.set('seed', String(req.seed))
      if (req.image) form.set('image', blob(req.image, 'image/jpeg'), 'frame.jpg')
      return expectBinary(await fetch(`${baseUrl}/image`, { method: 'POST', body: form }))
    },
    async stt(audio: Binary) {
      const form = new FormData()
      form.set('audio', blob(audio.bytes, audio.contentType), 'speech')
      const res = await fetch(`${baseUrl}/stt`, { method: 'POST', body: form })
      if (!res.ok) throw new ProviderError(`GPU sidecar: ${res.status}`)
      return ((await res.json()) as { text: string }).text
    },
    async speak(req: SpeakRequest) {
      const form = new FormData()
      form.set('text', req.text)
      form.set('ref_text', req.refText)
      form.set('ref_audio', blob(req.refAudio, 'audio/wav'), 'ref.wav')
      return expectBinary(await fetch(`${baseUrl}/speak`, { method: 'POST', body: form }))
    },
  }
}
