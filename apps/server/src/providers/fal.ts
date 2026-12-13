import { ProviderError, type Binary, type ImageRequest, type Provider, type SpeakRequest } from './types'

const dataUri = (bytes: Uint8Array, type: string) => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`

async function fetchBinary(url: string): Promise<Binary> {
  if (url.startsWith('data:')) {
    const [head, b64] = url.split(',', 2)
    return { bytes: new Uint8Array(Buffer.from(b64, 'base64')), contentType: head.slice(5).split(';')[0] }
  }
  const res = await fetch(url)
  if (!res.ok) throw new ProviderError(`fal asset fetch failed: ${res.status}`)
  return { bytes: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get('content-type') ?? 'application/octet-stream' }
}

/** fal.ai synchronous REST endpoints. Endpoint ids verified against fal's model pages. */
export function falProvider(key: string, fetchImpl: typeof fetch = fetch): Provider {
  const call = async <T,>(endpoint: string, input: unknown): Promise<T> => {
    const res = await fetchImpl(`https://fal.run/${endpoint}`, {
      method: 'POST',
      headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      throw new ProviderError(`fal ${endpoint}: ${res.status} ${detail.slice(0, 300)}`, res.status === 401 || res.status === 403 ? 401 : 502)
    }
    return (await res.json()) as T
  }

  const steps = (n: number) => String([1, 2, 4, 8].reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)))

  return {
    async image(req: ImageRequest) {
      const common = {
        prompt: req.prompt,
        num_inference_steps: steps(req.steps),
        image_size: { width: req.size, height: req.size },
        seed: req.seed,
        sync_mode: true,
        format: 'jpeg',
      }
      const out = req.image
        ? await call<{ images: { url: string }[] }>('fal-ai/fast-lightning-sdxl/image-to-image', {
            ...common,
            image_url: dataUri(req.image, 'image/jpeg'),
            strength: req.strength,
          })
        : await call<{ images: { url: string }[] }>('fal-ai/fast-lightning-sdxl', common)
      if (!out.images?.[0]?.url) throw new ProviderError('fal returned no image')
      return fetchBinary(out.images[0].url)
    },
    async stt(audio: Binary) {
      const out = await call<{ text: string }>('fal-ai/whisper', { audio_url: dataUri(audio.bytes, audio.contentType), task: 'transcribe', chunk_level: 'none' })
      return out.text?.trim() ?? ''
    },
    async speak(req: SpeakRequest) {
      const out = await call<{ audio_url: { url: string } }>('fal-ai/f5-tts', {
        gen_text: req.text,
        ref_audio_url: dataUri(req.refAudio, 'audio/wav'),
        ref_text: req.refText,
        model_type: 'F5-TTS',
        remove_silence: true,
      })
      return fetchBinary(out.audio_url.url)
    },
  }
}
