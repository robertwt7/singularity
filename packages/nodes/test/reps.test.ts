import { describe, expect, it } from 'vitest'
import { createRepCounter, jointAngle, type RepSnapshot } from '../src/lib/reps'
import { ASPECT, dip, jackPose, pushupPose, sequence, squatPose, type Frame } from '../src/testing/poses'

function run(exercise: Parameters<typeof createRepCounter>[0], frames: Frame[]) {
  const counter = createRepCounter(exercise)
  let reps = 0
  const cues = new Set<string>()
  let last!: RepSnapshot
  for (const f of frames) {
    last = counter.update(f.points, ASPECT, f.t)
    if (last.repEvent) reps++
    if (last.cue) cues.add(last.cue.id)
  }
  return { last, reps, cues }
}

describe('geometry', () => {
  it('measures the elbow angle the generator built', () => {
    for (const a of [80, 120, 170]) {
      const p = pushupPose(a)
      expect(jointAngle(p[11], p[13], p[15], ASPECT)).toBeCloseTo(a, 0)
    }
  })
  it('measures the knee angle the generator built', () => {
    for (const a of [80, 120, 170]) {
      const p = squatPose(a)
      expect(jointAngle(p[23], p[25], p[27], ASPECT)).toBeCloseTo(a, 0)
    }
  })
})

describe('push-ups', () => {
  it('counts full reps', () => {
    const { last, reps } = run('pushup', sequence(5, 1.6, (u) => pushupPose(dip(168, 75)(u))))
    expect(last.count).toBe(5)
    expect(reps).toBe(5)
    expect(last.avgForm).toBeGreaterThan(80)
  })

  it('does not count half reps and asks to go lower', () => {
    const { last, cues } = run('pushup', sequence(3, 1.6, (u) => pushupPose(dip(168, 120)(u))))
    expect(last.count).toBe(0)
    expect(last.halfReps).toBe(3)
    expect(cues).toContain('lower')
  })

  it('does not double-count jitter around the thresholds', () => {
    // One rep whose bottom and top both wobble across the thresholds several times.
    const wobble = (u: number) => {
      const base = dip(168, 80)(u)
      return base + 12 * Math.sin(u * 2 * Math.PI * 9)
    }
    const { last } = run('pushup', sequence(1, 3, (u) => pushupPose(wobble(u)), 0.004))
    expect(last.count).toBe(1)
  })

  it('flags sagging hips and scores the reps lower', () => {
    const clean = run('pushup', sequence(3, 1.6, (u) => pushupPose(dip(168, 75)(u))))
    const sag = run('pushup', sequence(3, 1.6, (u) => pushupPose(dip(168, 75)(u), 0.09)))
    expect(sag.cues).toContain('sag')
    expect(sag.last.avgForm).toBeLessThan(clean.last.avgForm - 15)
  })

  it('waits until the whole body is in frame', () => {
    const frames = sequence(3, 1.6, (u) => {
      const p = pushupPose(dip(168, 75)(u))
      p[27] = { ...p[27], v: 0.05 }
      p[28] = { ...p[28], v: 0.05 }
      return p
    })
    const { last } = run('pushup', frames)
    expect(last.ready).toBe(false)
    expect(last.count).toBe(0)
  })
})

describe('squats', () => {
  it('counts deep squats', () => {
    const { last } = run('squat', sequence(4, 2, (u) => squatPose(dip(172, 80)(u))))
    expect(last.count).toBe(4)
  })
  it('does not count shallow squats and asks to go deeper', () => {
    const { last, cues } = run('squat', sequence(3, 2, (u) => squatPose(dip(172, 125)(u))))
    expect(last.count).toBe(0)
    expect(cues).toContain('deeper')
  })
  it('asks for the chest up on a big forward lean', () => {
    const { cues } = run('squat', sequence(2, 2, (u) => squatPose(dip(172, 80)(u), 15 + 45 * (0.5 - 0.5 * Math.cos(u * 2 * Math.PI)))))
    expect(cues).toContain('chest')
  })
})

describe('jumping jacks', () => {
  it('counts each open-close cycle', () => {
    const { last } = run('jack', sequence(6, 1, (u) => jackPose(0.5 - 0.5 * Math.cos(u * 2 * Math.PI))))
    expect(last.count).toBe(6)
  })
  it('ignores small arm waves', () => {
    const { last } = run('jack', sequence(4, 1, (u) => jackPose(0.3 - 0.3 * Math.cos(u * 2 * Math.PI))))
    expect(last.count).toBe(0)
  })
})

describe('plank', () => {
  it('times only while the body line is held', () => {
    const good = sequence(1, 5, () => pushupPose(170))
    const sag = sequence(1, 3, () => pushupPose(170, 0.1), 0.002, good.at(-1)!.t + 33)
    const again = sequence(1, 2, () => pushupPose(170), 0.002, sag.at(-1)!.t + 33)
    const counter = createRepCounter('plank')
    const at = (frames: Frame[]) => frames.map((f) => counter.update(f.points, ASPECT, f.t)).at(-1)!
    expect(at(good).hold).toBeCloseTo(5, 0)
    const broken = at(sag)
    expect(broken.hold).toBeLessThan(6)
    expect(broken.cue?.id).toBe('sag')
    expect(at(again).hold).toBeGreaterThan(6)
  })
})

describe('strictness', () => {
  it('lets easy mode count reps that strict mode calls half reps', () => {
    const frames = sequence(3, 1.6, (u) => pushupPose(dip(168, 108)(u)))
    const strict = createRepCounter('pushup', { strictness: 'strict' })
    const easy = createRepCounter('pushup', { strictness: 'easy' })
    let s, e
    for (const f of frames) {
      s = strict.update(f.points, ASPECT, f.t)
      e = easy.update(f.points, ASPECT, f.t)
    }
    expect(s!.count).toBe(0)
    expect(e!.count).toBe(3)
  })
})
