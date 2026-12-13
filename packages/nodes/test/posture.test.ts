import { describe, expect, it } from 'vitest'
import { createPostureMonitor, distanceCm, faceMetrics, POSTURE, type PostureSnapshot } from '../src/lib/posture'
import { facePoints, ASPECT, type FaceOpts } from '../src/testing'

const FPS = 10
const step = 1000 / FPS

/** Runs a monitor through segments of [face options or null for no face, seconds]. */
function run(segments: [FaceOpts | null, number, number?][], monitor = createPostureMonitor(), t0 = 0) {
  let t = t0
  const out: (PostureSnapshot & { t: number })[] = []
  for (const [face, seconds, blink] of segments) {
    for (let i = 0; i < seconds * FPS; i++) {
      t += step
      const m = face ? faceMetrics(facePoints(face), ASPECT) : null
      out.push({ ...monitor.push(m, face ? (blink ?? 0) : null, t), t })
    }
  }
  return { out, t, monitor }
}

function calibrated() {
  const monitor = createPostureMonitor()
  monitor.calibrate(0)
  const r = run([[{}, 4]], monitor)
  return { monitor, t: r.t, last: r.out.at(-1)! }
}

const nudges = (out: { nudge: unknown }[]) => out.filter((s) => s.nudge).map((s) => (s.nudge as { id: string }).id)

describe('face metrics', () => {
  it('reads width, roll and pitch, mirrored or not', () => {
    for (const mirrored of [true, false]) {
      const m = faceMetrics(facePoints({ width: 0.3, roll: 10, pitch: 0.5, mirrored }), ASPECT)!
      expect(m.width).toBeCloseTo(0.3, 3)
      expect(m.roll).toBeCloseTo(10, 1)
      expect(m.pitch).toBeCloseTo(0.5, 3)
    }
  })

  it('estimates distance from the iris', () => {
    for (const cm of [40, 60, 80]) {
      const m = faceMetrics(facePoints({ distance: cm }), ASPECT)!
      expect(distanceCm(m.iris)!).toBeCloseTo(cm, 0)
    }
  })
})

describe('posture monitor', () => {
  it('calibrates over three seconds, then reads good', () => {
    const { last } = calibrated()
    expect(last.calibrated).toBe(true)
    expect(last.state).toBe('good')
    expect(last.distance).toBeGreaterThan(55)
  })

  it('nudges about leaning in only after it is held, then waits out the cooldown', () => {
    const { monitor, t } = calibrated()
    const lean = { width: 0.3 * 1.3, distance: 45 }
    const { out } = run([[lean, 30]], monitor, t)
    const first = out.findIndex((s) => s.nudge)
    expect(first).toBeGreaterThan(-1)
    expect(out[first].t - t).toBeGreaterThanOrEqual(POSTURE.holdMs)
    expect(out[first].nudge!.id).toBe('leaning-in')
    expect(nudges(out)).toEqual(['leaning-in'])
    expect(out.at(-1)!.state).toBe('leaning-in')
  })

  it('ignores a quick lean to read something', () => {
    const { monitor, t } = calibrated()
    const { out } = run([[{ width: 0.39 }, 12], [{}, 5], [{ width: 0.39 }, 12], [{}, 5]], monitor, t)
    expect(nudges(out)).toEqual([])
    expect(out.at(-1)!.state).toBe('good')
  })

  it('a flicker of good posture does not reset a held slouch', () => {
    const { monitor, t } = calibrated()
    const slouch = { cy: 0.45 + 0.08, pitch: 0.55 }
    const { out } = run([[slouch, 12], [{}, 0.5], [slouch, 12]], monitor, t)
    expect(nudges(out)).toEqual(['slouching'])
  })

  it('spots a tilted head and a small drop with the head tipped down', () => {
    let { monitor, t } = calibrated()
    expect(nudges(run([[{ roll: 18 }, 25]], monitor, t).out)).toEqual(['tilted'])
    ;({ monitor, t } = calibrated())
    expect(nudges(run([[{ cy: 0.49, pitch: 0.53 }, 25]], monitor, t).out)).toEqual(['slouching'])
    ;({ monitor, t } = calibrated())
    expect(nudges(run([[{ cy: 0.49 }, 25]], monitor, t).out)).toEqual([])
  })

  it('goes away without a face, and coming back restarts the clock', () => {
    const { monitor, t } = calibrated()
    const { out } = run([[{ width: 0.39 }, 15], [null, 8], [{ width: 0.39 }, 15]], monitor, t)
    expect(out.some((s) => s.state === 'away' && !s.present)).toBe(true)
    expect(nudges(out)).toEqual([])
  })

  it('counts blinks and nudges a stare', () => {
    const { monitor, t } = calibrated()
    // 15 blinks a minute: eyes shut for 0.2 s every 4 s.
    const blinking: [FaceOpts, number, number][] = []
    for (let i = 0; i < 20; i++) blinking.push([{}, 3.8, 0], [{}, 0.2, 0.9])
    const a = run(blinking, monitor, t)
    expect(a.out.at(-1)!.blinkRate).toBeGreaterThanOrEqual(14)
    expect(a.out.at(-1)!.blinkRate).toBeLessThanOrEqual(16)
    expect(nudges(a.out)).toEqual([])
    const b = run([[{}, 70, 0]], monitor, a.t)
    expect(nudges(b.out)).toEqual(['blink'])
  })

  it('scores the share of time in good posture', () => {
    const { monitor, t } = calibrated()
    const { out } = run([[{}, 30], [{ width: 0.39 }, 30]], monitor, t)
    const score = out.at(-1)!.score
    expect(score).toBeGreaterThan(40)
    expect(score).toBeLessThan(60)
  })
})
