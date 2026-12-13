/** Encode an AudioBuffer as 16-bit mono PCM WAV (what the voice models want as reference). */
export function encodeWav(buffer: AudioBuffer, targetRate = 24000): Blob {
  const mono = new Float32Array(buffer.length)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c)
    for (let i = 0; i < ch.length; i++) mono[i] += ch[i] / buffer.numberOfChannels
  }
  const ratio = buffer.sampleRate / targetRate
  const length = Math.floor(mono.length / ratio)
  const out = new DataView(new ArrayBuffer(44 + length * 2))
  const str = (o: number, s: string) => [...s].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)))
  str(0, 'RIFF')
  out.setUint32(4, 36 + length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, 1, true)
  out.setUint32(24, targetRate, true)
  out.setUint32(28, targetRate * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  str(36, 'data')
  out.setUint32(40, length * 2, true)
  for (let i = 0; i < length; i++) {
    const s = Math.max(-1, Math.min(1, mono[Math.floor(i * ratio)]))
    out.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Blob([out.buffer], { type: 'audio/wav' })
}
