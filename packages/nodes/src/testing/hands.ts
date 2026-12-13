/** Synthetic 21-point hands (display space) for tests and the dev replay hook. */
import type { Point3 } from '../values'

/** An upright hand with its palm centred at (cx, cy). */
export function handPoints(cx = 0.5, cy = 0.5, size = 0.12): Point3[] {
  const pts: Point3[] = Array.from({ length: 21 }, () => ({ x: cx, y: cy, z: 0 }))
  const at = (u: number, v: number): Point3 => ({ x: cx + u * size, y: cy + v * size, z: 0 })
  pts[0] = at(0, 0.5) // wrist
  ;[5, 9, 13, 17].forEach((i, k) => (pts[i] = at(-0.3 + k * 0.2, -0.25 + Math.abs(k - 1.5) * 0.05)))
  ;[6, 10, 14, 18].forEach((i, k) => (pts[i] = at(-0.3 + k * 0.2, -0.55)))
  ;[7, 11, 15, 19].forEach((i, k) => (pts[i] = at(-0.3 + k * 0.2, -0.75)))
  ;[8, 12, 16, 20].forEach((i, k) => (pts[i] = at(-0.3 + k * 0.2, -0.95)))
  pts[1] = at(-0.4, 0.3)
  pts[2] = at(-0.55, 0.1)
  pts[3] = at(-0.65, -0.05)
  pts[4] = at(-0.7, -0.2) // thumb tip
  return pts
}

/** The hand as the Hands node emits it. */
export const handLandmarks = (cx = 0.5, cy = 0.5) => ({ kind: 'hands' as const, points: [handPoints(cx, cy)], attractors: [] })
