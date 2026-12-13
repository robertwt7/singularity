/**
 * Turns hand landmarks into a few deliberate commands for hands-free use: swipe left or right,
 * pinch to click, hold an open palm, thumbs up. The hard part is not firing by accident, so a
 * hand that just came into view can't swipe, the swing back after a swipe is ignored, and holds
 * need the hand to stay put.
 */
import type { Point3 } from '../values'
import { OneEuro } from './reps'

export type Command = 'next' | 'prev' | 'pinch' | 'palm' | 'confirm'

export interface GestureFrame {
  /** Hands in display space (mirroring applied), 21 points each. */
  hands: Point3[][]
  /** MediaPipe gesture name for the first hand, e.g. Open_Palm, Pointing_Up, Thumb_Up. */
  gesture: string
  /** 0..1, 1 when thumb and index touch. */
  pinch: number
}

export interface GestureSnapshot {
  command: Command | null
  /** Smoothed index fingertip, 0..1 display space. */
  pointer: { x: number; y: number } | null
  pointing: boolean
  /** 0..1 progress of an open-palm hold, for a fill ring. */
  hold: number
}

export const GESTURE = {
  /** A hand must be in view this long before it can swipe (entering the frame isn't a swipe). */
  settleMs: 300,
  windowMs: 250,
  /** Longest gap between two frames that still counts as one movement. */
  sparseMs: 450,
  /** Palm travel across the frame within the window that counts as a swipe. */
  swipeTravel: 0.18,
  cooldownMs: 700,
  /** The swing back after a swipe, in the opposite direction, is ignored this long. */
  reboundMs: 1200,
  pinchOn: 0.8,
  pinchOff: 0.5,
  palmHoldMs: 800,
  /** How far the palm may drift during a hold. */
  holdDrift: 0.05,
  thumbHoldMs: 400,
} as const

const PALM = [0, 5, 9, 13, 17]
const palmCentre = (p: Point3[]) => {
  let x = 0, y = 0
  for (const i of PALM) (x += p[i].x), (y += p[i].y)
  return { x: x / PALM.length, y: y / PALM.length }
}

export function createGestureReader() {
  let handSince: number | null = null
  let track: { t: number; x: number }[] = []
  let lastSwipe: { t: number; dir: 1 | -1 } | null = null
  let pinchArmed = true
  let hold: { gesture: string; since: number; x: number; y: number; fired: boolean } | null = null
  const fx = new OneEuro(1.5, 0.05)
  const fy = new OneEuro(1.5, 0.05)

  function reset() {
    handSince = null
    track = []
    hold = null
    pinchArmed = true
    fx.reset()
    fy.reset()
  }

  /** One frame at time `t` (ms). */
  function push(frame: GestureFrame, t: number): GestureSnapshot {
    // Only a single, clearly visible hand gives commands; two hands are probably doing something else.
    if (frame.hands.length !== 1) {
      reset()
      return { command: null, pointer: null, pointing: false, hold: 0 }
    }
    const pts = frame.hands[0]
    handSince ??= t
    const palm = palmCentre(pts)
    const pointer = { x: fx.filter(pts[8].x, t), y: fy.filter(pts[8].y, t) }
    const pointing = frame.gesture === 'Pointing_Up'
    let command: Command | null = null

    // Swipes: palm travel over a short window, once the hand has settled in view.
    // On a slow device frames can be further apart than the window; then the previous frame
    // still counts, so a quick swipe isn't lost between two samples.
    const previous = track.at(-1)
    track.push({ t, x: palm.x })
    track = track.filter((s) => t - s.t <= GESTURE.windowMs)
    if (track.length < 2 && previous && t - previous.t <= GESTURE.sparseMs) track.unshift(previous)
    const settled = t - handSince >= GESTURE.settleMs
    const travel = palm.x - track[0].x
    if (settled && Math.abs(travel) >= GESTURE.swipeTravel) {
      const dir: 1 | -1 = travel < 0 ? 1 : -1
      const cooling = lastSwipe && t - lastSwipe.t < GESTURE.cooldownMs
      const rebound = lastSwipe && lastSwipe.dir !== dir && t - lastSwipe.t < GESTURE.reboundMs
      if (!cooling && !rebound) {
        // Moving your hand to your left (towards smaller x on a mirrored screen) turns the page forward.
        command = dir === 1 ? 'next' : 'prev'
        lastSwipe = { t, dir }
      }
      track = [{ t, x: palm.x }]
      hold = null
    }

    // Pinch: fires once on the way in, re-arms when the fingers part.
    if (!command) {
      if (pinchArmed && frame.pinch >= GESTURE.pinchOn && settled) {
        command = 'pinch'
        pinchArmed = false
      } else if (frame.pinch <= GESTURE.pinchOff) pinchArmed = true
    }

    // Holds: an open palm or a thumbs up kept still.
    let holdProgress = 0
    const holdable = frame.gesture === 'Open_Palm' || frame.gesture === 'Thumb_Up'
    if (holdable && !command) {
      if (!hold || hold.gesture !== frame.gesture || Math.hypot(palm.x - hold.x, palm.y - hold.y) > GESTURE.holdDrift) {
        hold = { gesture: frame.gesture, since: t, x: palm.x, y: palm.y, fired: false }
      }
      const need = frame.gesture === 'Open_Palm' ? GESTURE.palmHoldMs : GESTURE.thumbHoldMs
      holdProgress = hold.fired ? 0 : Math.min(1, (t - hold.since) / need)
      if (!hold.fired && holdProgress >= 1) {
        hold.fired = true
        command = frame.gesture === 'Open_Palm' ? 'palm' : 'confirm'
      }
    } else if (!holdable) hold = null

    return { command, pointer, pointing, hold: frame.gesture === 'Open_Palm' ? holdProgress : 0 }
  }

  return { push, reset }
}
