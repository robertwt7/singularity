import { describe, expect, it } from 'vitest'
import { createGestureReader, GESTURE, type Command } from '../src/lib/gestures'
import { handPoints } from '../src/testing'

const FPS = 30
const dt = 1000 / FPS

/** Feeds a path of palm positions; returns the commands fired. */
function feed(reader = createGestureReader(), frames: { x?: number; y?: number; gesture?: string; pinch?: number; hands?: number }[], t0 = 0) {
  const commands: Command[] = []
  let t = t0
  for (const f of frames) {
    t += dt
    const hand = handPoints(f.x ?? 0.5, f.y ?? 0.5)
    const hands = f.hands === 0 ? [] : f.hands === 2 ? [hand, handPoints(0.2, 0.5)] : [hand]
    const s = reader.push({ hands, gesture: f.gesture ?? 'None', pinch: f.pinch ?? 0 }, t)
    if (s.command) commands.push(s.command)
  }
  return { commands, t, reader }
}

const still = (n: number, extra = {}) => Array.from({ length: n }, () => ({ x: 0.6, ...extra }))
/** A move from x0 to x1 over `ms`. */
const move = (x0: number, x1: number, ms: number) => {
  const n = Math.max(1, Math.round(ms / dt))
  return Array.from({ length: n }, (_, i) => ({ x: x0 + ((x1 - x0) * (i + 1)) / n }))
}

describe('gesture reader', () => {
  it('swipes left for next and right for previous', () => {
    expect(feed(undefined, [...still(15), ...move(0.6, 0.3, 200)]).commands).toEqual(['next'])
    expect(feed(undefined, [...still(15, { x: 0.3 }), ...move(0.3, 0.6, 200)]).commands).toEqual(['prev'])
  })

  it('still catches a swipe on a slow device (8 frames a second)', () => {
    const reader = createGestureReader()
    const commands: string[] = []
    let t = 0
    for (const x of [0.6, 0.6, 0.6, 0.6, 0.6, 0.4, 0.28, 0.28, 0.28]) {
      t += 125
      const s = reader.push({ hands: [handPoints(x, 0.5)], gesture: 'None', pinch: 0 }, t)
      if (s.command) commands.push(s.command)
    }
    expect(commands).toEqual(['next'])
  })

  it('ignores a hand sweeping into view, and slow drifts', () => {
    expect(feed(undefined, move(0.9, 0.5, 200)).commands).toEqual([])
    expect(feed(undefined, [...still(15), ...move(0.6, 0.3, 1500)]).commands).toEqual([])
  })

  it('ignores the swing back after a swipe', () => {
    const frames = [...still(15), ...move(0.6, 0.3, 200), ...move(0.3, 0.6, 300), ...still(10)]
    expect(feed(undefined, frames).commands).toEqual(['next'])
  })

  it('allows a second swipe in the same direction after the cooldown', () => {
    const frames = [...still(15), ...move(0.6, 0.3, 200), ...move(0.3, 0.6, 600), ...still(Math.ceil(GESTURE.reboundMs / dt)), ...move(0.6, 0.3, 200)]
    expect(feed(undefined, frames).commands).toEqual(['next', 'next'])
  })

  it('jitter does not swipe', () => {
    const frames = Array.from({ length: 90 }, (_, i) => ({ x: 0.5 + Math.sin(i * 1.7) * 0.03 }))
    expect(feed(undefined, frames).commands).toEqual([])
  })

  it('pinch clicks once and re-arms when the fingers part', () => {
    const frames = [...still(12), ...still(10, { pinch: 0.95 }), ...still(5, { pinch: 0.3 }), ...still(10, { pinch: 0.9 })]
    expect(feed(undefined, frames).commands).toEqual(['pinch', 'pinch'])
  })

  it('an open palm held still fires once; a moving palm does not', () => {
    const held = still(Math.ceil(1500 / dt), { gesture: 'Open_Palm' })
    expect(feed(undefined, [...still(10), ...held]).commands).toEqual(['palm'])
    const waving = Array.from({ length: 60 }, (_, i) => ({ x: 0.5 + (i % 10) * 0.012, gesture: 'Open_Palm' }))
    expect(feed(undefined, waving).commands).toEqual([])
  })

  it('thumbs up confirms', () => {
    expect(feed(undefined, [...still(10), ...still(20, { gesture: 'Thumb_Up' })]).commands).toEqual(['confirm'])
  })

  it('two hands never give commands', () => {
    expect(feed(undefined, [...still(15, { hands: 2 }), ...move(0.6, 0.3, 200).map((f) => ({ ...f, hands: 2 })), ...still(10, { hands: 2, pinch: 1 })]).commands).toEqual([])
  })
})
