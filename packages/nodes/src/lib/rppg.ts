/**
 * Remote photoplethysmography: heart rate from the tiny colour changes blood flow makes in skin.
 *
 * Feed the average RGB of a skin region every frame. The estimator resamples to a steady 30 Hz,
 * separates the pulse from lighting and motion with the POS method (Wang et al., "Algorithmic
 * Principles of Remote PPG", 2017), and finds the dominant frequency in the 42-210 bpm band.
 * `quality` is the share of in-band power at the pulse and its harmonic; below the threshold no
 * number is reported.
 */

export const QUALITY_THRESHOLD = 0.25

const FS = 30
const WINDOW_S = 10
const MIN_S = 6
const KEEP_MS = 16_000
const POS_L = Math.round(1.6 * FS)
const NFFT = 1024
const LO_HZ = 0.7
const HI_HZ = 3.5

export interface PulseEstimate {
  bpm: number | null
  /** 0..1, how clearly a pulse stands out from noise. */
  quality: number
  /** 0..1 progress towards the first reading. */
  progress: number
  /** The recovered pulse wave over the last few seconds, -1..1. */
  wave: number[]
  /** True on the estimate that lands on a heartbeat peak. */
  beat: boolean
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wr = Math.cos(ang), wi = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2
        const tr = re[b] * cr - im[b] * ci
        const ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = nr
      }
    }
  }
}

const mean = (a: ArrayLike<number>, from = 0, to = a.length) => {
  let s = 0
  for (let i = from; i < to; i++) s += a[i]
  return s / (to - from)
}
const std = (a: number[]) => {
  const m = mean(a)
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length)
}

/** POS: project normalised RGB onto the plane orthogonal to skin tone, then overlap-add. */
export function pos(r: number[], g: number[], b: number[]) {
  const n = r.length
  const h = new Array<number>(n).fill(0)
  for (let end = POS_L; end <= n; end++) {
    const from = end - POS_L
    const mr = mean(r, from, end), mg = mean(g, from, end), mb = mean(b, from, end)
    const s1: number[] = [], s2: number[] = []
    for (let i = from; i < end; i++) {
      const cr = r[i] / mr, cg = g[i] / mg, cb = b[i] / mb
      s1.push(cg - cb)
      s2.push(cg + cb - 2 * cr)
    }
    const alpha = std(s1) / (std(s2) || 1e-9)
    const win = s1.map((x, i) => x + alpha * s2[i])
    const m = mean(win)
    for (let i = 0; i < POS_L; i++) h[from + i] += win[i] - m
  }
  return h
}

function detrend(x: number[]) {
  const n = x.length
  const tm = (n - 1) / 2
  const xm = mean(x)
  let num = 0, den = 0
  for (let i = 0; i < n; i++) {
    num += (i - tm) * (x[i] - xm)
    den += (i - tm) ** 2
  }
  const slope = num / (den || 1)
  return x.map((v, i) => v - xm - slope * (i - tm))
}

/** Dominant frequency in the heart-rate band, and how much of the band's power it holds. */
export function spectralPeak(signal: number[]) {
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT)
  const n = Math.min(signal.length, NFFT)
  for (let i = 0; i < n; i++) re[i] = signal[signal.length - n + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)))
  fft(re, im)
  const power = (k: number) => re[k] ** 2 + im[k] ** 2
  const bin = (hz: number) => Math.round((hz * NFFT) / FS)
  const lo = bin(LO_HZ), hi = bin(HI_HZ), top = Math.min(bin(7), NFFT / 2 - 1)
  let peak = lo
  for (let k = lo; k <= hi; k++) if (power(k) > power(peak)) peak = k
  // Parabolic interpolation for sub-bin precision.
  const a = power(peak - 1), b = power(peak), c = power(peak + 1)
  const shift = a - 2 * b + c === 0 ? 0 : (0.5 * (a - c)) / (a - 2 * b + c)
  const hz = ((peak + shift) * FS) / NFFT
  let total = 0
  for (let k = lo; k <= top; k++) total += power(k)
  let signalPower = 0
  for (const center of [peak, 2 * peak]) for (let k = center - 2; k <= center + 2; k++) if (k >= lo && k <= top) signalPower += power(k)
  return { hz, quality: total ? signalPower / total : 0 }
}

export function createPulseEstimator() {
  const samples: { t: number; rgb: [number, number, number] }[] = []
  let smoothed: number | null = null
  let lastBeatAt = -Infinity
  let lastWave: number[] = []

  function push(rgb: [number, number, number], t: number) {
    if (samples.length && t <= samples[samples.length - 1].t) return
    samples.push({ t, rgb })
    while (samples.length && t - samples[0].t > KEEP_MS) samples.shift()
  }

  /** Linear resample of the newest `seconds` of samples onto a 30 Hz grid. */
  function resample(seconds: number) {
    const end = samples[samples.length - 1].t
    const n = Math.floor(seconds * FS)
    const r: number[] = [], g: number[] = [], b: number[] = []
    let j = 0
    for (let i = 0; i < n; i++) {
      const t = end - (n - 1 - i) * (1000 / FS)
      while (j < samples.length - 2 && samples[j + 1].t < t) j++
      const s0 = samples[j], s1 = samples[Math.min(j + 1, samples.length - 1)]
      const u = s1.t === s0.t ? 0 : Math.max(0, Math.min(1, (t - s0.t) / (s1.t - s0.t)))
      r.push(s0.rgb[0] + (s1.rgb[0] - s0.rgb[0]) * u)
      g.push(s0.rgb[1] + (s1.rgb[1] - s0.rgb[1]) * u)
      b.push(s0.rgb[2] + (s1.rgb[2] - s0.rgb[2]) * u)
    }
    return { r, g, b }
  }

  function estimate(t: number): PulseEstimate {
    const span = samples.length > 1 ? (samples[samples.length - 1].t - samples[0].t) / 1000 : 0
    const progress = Math.min(1, span / MIN_S)
    if (span < MIN_S) return { bpm: null, quality: 0, progress, wave: [], beat: false }

    const { r, g, b } = resample(Math.min(WINDOW_S, span))
    const h = detrend(pos(r, g, b))
    const { hz, quality } = spectralPeak(h)
    const ok = quality >= QUALITY_THRESHOLD
    const bpm = hz * 60
    if (ok) smoothed = smoothed === null ? bpm : smoothed + (bpm - smoothed) * 0.15
    else if (quality < QUALITY_THRESHOLD * 0.6) smoothed = null

    // A display wave: lightly smoothed, slow drift removed, last 5 s, scaled to -1..1.
    const tail = h.slice(-5 * FS)
    const sm = tail.map((_, i) => mean(tail, Math.max(0, i - 2), Math.min(tail.length, i + 3)))
    const peakAbs = Math.max(...sm.map(Math.abs), 1e-9)
    lastWave = sm.map((v) => v / peakAbs)

    // A beat is a local maximum near the end of the wave, at most once per period.
    let beat = false
    const period = smoothed ? 60_000 / smoothed : 600
    const k = lastWave.length - 2
    if (smoothed && k > 1 && lastWave[k] > lastWave[k - 1] && lastWave[k] >= lastWave[k + 1] && lastWave[k] > 0.2 && t - lastBeatAt > period * 0.6) {
      beat = true
      lastBeatAt = t
    }

    return { bpm: ok && smoothed ? Math.round(smoothed) : null, quality, progress, wave: lastWave, beat }
  }

  return {
    push,
    estimate,
    reset() {
      samples.length = 0
      smoothed = null
      lastWave = []
    },
  }
}
