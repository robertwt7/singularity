/**
 * Synthetic MediaPipe-style pose sequences (33 landmarks, display-normalized) for tests and the
 * dev replay hook. Geometry is built in "world" units where x is scaled by the frame aspect,
 * so joint angles here are true angles.
 */
import type { Point3 } from '../values'

export const ASPECT = 16 / 9
const deg = (d: number) => (d * Math.PI) / 180

type XY = [number, number]
const blank = (): Point3[] => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 0.1 }))
function place(pts: Point3[], idx: number[], [X, Y]: XY, v = 0.95) {
  for (const i of idx) pts[i] = { x: X / ASPECT, y: Y, z: 0, v }
}
const L = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, nose: 0 }
const R = { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 }

/** Side view push-up/plank. `sag` > 0 drops the hips below the shoulder-ankle line, < 0 lifts them. */
export function pushupPose(elbowDeg: number, sag = 0): Point3[] {
  const a = 0.16, b = 0.16
  const d = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(deg(elbowDeg)))
  const floor = 0.8
  const W: XY = [0.55, floor]
  const S: XY = [0.55, floor - d]
  const h = (a * a - b * b + d * d) / (2 * d)
  const E: XY = [S[0] + Math.sqrt(Math.max(a * a - h * h, 0)), S[1] + h]
  const A: XY = [S[0] + 0.75, floor - 0.02]
  const H: XY = [(S[0] + A[0]) / 2, (S[1] + A[1]) / 2 + sag]
  const pts = blank()
  place(pts, [L.nose], [S[0] - 0.08, S[1] - 0.02])
  place(pts, [L.shoulder, R.shoulder], S)
  place(pts, [L.elbow, R.elbow], E)
  place(pts, [L.wrist, R.wrist], W)
  place(pts, [L.hip, R.hip], H)
  place(pts, [L.knee, R.knee], [(H[0] + A[0]) / 2, (H[1] + A[1]) / 2])
  place(pts, [L.ankle, R.ankle], A)
  return pts
}

/** Side view squat. `lean` is the torso angle from vertical in degrees. */
export function squatPose(kneeDeg: number, lean = 15): Point3[] {
  const shin = 0.2, thigh = 0.2, torso = 0.3
  const A: XY = [0.7, 0.92]
  // The person faces -x; the shin leans slightly forward from the ankle.
  const K: XY = [A[0] - shin * Math.sin(deg(10)), A[1] - shin * Math.cos(deg(10))]
  const toAnkle = Math.atan2(A[1] - K[1], A[0] - K[0])
  const toHip = toAnkle - deg(kneeDeg) // the thigh swings back behind the knee as the angle closes
  const H: XY = [K[0] + thigh * Math.cos(toHip), K[1] + thigh * Math.sin(toHip)]
  const S: XY = [H[0] - torso * Math.sin(deg(lean)), H[1] - torso * Math.cos(deg(lean))]
  const pts = blank()
  place(pts, [L.nose], [S[0], S[1] - 0.08])
  place(pts, [L.shoulder, R.shoulder], S)
  place(pts, [L.elbow, R.elbow], [S[0] - 0.05, S[1] + 0.12])
  place(pts, [L.wrist, R.wrist], [S[0] - 0.12, S[1] + 0.1])
  place(pts, [L.hip, R.hip], H)
  place(pts, [L.knee, R.knee], K)
  place(pts, [L.ankle, R.ankle], A)
  return pts
}

/** Front view jumping jack, `open` from 0 (closed) to 1 (arms up, legs wide). */
export function jackPose(open: number): Point3[] {
  const cx = 0.89, sw = 0.12 // shoulder width (world units)
  const pts = blank()
  const sy = 0.35
  place(pts, [L.nose], [cx, 0.25])
  place(pts, [L.shoulder], [cx + sw / 2, sy])
  place(pts, [R.shoulder], [cx - sw / 2, sy])
  const wy = 0.6 - 0.45 * open, wx = sw / 2 + 0.05 + 0.1 * Math.sin(open * Math.PI)
  place(pts, [L.wrist], [cx + wx, wy])
  place(pts, [R.wrist], [cx - wx, wy])
  place(pts, [L.elbow], [cx + (sw / 2 + wx) / 2 + 0.03, (sy + wy) / 2])
  place(pts, [R.elbow], [cx - (sw / 2 + wx) / 2 - 0.03, (sy + wy) / 2])
  place(pts, [L.hip], [cx + 0.05, 0.6])
  place(pts, [R.hip], [cx - 0.05, 0.6])
  const ax = 0.05 + 0.13 * open
  place(pts, [L.knee], [cx + (0.05 + ax) / 2, 0.75])
  place(pts, [R.knee], [cx - (0.05 + ax) / 2, 0.75])
  place(pts, [L.ankle], [cx + ax, 0.9])
  place(pts, [R.ankle], [cx - ax, 0.9])
  return pts
}

/** A tiny seeded PRNG so noisy sequences are reproducible. */
export function rng(seed = 1) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1
}

export interface Frame {
  t: number
  points: Point3[]
}

/**
 * Repeats a motion `reps` times: `value(u)` maps progress 0..1 through one rep to a pose.
 * Frames are 30 fps; `jitter` adds noise to every coordinate.
 */
export function sequence(reps: number, secondsPerRep: number, pose: (u: number) => Point3[], jitter = 0.002, start = 0, seed = 7): Frame[] {
  const noise = rng(seed)
  const frames: Frame[] = []
  const n = Math.round(secondsPerRep * 30)
  for (let r = 0; r < reps; r++)
    for (let i = 0; i < n; i++) {
      const pts = pose(i / n).map((p) => ({ ...p, x: p.x + noise() * jitter, y: p.y + noise() * jitter }))
      frames.push({ t: start + (r * n + i) * (1000 / 30), points: pts })
    }
  return frames
}

/** Cosine ease from `top` down to `bottom` and back, for u in 0..1. */
export const dip = (top: number, bottom: number) => (u: number) => top - (top - bottom) * (0.5 - 0.5 * Math.cos(u * 2 * Math.PI))
