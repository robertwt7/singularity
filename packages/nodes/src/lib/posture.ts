/**
 * Desk posture from face landmarks alone (a laptop camera rarely sees your shoulders).
 * You calibrate once, sitting how you want to sit, and everything after is measured against
 * that: leaning in makes your face bigger, slouching drops it and tips it down, and a tilted
 * head rolls the eye line. A nudge needs the same bad posture held for a while, so a quick
 * lean to read something never nags you.
 */
import type { Point3 } from '../values'

export type PostureState = 'good' | 'leaning-in' | 'slouching' | 'tilted' | 'away'
export type NudgeId = Exclude<PostureState, 'good' | 'away'> | 'blink'

export interface FaceMetrics {
  /** Cheek-to-cheek width, in frame heights. */
  width: number
  /** Vertical centre of the face, 0 (top) to 1 (bottom). */
  cy: number
  /** Eye-line angle, degrees. */
  roll: number
  /** Where the nose tip sits between eye line (0) and chin (1); grows as the head tips down. */
  pitch: number
  /** Iris diameter as a fraction of the frame width (for distance). */
  iris: number
}

export interface Nudge {
  id: NudgeId
  text: string
}

export interface PostureSnapshot {
  calibrated: boolean
  /** 0..1 while calibrating, 1 once done. */
  calibration: number
  state: PostureState
  present: boolean
  /** Share of present time in good posture since calibration, 0-100. */
  score: number
  presentMs: number
  goodMs: number
  /** Blinks per minute over the last minute (null until there is enough to say). */
  blinkRate: number | null
  /** Rough eye-to-camera distance in cm (null without a face). */
  distance: number | null
  /** Set only on the frame a nudge fires. */
  nudge: Nudge | null
}

export const NUDGES: Record<NudgeId, string> = {
  'leaning-in': 'You’re leaning in. Sit back a little.',
  slouching: 'You’re slouching. Lift your head and roll your shoulders back.',
  tilted: 'Your head is tilted. Level it out.',
  blink: 'You’re staring. Blink slowly a few times.',
}

export const POSTURE = {
  calibrateMs: 3000,
  /** Face width ratio to baseline that counts as leaning in. */
  leanRatio: 1.18,
  /** Drop of the face centre (frame heights) that counts as slouching on its own… */
  slouchDrop: 0.06,
  /** …or a smaller drop together with the head tipping down. */
  slouchDropWithPitch: 0.03,
  pitchDown: 0.05,
  tiltDeg: 12,
  awayMs: 5000,
  /** A bad state must hold this long before a nudge. */
  holdMs: 20_000,
  /** Brief flickers shorter than this don't break a held state. */
  graceMs: 1500,
  cooldownMs: 5 * 60_000,
  /** Fewer blinks a minute than this is staring. */
  lowBlinkRate: 8,
  blinkClosed: 0.5,
  blinkOpen: 0.3,
} as const

/** Average adult iris diameter, the one body measurement that barely varies between people. */
const IRIS_CM = 1.17
/** Typical laptop webcam horizontal field of view. */
const HFOV = (60 * Math.PI) / 180

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Head measurements from 478 face landmarks in display space (x as a fraction of frame width). */
export function faceMetrics(p: Point3[], aspect: number): FaceMetrics | null {
  if (p.length < 478) return null
  const X = (i: number) => p[i].x * aspect
  const Y = (i: number) => p[i].y
  const width = Math.hypot(X(454) - X(234), Y(454) - Y(234))
  if (width < 1e-4) return null
  // Eye line, pointing left-to-right on screen whatever the mirroring.
  let ex = X(263) - X(33)
  let ey = Y(263) - Y(33)
  if (ex < 0) (ex = -ex), (ey = -ey)
  const len = Math.hypot(ex, ey) || 1
  const roll = (Math.atan2(ey, ex) * 180) / Math.PI
  // Perpendicular, pointing down the face.
  const nx = -ey / len
  const ny = ex / len
  const mx = (X(33) + X(263)) / 2
  const my = (Y(33) + Y(263)) / 2
  const along = (i: number) => (X(i) - mx) * nx + (Y(i) - my) * ny
  const chin = along(152)
  const pitch = chin > 1e-4 ? along(1) / chin : 0.5
  const irisD = (Math.hypot(X(469) - X(471), Y(469) - Y(471)) + Math.hypot(X(474) - X(476), Y(474) - Y(476))) / 2
  return { width, cy: (Y(10) + Y(152)) / 2, roll, pitch, iris: irisD / aspect }
}

/** Eye-to-camera distance in cm from the iris size: about (iris cm × focal length) / iris px. */
export function distanceCm(iris: number) {
  if (iris <= 0) return null
  return (IRIS_CM / (2 * Math.tan(HFOV / 2))) / iris
}

/** Which posture these metrics show against a calibrated baseline. */
export function classify(m: FaceMetrics, base: FaceMetrics): Exclude<PostureState, 'away'> {
  if (m.width / base.width >= POSTURE.leanRatio) return 'leaning-in'
  const drop = m.cy - base.cy
  const down = m.pitch - base.pitch
  if (drop > POSTURE.slouchDrop || (drop > POSTURE.slouchDropWithPitch && down > POSTURE.pitchDown)) return 'slouching'
  if (Math.abs(m.roll - base.roll) > POSTURE.tiltDeg) return 'tilted'
  return 'good'
}

