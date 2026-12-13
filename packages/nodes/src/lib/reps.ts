/**
 * Rep counting and form checks from MediaPipe pose landmarks. Pure and deterministic, so it is
 * tested against synthetic sequences (src/testing/poses.ts).
 *
 * Each exercise is a small state machine over one smoothed joint angle, with hysteresis: a rep
 * starts when the angle crosses `enter`, counts only if it reaches `full`, and completes when the
 * angle comes back past `top`. A rep that started but never reached `full` is a half rep: it is
 * not counted and triggers a cue.
 */
import type { Exercise } from '@singularity/core'
import type { Point3 } from '../values'

export type CueId = 'lower' | 'sag' | 'pike' | 'deeper' | 'chest' | 'arms' | 'frame'

export const CUES: Record<CueId, string> = {
  lower: 'Go lower',
  sag: 'Lift your hips',
  pike: 'Lower your hips',
  deeper: 'Go deeper',
  chest: 'Chest up',
  arms: 'Arms all the way up',
  frame: 'Get your whole body in frame',
}

export interface RepSnapshot {
  /** Reps counted, or whole seconds held for a plank. */
  count: number
  /** True only on the update where a rep completed. */
  repEvent: boolean
  /** 0 at the top of the movement, 1 at the bottom. */
  phase: number
  /** The cue to show right now, if any. */
  cue: { id: CueId; text: string } | null
  /** Form score 0-100 of the last counted rep (plank: of the current hold). */
  form: number
  avgForm: number
  /** Seconds held (plank only). */
  hold: number
  /** Whether every joint this exercise needs is visible. */
  ready: boolean
  halfReps: number
  /** How many times each cue fired this session. */
  cues: Partial<Record<CueId, number>>
}

type P = Pick<Point3, 'x' | 'y' | 'v'>

/** The angle at `b` in degrees, with x scaled by the frame aspect so it is a true angle. */
export function jointAngle(a: P, b: P, c: P, aspect: number) {
  const v1x = (a.x - b.x) * aspect, v1y = a.y - b.y
  const v2x = (c.x - b.x) * aspect, v2y = c.y - b.y
  const cos = (v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1)
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI
}

/** One Euro filter: smooths jitter when still, stays responsive when moving. */
export class OneEuro {
  private x?: number
  private dx = 0
  private t = 0
  constructor(private minCutoff = 1.2, private beta = 0.02, private dCutoff = 1) {}
  private static alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff)
    return 1 / (1 + tau / dt)
  }
  filter(value: number, tMs: number) {
    if (this.x === undefined) {
      this.x = value
      this.t = tMs
      return value
    }
    const dt = Math.max((tMs - this.t) / 1000, 1e-3)
    this.t = tMs
    const dValue = (value - this.x) / dt
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dValue - this.dx)
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx)
    this.x += OneEuro.alpha(cutoff, dt) * (value - this.x)
    return this.x
  }
  reset() {
    this.x = undefined
    this.dx = 0
  }
}

const SIDES = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
} as const
type Joint = keyof typeof SIDES.left

const NEEDS: Record<Exercise, Joint[]> = {
  pushup: ['shoulder', 'elbow', 'wrist', 'hip', 'ankle'],
  squat: ['shoulder', 'hip', 'knee', 'ankle'],
  jack: ['shoulder', 'wrist', 'ankle'],
  plank: ['shoulder', 'hip', 'ankle'],
}

const vis = (p: P | undefined) => (p ? (p.v ?? 1) : 0)
const inFrame = (p: P) => p.x > -0.05 && p.x < 1.05 && p.y > -0.05 && p.y < 1.05
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x))

/** The side of the body the camera sees best (side-on exercises use one side). */
function pickSide(pts: P[], joints: Joint[]) {
  const score = (s: keyof typeof SIDES) => joints.reduce((n, j) => n + vis(pts[SIDES[s][j]]), 0)
  return score('left') >= score('right') ? SIDES.left : SIDES.right
}

