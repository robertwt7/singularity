import { describe, expect, it } from 'vitest'
import { createAligner, words } from '../src/lib/align'
import { countFillers, createDeliveryMeter } from '../src/lib/delivery'
import { rng } from '../src/testing/poses'

const SCRIPT = `Good morning everyone. Today I want to make the case for moving our team to a four day week.
For the last three months we ran a quiet experiment with six volunteers. They shipped the same amount of work,
they took fewer sick days, and every one of them asked to keep going. The cost was close to zero.
So here is my proposal. Starting next quarter, we try it with the whole team for eight weeks,
we measure the same numbers, and we decide together whether to keep it.`

const WRONG = ['for', 'four', 'the', 'a', 'there', 'week', 'team']

/** Reads the script out loud the way speech recognition hears it: mistakes, skips and fillers. */
function noisyReading(script: string, seed = 3) {
  const r = rng(seed)
  const out: string[] = []
  for (const w of words(script)) {
    const roll = (r() + 1) / 2
    if (roll < 0.06) continue // dropped
    if (roll < 0.14) out.push(WRONG[Math.floor(((r() + 1) / 2) * WRONG.length)]) // misheard
    else out.push(w)
    if ((r() + 1) / 2 < 0.05) out.push('um')
  }
  return out
}

describe('script aligner', () => {
  it('tracks a clean reading word by word', () => {
    const script = words(SCRIPT)
    const a = createAligner(SCRIPT)
    for (let k = 1; k <= script.length; k++) {
      const cursor = a.update(script.slice(0, k).join(' '))
      if (k >= 3) expect(Math.abs(cursor - (k - 1))).toBeLessThanOrEqual(1)
    }
  })

  it('tracks a noisy reading closely and never jumps far backwards', () => {
    const spoken = noisyReading(SCRIPT)
    const total = words(SCRIPT).length
    const a = createAligner(SCRIPT)
    let prev = -1
    let close = 0
    for (let k = 1; k <= spoken.length; k++) {
      const cursor = a.update(spoken.slice(0, k).join(' '))
      const expected = (k / spoken.length) * (total - 1)
      if (Math.abs(cursor - expected) <= 5) close++
      expect(cursor).toBeGreaterThanOrEqual(prev - 2)
      prev = cursor
    }
    expect(close / spoken.length).toBeGreaterThan(0.85)
    expect(prev).toBeGreaterThanOrEqual(total - 3)
  })

  it('does not jump ahead on a common word', () => {
    const a = createAligner(SCRIPT)
    a.update('good morning everyone today')
    expect(a.update('good morning everyone today the')).toBeLessThan(8)
  })

  it('catches up after the speaker skips a sentence', () => {
    const script = words(SCRIPT)
    const a = createAligner(SCRIPT)
    const start = script.indexOf('so')
    a.update(script.slice(0, 20).join(' '))
    const spoken = [...script.slice(0, 20), ...script.slice(start, start + 6)]
    expect(a.update(spoken.join(' '))).toBeGreaterThanOrEqual(start + 3)
  })
})

describe('fillers', () => {
  it('counts filler words and phrases', () => {
    expect(countFillers('Um, I think, like, we should, you know, basically go').total).toBe(4)
  })
  it('leaves meaningful uses of "like" alone', () => {
    expect(countFillers('I would like to go. It looks like rain. I like it').total).toBe(0)
  })
})

describe('delivery meter', () => {
  it('measures pace in words per minute', () => {
    const m = createDeliveryMeter()
    for (let t = 0; t <= 60_000; t += 4000) {
      m.level(0.2, t)
      m.final('one two three four five six seven eight nine ten', t)
    }
    expect(m.snapshot(60_000).wpm).toBeGreaterThan(135)
    expect(m.snapshot(60_000).wpm).toBeLessThan(165)
  })

  it('counts long pauses once each', () => {
    const m = createDeliveryMeter()
    m.final('hello there', 0)
    let t = 0
    for (; t < 1000; t += 50) m.level(0.2, t) // talking
    for (; t < 3500; t += 50) m.level(0.001, t) // 2.5 s silence
    for (; t < 4000; t += 50) m.level(0.2, t)
    for (; t < 4600; t += 50) m.level(0.001, t) // a breath, not a pause
    for (; t < 5000; t += 50) m.level(0.2, t)
    expect(m.snapshot(t).pauses).toBe(1)
  })

  it('reports eye contact as the share of time looking at the lens', () => {
    const m = createDeliveryMeter()
    for (let t = 0; t < 10_000; t += 100) m.gaze(t < 7000 ? 0.9 : 0.1, t)
    expect(m.snapshot(10_000).eyeContact).toBeCloseTo(70, -1)
  })
})
