export interface ImageRequest {
  prompt: string
  /** JPEG/PNG bytes for img2img; omit for txt2img. */
  image?: Uint8Array
  strength: number
  steps: number
  seed?: number
  size: number
}

export interface SpeakRequest {
  text: string
  refAudio: Uint8Array
  refText: string
}

export interface Binary {
  bytes: Uint8Array
  contentType: string
}

export interface Provider {
  image(req: ImageRequest): Promise<Binary>
  stt(audio: Binary): Promise<string>
  speak(req: SpeakRequest): Promise<Binary>
}

export class ProviderError extends Error {
  constructor(message: string, public status = 502) {
    super(message)
  }
}