export function createPostureMonitor() {
  let base: FaceMetrics | null = null
  let calibStart: number | null = null
  let calibSamples: FaceMetrics[] = []
  let smooth: FaceMetrics | null = null
  let lastT: number | null = null
  let lastFaceT = -Infinity
  // The held state: what we believe, since when, and when the frames started disagreeing.
  let held: Exclude<PostureState, 'away'> = 'good'
  let heldSince = 0
  let mismatchSince: number | null = null
  const lastNudge = new Map<NudgeId, number>()
  let presentMs = 0
  let goodMs = 0
  let eyesClosed = false
  let blinks: number[] = []
  let blinkPresentMs = 0
  let distance: number | null = null

  const due = (id: NudgeId, t: number) => t - (lastNudge.get(id) ?? -Infinity) >= POSTURE.cooldownMs

  function calibrate(t: number) {
    calibStart = t
    calibSamples = []
    base = null
  }

  function reset() {
    base = null
    calibStart = null
    calibSamples = []
    smooth = null
    lastT = null
    lastFaceT = -Infinity
    held = 'good'
    mismatchSince = null
    lastNudge.clear()
    presentMs = goodMs = blinkPresentMs = 0
    blinks = []
    eyesClosed = false
  }

  /** One frame: face metrics (null when no face is found), the blink blendshape, and the time in ms. */
  function push(metrics: FaceMetrics | null, blink: number | null, t: number): PostureSnapshot {
    const dt = lastT === null ? 0 : Math.min(t - lastT, 1000)
    lastT = t
    let nudge: Nudge | null = null

    if (metrics) {
      lastFaceT = t
      const a = smooth ? 1 - Math.exp(-dt / 400) : 1
      smooth = smooth
        ? {
            width: smooth.width + (metrics.width - smooth.width) * a,
            cy: smooth.cy + (metrics.cy - smooth.cy) * a,
            roll: smooth.roll + (metrics.roll - smooth.roll) * a,
            pitch: smooth.pitch + (metrics.pitch - smooth.pitch) * a,
            iris: smooth.iris + (metrics.iris - smooth.iris) * a,
          }
        : { ...metrics }
      distance = distanceCm(smooth.iris)
    }
    const present = t - lastFaceT < POSTURE.awayMs

    // Calibration: the median of a few seconds of sitting well.
    let calibration = base ? 1 : 0
    if (calibStart !== null && !base) {
      if (metrics) calibSamples.push(metrics)
      calibration = Math.min(1, (t - calibStart) / POSTURE.calibrateMs)
      if (calibration >= 1 && calibSamples.length >= 5) {
        base = {
          width: median(calibSamples.map((s) => s.width)),
          cy: median(calibSamples.map((s) => s.cy)),
          roll: median(calibSamples.map((s) => s.roll)),
          pitch: median(calibSamples.map((s) => s.pitch)),
          iris: median(calibSamples.map((s) => s.iris)),
        }
        calibStart = null
        held = 'good'
        heldSince = t
        mismatchSince = null
      } else if (calibration >= 1) calibration = 0.99
    }

    let state: PostureState = present ? held : 'away'
    if (base && present) {
      presentMs += dt
      const now = metrics && smooth ? classify(smooth, base) : held
      if (now === held) mismatchSince = null
      else {
        mismatchSince ??= t
        if (t - mismatchSince >= POSTURE.graceMs) {
          held = now
          heldSince = mismatchSince
          mismatchSince = null
        }
      }
      state = held
      if (held === 'good') goodMs += dt
      else if (t - heldSince >= POSTURE.holdMs && due(held, t)) {
        lastNudge.set(held, t)
        nudge = { id: held, text: NUDGES[held] }
      }
    } else if (base && !present) {
      // Coming back from a break starts the clock again.
      held = 'good'
      heldSince = t
      mismatchSince = null
    }

    // Blinks: closed above one threshold, open again below a lower one.
    if (present && blink !== null) {
      blinkPresentMs += dt
      if (!eyesClosed && blink > POSTURE.blinkClosed) {
        eyesClosed = true
        blinks.push(t)
      } else if (eyesClosed && blink < POSTURE.blinkOpen) eyesClosed = false
    }
    blinks = blinks.filter((b) => t - b <= 60_000)
    const window = Math.min(blinkPresentMs, 60_000)
    const blinkRate = window >= 20_000 ? Math.round((blinks.length / window) * 60_000) : null
    if (!nudge && base && present && blinkPresentMs >= 60_000 && blinkRate !== null && blinkRate < POSTURE.lowBlinkRate && due('blink', t)) {
      lastNudge.set('blink', t)
      nudge = { id: 'blink', text: NUDGES.blink }
    }

    return {
      calibrated: !!base,
      calibration,
      state: base ? state : present ? 'good' : 'away',
      present,
      score: presentMs > 0 ? Math.round((goodMs / presentMs) * 100) : 100,
      presentMs,
      goodMs,
      blinkRate,
      distance: present ? distance : null,
      nudge,
    }
  }

  return { push, calibrate, reset, get baseline() { return base } }
}