/** Hip offset from the shoulder-ankle line: > 0 sagging, < 0 piked. Also the angle at the hip. */
function bodyLine(s: P, h: P, a: P, aspect: number) {
  const angle = jointAngle(s, h, a, aspect)
  const t = (h.x - s.x) / (a.x - s.x || 1e-6)
  const lineY = s.y + t * (a.y - s.y)
  return { angle, sagging: h.y > lineY }
}

interface Rule {
  enter: number
  full: number
  top: number
  /** Below this a non-counted rep is called out as a half rep. */
  half: number
  halfCue: CueId
}

const RULES: Partial<Record<Exercise, Rule>> = {
  pushup: { enter: 140, full: 95, top: 155, half: 130, halfCue: 'lower' },
  squat: { enter: 145, full: 100, top: 160, half: 135, halfCue: 'deeper' },
}

const CUE_HOLD_MS = 1800
const MIN_REP_MS = 400

export type Strictness = 'easy' | 'normal' | 'strict'
/** How many degrees short of the ideal depth still counts as a full rep. */
const SLACK: Record<Strictness, number> = { strict: 0, normal: 8, easy: 18 }

export function createRepCounter(exercise: Exercise, opts: { strictness?: Strictness } = {}) {
  const slack = SLACK[opts.strictness ?? 'strict']
  const filter = new OneEuro()
  let count = 0
  let halfReps = 0
  let hold = 0
  let lastT: number | null = null
  let readyStreak = 0
  let unreadyStreak = 0
  let ready = false
  // rep state
  let down = false
  let repStart = 0
  let minAngle = 180
  let worstLine = 180
  let maxLean = 0
  let jackOpen = false
  let form = 0
  let formSum = 0
  let formN = 0
  let phase = 0
  // cues
  const cueCounts: Partial<Record<CueId, number>> = {}
  let cue: { id: CueId; until: number } | null = null
  const streaks: Partial<Record<CueId, number>> = {}

  function fire(id: CueId, t: number) {
    if (cue?.id !== id || t > cue.until) cueCounts[id] = (cueCounts[id] ?? 0) + 1
    cue = { id, until: t + CUE_HOLD_MS }
  }
  /** Fire a cue only after its condition held for `frames` updates in a row. */
  function sustained(id: CueId, on: boolean, t: number, frames = 6) {
    streaks[id] = on ? (streaks[id] ?? 0) + 1 : 0
    if (streaks[id]! === frames) fire(id, t)
  }
  function scoreRep(score: number) {
    form = Math.round(score)
    formSum += form
    formN++
  }

  function snapshot(t: number, repEvent: boolean): RepSnapshot {
    const active = cue && t <= cue.until ? cue.id : null
    return {
      count: exercise === 'plank' ? Math.floor(hold) : count,
      repEvent,
      phase,
      cue: active ? { id: active, text: CUES[active] } : null,
      form,
      avgForm: formN ? Math.round(formSum / formN) : 0,
      hold,
      ready,
      halfReps,
      cues: { ...cueCounts },
    }
  }

  function update(points: P[] | null | undefined, aspect: number, t: number): RepSnapshot {
    const dt = lastT === null ? 0 : Math.min(Math.max(t - lastT, 0), 100) / 1000
    lastT = t
    const joints = NEEDS[exercise]
    const side = points ? pickSide(points, joints) : SIDES.left
    const visible =
      !!points &&
      (exercise === 'jack'
        ? joints.every((j) => [SIDES.left[j], SIDES.right[j]].every((i) => vis(points[i]) >= 0.5 && inFrame(points[i])))
        : joints.every((j) => vis(points[side[j]]) >= 0.5 && inFrame(points[side[j]])))

    if (visible) {
      readyStreak++
      unreadyStreak = 0
      if (readyStreak >= 5) ready = true
    } else {
      unreadyStreak++
      readyStreak = 0
      if (unreadyStreak >= 10) {
        ready = false
        down = false
        filter.reset()
      }
    }
    if (!visible || !points) {
      if (unreadyStreak === 30) fire('frame', t)
      return snapshot(t, false)
    }
    if (!ready) return snapshot(t, false)

    const g = (j: Joint) => points[side[j]]
    let repEvent = false

    if (exercise === 'pushup' || exercise === 'squat') {
      const base = RULES[exercise]!
      const rule = { ...base, full: base.full + slack, half: Math.min(base.half, base.enter - 5) }
      const raw = exercise === 'pushup' ? jointAngle(g('shoulder'), g('elbow'), g('wrist'), aspect) : jointAngle(g('hip'), g('knee'), g('ankle'), aspect)
      const angle = filter.filter(raw, t)
      phase = clamp((rule.top + 5 - angle) / (rule.top + 5 - (rule.full - 15)), 0, 1)

      if (exercise === 'pushup') {
        const line = bodyLine(g('shoulder'), g('hip'), g('ankle'), aspect)
        if (down) worstLine = Math.min(worstLine, line.angle)
        sustained(line.sagging ? 'sag' : 'pike', line.angle < 160, t)
        if (line.angle >= 160) streaks.sag = streaks.pike = 0
      } else {
        const s = g('shoulder'), h = g('hip')
        const lean = (Math.atan2(Math.abs((s.x - h.x) * aspect), h.y - s.y) * 180) / Math.PI
        if (down) maxLean = Math.max(maxLean, lean)
        sustained('chest', down && lean > 45, t)
      }

      if (!down && angle < rule.enter) {
        down = true
        repStart = t
        minAngle = angle
        worstLine = 180
        maxLean = 0
      } else if (down) {
        minAngle = Math.min(minAngle, angle)
        if (angle > rule.top) {
          down = false
          if (minAngle <= rule.full && t - repStart >= MIN_REP_MS) {
            count++
            repEvent = true
            const depth = clamp(100 - Math.max(0, minAngle - (rule.full - 20)))
            const posture = exercise === 'pushup' ? clamp(100 - Math.max(0, 172 - worstLine) * 3) : clamp(100 - Math.max(0, maxLean - 35) * 2)
            scoreRep(0.5 * depth + 0.5 * posture)
          } else if (minAngle <= rule.half) {
            halfReps++
            fire(rule.halfCue, t)
          }
        }
      }
    } else if (exercise === 'jack') {
      const ls = points[SIDES.left.shoulder], rs = points[SIDES.right.shoulder]
      const lw = points[SIDES.left.wrist], rw = points[SIDES.right.wrist]
      const la = points[SIDES.left.ankle], ra = points[SIDES.right.ankle]
      const sw = Math.hypot((ls.x - rs.x) * aspect, ls.y - rs.y) || 1e-6
      const sy = (ls.y + rs.y) / 2
      const wristY = Math.max(lw.y, rw.y) // the lower of the two hands
      const feet = Math.abs(la.x - ra.x) * aspect
      const armsUp = wristY < sy - 0.5 * sw
      const armsDown = wristY > sy
      const legsWide = feet > 1.5 * sw
      const legsIn = feet < 1.2 * sw
      phase = clamp((sy + 0.25 - wristY) / (0.25 + 0.5 * sw), 0, 1)
      sustained('arms', legsWide && !armsUp && !armsDown, t, 10)
      if (!jackOpen && armsUp && legsWide) {
        jackOpen = true
        repStart = t
      } else if (jackOpen && armsDown && legsIn) {
        jackOpen = false
        if (t - repStart >= 150) {
          count++
          repEvent = true
          scoreRep(100)
        }
      }
    } else {
      // plank
      const s = g('shoulder'), a = g('ankle')
      const line = bodyLine(s, g('hip'), a, aspect)
      const tilt = (Math.atan2(Math.abs(a.y - s.y), Math.abs((a.x - s.x) * aspect)) * 180) / Math.PI
      const holding = line.angle >= 160 && tilt < 40
      phase = holding ? 0 : 1
      if (holding) {
        hold += dt
        const quality = clamp(100 - Math.max(0, 175 - line.angle) * 3)
        formSum += quality * dt
        formN += dt
        form = Math.round(formSum / formN)
      } else if (tilt < 40) fire(line.sagging ? 'sag' : 'pike', t)
    }

    return snapshot(t, repEvent)
  }

  return { update, exercise }
}

export type RepCounter = ReturnType<typeof createRepCounter>
