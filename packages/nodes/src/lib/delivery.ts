/**
 * Delivery metrics for a speaker: pace, filler words, long pauses and eye contact.
 * Pure and time-driven (pass timestamps in ms), so it is tested without a microphone.
 */

const FILLER_PATTERNS: [string, RegExp][] = [
  ['um', /\b(?:u+m+|e+r+m+|u+h+|e+r+)\b/g],
  ['like', /(?<!\b(?:would|i'd|you'd|we'd|they'd|look|looks|looked|feel|feels|i|you|we|they)\s)\blike\b(?!\s+(?:to|it|this|that|a|an|the)\b)/g],
  ['you know', /\byou know\b/g],
  ['basically', /\bbasically\b/g],
  ['actually', /\bactually\b/g],
  ['literally', /\bliterally\b/g],
  ['i mean', /\bi mean\b/g],
  ['sort of', /\bsort of\b/g],
  ['kind of', /\bkind of\b/g],
]

export function countFillers(text: string) {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/[^\p{L}\p{N}'\s]+/gu, ' ')
  const counts: Record<string, number> = {}
  let total = 0
  for (const [name, re] of FILLER_PATTERNS) {
    const n = t.match(re)?.length ?? 0
    if (n) {
      counts[name] = n
      total += n
    }
  }
  return { total, counts }
}

export interface DeliverySnapshot {
  wpm: number
  words: number
  fillers: number
  fillerCounts: Record<string, number>
  pauses: number
  /** 0-100, or null before a face was seen. */
  eyeContact: number | null
  transcript: string
  speakingMs: number
}

const WINDOW_MS = 30_000
const PAUSE_MS = 1500

export function createDeliveryMeter(opts: { silence?: number } = {}) {
  const silence = opts.silence ?? 0.015
  const finals: { t: number; n: number; text: string }[] = []
  let partial = ''
  let firstWordAt: number | null = null
  let quietSince: number | null = null
  let pauseCounted = false
  let pauses = 0
  let gazeOn = 0
  let gazeTotal = 0
  let lastGazeT: number | null = null

  const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length

  return {
    final(text: string, t: number) {
      const n = countWords(text)
      if (!n) return
      firstWordAt ??= t
      finals.push({ t, n, text: text.trim() })
      partial = ''
    },
    partial(text: string, t: number) {
      partial = text
      if (countWords(text)) firstWordAt ??= t
    },
    level(level: number, t: number) {
      if (level >= silence) {
        quietSince = null
        pauseCounted = false
        return
      }
      if (firstWordAt === null) return
      quietSince ??= t
      if (!pauseCounted && t - quietSince >= PAUSE_MS) {
        pauses++
        pauseCounted = true
      }
    },
    gaze(score: number | null, t: number) {
      if (lastGazeT !== null && score !== null) {
        const dt = Math.min(t - lastGazeT, 500)
        gazeTotal += dt
        if (score >= 0.5) gazeOn += dt
      }
      lastGazeT = t
    },
    snapshot(t: number): DeliverySnapshot {
      const transcript = [...finals.map((f) => f.text), partial].filter(Boolean).join(' ')
      const recent = finals.filter((f) => t - f.t <= WINDOW_MS).reduce((n, f) => n + f.n, 0) + countWords(partial)
      const speakingMs = firstWordAt === null ? 0 : t - firstWordAt
      const span = Math.min(WINDOW_MS, Math.max(speakingMs, 5000))
      const fill = countFillers(transcript)
      return {
        wpm: firstWordAt === null ? 0 : Math.round((recent / span) * 60_000),
        words: countWords(transcript),
        fillers: fill.total,
        fillerCounts: fill.counts,
        pauses,
        eyeContact: gazeTotal > 1000 ? Math.round((gazeOn / gazeTotal) * 100) : null,
        transcript,
        speakingMs,
      }
    },
  }
}
