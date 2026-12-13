/**
 * Synthetic 478-point face landmarks for tests and the dev replay hook. Only the points the
 * posture and pulse code read are placed; the rest sit at the face centre.
 */
import type { Point3 } from '../values'
import { ASPECT } from './poses'

export interface FaceOpts {
  /** Cheek-to-cheek width in frame heights (about 0.3 at a normal laptop distance). */
  width?: number
  cx?: number
  cy?: number
  /** Head roll, degrees. */
  roll?: number
  /** Nose position between eye line and chin: 0.45 looking straight, higher looking down. */
  pitch?: number
  /** Eye-to-camera distance in cm (sets the iris size). */
  distance?: number
  mirrored?: boolean
}

export function facePoints(opts: FaceOpts = {}): Point3[] {
  const { width = 0.3, cx = 0.5, cy = 0.45, roll = 0, pitch = 0.45, distance = 60, mirrored = true } = opts
  const r = (roll * Math.PI) / 180
  const W = width
  const CX = cx * ASPECT
  const eye = -0.08
  // Iris diameter as a fraction of frame width at this distance (60° field of view), in world units.
  const iris = (1.17 / (2 * Math.tan(Math.PI / 6)) / distance) * ASPECT
  const at = (u: number, v: number): Point3 => {
    const X = CX + (u * Math.cos(r) - v * Math.sin(r)) * W
    const Y = cy + (u * Math.sin(r) + v * Math.cos(r)) * W
    const x = X / ASPECT
    return { x, y: Y, z: 0 }
  }
  const pts: Point3[] = Array.from({ length: 478 }, () => at(0, 0))
  const s = mirrored ? -1 : 1 // mirrored display swaps which landmark is on the left
  pts[234] = at(-0.5 * s, 0)
  pts[454] = at(0.5 * s, 0)
  pts[33] = at(-0.32 * s, eye)
  pts[263] = at(0.32 * s, eye)
  pts[10] = at(0, -0.62)
  pts[152] = at(0, 0.62)
  pts[1] = at(0, eye + pitch * (0.62 - eye))
  pts[151] = at(0, -0.45)
  pts[50] = at(-0.25 * s, 0.15)
  pts[280] = at(0.25 * s, 0.15)
  const ring = (center: number, u: number) => {
    const d = iris / W / 2
    pts[center] = at(u, eye)
    pts[center + 1] = at(u + d, eye)
    pts[center + 2] = at(u, eye - d)
    pts[center + 3] = at(u - d, eye)
    pts[center + 4] = at(u, eye + d)
  }
  ring(468, -0.2 * s)
  ring(473, 0.2 * s)
  return pts
}

/** The face as the Face node emits it. */
export const faceLandmarks = (opts: FaceOpts = {}) => ({ kind: 'face' as const, points: [facePoints(opts)], attractors: [], aspect: ASPECT })
