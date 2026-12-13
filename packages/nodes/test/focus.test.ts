import { describe, expect, it } from 'vitest'
import { createFocusSession, type FocusSnapshot } from '../src/lib/focus'

const MIN = 60_000
const opts = { focusMs: 25 * MIN, breakMs: 5 * MIN, eyeBreakEveryMs: 20 * MIN, eyeBreakMs: 20_000 }

/** Steps a session at 1 s for `seconds`, collecting every event. */
function step(s: ReturnType<typeof createFocusSession>, t: { now: number }, seconds: number, input = { present: true, lookingAway: false }) {
  const events: string[] = []
  let last!: FocusSnapshot
  for (let i = 0; i < seconds; i++) {
    t.now += 1000
    last = s.update(input, t.now)
    events.push(...last.events)
  }
  return { events, last }
}

describe('focus session', () => {
  it('asks for an eye break after 20 minutes at the desk, which only counts while you look away', () => {
    const s = createFocusSession(opts)
    const t = { now: 0 }
    s.update({ present: true, lookingAway: false }, 0)
    const a = step(s, t, 20 * 60)
    expect(a.events).toEqual(['eye-break'])
    expect(a.last.mode).toBe('eye-break')
    // Still staring at the screen: nothing counts down.
    const b = step(s, t, 30)
    expect(b.last.eyeBreakLeftMs).toBe(20_000)
    const c = step(s, t, 20, { present: true, lookingAway: true })
    expect(c.events).toEqual(['eye-break-done'])
    expect(c.last.eyeBreaks).toBe(1)
    expect(c.last.mode).toBe('focus')
  })

  it('pauses focus while you are away and finishes the block when the time is in', () => {
    const s = createFocusSession({ ...opts, eyeBreakEveryMs: 0 })
    const t = { now: 0 }
    s.update({ present: true, lookingAway: false }, 0)
    step(s, t, 10 * 60)
    const away = step(s, t, 5 * 60, { present: false, lookingAway: true })
    expect(away.last.paused).toBe(true)
    expect(away.last.remainingMs).toBe(15 * MIN)
    const back = step(s, t, 15 * 60)
    expect(back.events).toEqual(['focus-done'])
    expect(back.last.mode).toBe('break')
    expect(back.last.blocks).toBe(1)
    expect(back.last.focusedMs).toBe(25 * MIN)
    // Breaks run whether you're there or not.
    const brk = step(s, t, 5 * 60, { present: false, lookingAway: true })
    expect(brk.events).toEqual(['break-done'])
    expect(brk.last.mode).toBe('focus')
  })

  it('with the countdown off, only tracks presence and eye breaks', () => {
    const s = createFocusSession({ ...opts, focusMs: 0 })
    const t = { now: 0 }
    s.update({ present: true, lookingAway: false }, 0)
    const a = step(s, t, 60 * 60)
    expect(a.last.remainingMs).toBeNull()
    expect(a.events).toEqual(['eye-break'])
  })

  it('takes a break on demand and skips back', () => {
    const s = createFocusSession(opts)
    const t = { now: 0 }
    s.update({ present: true, lookingAway: false }, 0)
    step(s, t, 60)
    s.takeBreak()
    const a = step(s, t, 1)
    expect(a.events).toEqual(['focus-done'])
    expect(a.last.mode).toBe('break')
    s.skip()
    expect(step(s, t, 1).last.mode).toBe('focus')
  })
})
