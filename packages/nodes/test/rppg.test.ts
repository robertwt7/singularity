import { describe, expect, it } from 'vitest'
import { createPulseEstimator, QUALITY_THRESHOLD } from '../src/lib/rppg'
import { rng } from '../src/testing/poses'

/**
 * Average skin colour of a face over time: a tiny blood-volume pulse (strongest in green),
 * plus slow lighting drift, head-motion intensity changes and sensor noise.
 */
function skin(bpm: number, seconds: number, opts: { pulse?: number; noise?: number; jitter?: number; seed?: number } = {}) {
  const r = rng(opts.seed ?? 5)
  const base = [168, 112, 92]
  const pbv = [0.33, 0.77, 0.53]
  const amp = opts.pulse ?? 0.006
  const out: { rgb: [number, number, number]; t: number }[] = []
  for (let i = 0; i < seconds * 30; i++) {
    const t = i * (1000 / 30) + (opts.jitter ?? 0) * r()
    const s = t / 1000
    const beat = Math.sin(2 * Math.PI * (bpm / 60) * s) + 0.3 * Math.sin(4 * Math.PI * (bpm / 60) * s + 0.8)
    const light = 1 + 0.03 * Math.sin(2 * Math.PI * 0.05 * s) + 0.015 * Math.sin(2 * Math.PI * 0.4 * s)
    const rgb = base.map((c, k) => c * light * (1 + amp * pbv[k] * beat) + (opts.noise ?? 0.4) * r()) as [number, number, number]
    out.push({ rgb, t })
  }
  return out
}

function measure(samples: ReturnType<typeof skin>) {
  const est = createPulseEstimator()
  let last = est.estimate(0)
  for (const s of samples) {
    est.push(s.rgb, s.t)
    last = est.estimate(s.t)
  }
  return last
}

describe('pulse from skin colour', () => {
  for (const bpm of [58, 72, 96, 128])
    it(`recovers ${bpm} bpm`, () => {
      const r = measure(skin(bpm, 20))
      expect(r.bpm).not.toBeNull()
      expect(Math.abs(r.bpm! - bpm)).toBeLessThanOrEqual(3)
      expect(r.quality).toBeGreaterThan(QUALITY_THRESHOLD)
    })

  it('copes with uneven frame timing', () => {
    const r = measure(skin(80, 20, { jitter: 9, seed: 11 }))
    expect(Math.abs(r.bpm! - 80)).toBeLessThanOrEqual(3)
  })

  it('refuses to report a number from noise', () => {
    const r = measure(skin(72, 20, { pulse: 0, noise: 1.2, seed: 9 }))
    expect(r.quality).toBeLessThan(QUALITY_THRESHOLD)
    expect(r.bpm).toBeNull()
  })

  it('needs a few seconds before it answers', () => {
    const r = measure(skin(72, 4))
    expect(r.bpm).toBeNull()
    expect(r.progress).toBeLessThan(1)
  })
})
