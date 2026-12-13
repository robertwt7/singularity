/**
 * A focus timer that knows whether you're there. Focus time only counts while you're at the
 * desk, breaks run regardless, and every so often it asks for an eye break (the 20-20-20 rule:
 * every 20 minutes, look 20 feet away for 20 seconds) that only counts down while you're
 * actually looking away from the screen.
 */

export type FocusMode = 'focus' | 'break' | 'eye-break'
export type FocusEvent = 'focus-done' | 'break-done' | 'eye-break' | 'eye-break-done'

export interface FocusOptions {
  /** 0 turns the countdown off (presence is still tracked). */
  focusMs: number
  breakMs: number
  /** 0 turns eye breaks off. */
  eyeBreakEveryMs: number
  eyeBreakMs: number
}

export interface FocusSnapshot {
  mode: FocusMode
  /** Paused because you're away (focus only). */
  paused: boolean
  /** Time left in this focus block or break; null when the countdown is off. */
  remainingMs: number | null
  /** Time left of looking away, during an eye break. */
  eyeBreakLeftMs: number
  focusedMs: number
  blocks: number
  eyeBreaks: number
  events: FocusEvent[]
}

export const DEFAULT_FOCUS: FocusOptions = { focusMs: 25 * 60_000, breakMs: 5 * 60_000, eyeBreakEveryMs: 20 * 60_000, eyeBreakMs: 20_000 }

export function createFocusSession(opts: FocusOptions = DEFAULT_FOCUS) {
  let mode: FocusMode = 'focus'
  let remaining = opts.focusMs
  let eyeLeft = 0
  let sinceEyeBreak = 0
  let focusedMs = 0
  let blocks = 0
  let eyeBreaks = 0
  let lastT: number | null = null
  let queued: FocusEvent[] = []

  const toBreak = () => {
    mode = 'break'
    remaining = opts.breakMs
    sinceEyeBreak = 0
  }

  /** One step: are you at the desk, and are your eyes off the screen? `t` in ms. */
  function update(input: { present: boolean; lookingAway: boolean }, t: number): FocusSnapshot {
    const dt = lastT === null ? 0 : Math.max(0, Math.min(t - lastT, 2000))
    lastT = t
    const events: FocusEvent[] = queued
    queued = []
    let paused = false

    if (mode === 'eye-break') {
      if (input.lookingAway) eyeLeft -= dt
      if (eyeLeft <= 0) {
        eyeLeft = 0
        eyeBreaks++
        sinceEyeBreak = 0
        mode = 'focus'
        events.push('eye-break-done')
      }
    } else if (mode === 'focus') {
      if (input.present) {
        focusedMs += dt
        sinceEyeBreak += dt
        if (opts.focusMs > 0) remaining -= dt
      } else paused = true
      if (opts.focusMs > 0 && remaining <= 0) {
        blocks++
        toBreak()
        events.push('focus-done')
      } else if (opts.eyeBreakEveryMs > 0 && sinceEyeBreak >= opts.eyeBreakEveryMs) {
        mode = 'eye-break'
        eyeLeft = opts.eyeBreakMs
        events.push('eye-break')
      }
    } else {
      remaining -= dt
      if (remaining <= 0) {
        mode = 'focus'
        remaining = opts.focusMs
        events.push('break-done')
      }
    }

    return {
      mode,
      paused,
      remainingMs: mode === 'eye-break' || (mode === 'focus' && opts.focusMs === 0) ? null : Math.max(0, remaining),
      eyeBreakLeftMs: eyeLeft,
      focusedMs,
      blocks,
      eyeBreaks,
      events,
    }
  }

  return {
    update,
    /** Start a break now (counts the block if you were focusing). */
    takeBreak() {
      if (mode === 'break') return
      if (mode === 'focus' && opts.focusMs > 0) blocks++
      toBreak()
      queued.push('focus-done')
    },
    /** Back to focus straight away. */
    skip() {
      if (mode === 'eye-break') {
        sinceEyeBreak = 0
        eyeLeft = 0
      }
      if (mode !== 'focus') {
        mode = 'focus'
        remaining = opts.focusMs
      }
    },
  }
}
