import { engine } from '../engine/engine'

const VOICE_KEY = 'singularity.voiceId'

export const hasClonedVoice = () => !!localStorage.getItem(VOICE_KEY)

/**
 * Speaks `text` in the visitor's cloned voice, recording one first (with the consent line) if
 * needed. Falls back to the browser voice when no voice model is available or they decline.
 */
export async function speakInMyVoice(text: string, opts: { canClone: boolean }): Promise<'clone' | 'browser'> {
  let voiceId = localStorage.getItem(VOICE_KEY)
  if (opts.canClone && !voiceId) {
    voiceId = await engine.services.ui.requestVoice()
    if (voiceId) localStorage.setItem(VOICE_KEY, voiceId)
  }
  if (opts.canClone && voiceId) {
    const res = await engine.services.api.fetch('/api/voice/speak', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ voiceId, text }),
    })
    if (res.status === 404) localStorage.removeItem(VOICE_KEY)
    if (res.ok) {
      const context = engine.services.media.audioContext()
      const buffer = await context.decodeAudioData(await res.arrayBuffer())
      await new Promise<void>((resolve) => {
        const src = context.createBufferSource()
        src.buffer = buffer
        src.connect(context.destination)
        src.onended = () => resolve()
        src.start()
      })
      return 'clone'
    }
  }
  await new Promise<void>((resolve) => {
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.onend = u.onerror = () => resolve()
    speechSynthesis.speak(u)
  })
  return 'browser'
}
