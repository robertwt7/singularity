import * as THREE from 'three'
import { z } from 'zod'
import { defineNode, EXERCISE_IDS, type Exercise } from '@singularity/core'
import type { AppServices } from '../services'
import { frameToWorld } from '../lib/fit'
import { createRepCounter, type RepCounter, type RepSnapshot, type Strictness } from '../lib/reps'
import { isLandmarks, type LandmarksValue } from '../values'

interface RepParams {
  exercise: Exercise
  strictness: Strictness
}

/** Counts reps (or plank seconds) from pose landmarks and checks form. Logic lives in lib/reps. */
export const Reps = defineNode<RepParams, AppServices>({
  type: 'fitness.reps',
  title: 'Rep Counter',
  category: 'vision',
  description: 'Counts push-ups, squats, jumping jacks or plank seconds from a Pose node, and calls out bad form.',
  inputs: { landmarks: { type: 'landmarks' } },
  outputs: {
    count: { type: 'number' },
    rep: { type: 'trigger' },
    pulse: { type: 'number', label: 'pulse (1 on each rep, decays)' },
    phase: { type: 'number' },
    form: { type: 'number' },
    cue: { type: 'text' },
    ready: { type: 'number' },
    stats: { type: 'any' },
  },
  params: z.object({
    exercise: z.enum(EXERCISE_IDS as [Exercise, ...Exercise[]]).default('pushup').describe('Exercise'),
    strictness: z.enum(['easy', 'normal', 'strict']).default('normal').describe('Depth'),
  }),
  setup(ctx) {
    ctx.state.counter = createRepCounter(ctx.params.exercise, { strictness: ctx.params.strictness })
    ctx.state.pulse = 0
    ctx.state.lastCue = null
  },
  // A new exercise or depth means a fresh count.
  onParams: () => false,
  tick(ctx, inputs, time) {
    const lm = inputs.landmarks
    const pose = isLandmarks(lm) && lm.kind === 'pose' ? (lm as LandmarksValue) : null
    const snap: RepSnapshot = (ctx.state.counter as RepCounter).update(pose?.points[0], pose?.aspect ?? 16 / 9, time)
    ctx.state.pulse = snap.repEvent ? 1 : (ctx.state.pulse as number) * 0.9
    if (snap.repEvent) ctx.emit('rep', 1)
    const cueId = snap.cue?.id ?? null
    if (cueId !== ctx.state.lastCue) {
      ctx.state.lastCue = cueId
      if (snap.cue) ctx.emit('cue', snap.cue.text)
    }
    ctx.emit('count', snap.count)
    ctx.emit('pulse', ctx.state.pulse)
    ctx.emit('phase', snap.phase)
    ctx.emit('form', snap.form)
    ctx.emit('ready', snap.ready ? 1 : 0)
    ctx.emit('stats', snap)
    ctx.setStatus('ready', snap.ready ? `${snap.count} ${ctx.params.exercise === 'plank' ? 's' : 'reps'}` : 'Waiting for a full body')
  },
  actions: [
    {
      id: 'reset',
      label: 'Reset count',
      run(ctx) {
        ctx.state.counter = createRepCounter(ctx.params.exercise, { strictness: ctx.params.strictness })
      },
    },
  ],
})

// MediaPipe pose connections worth drawing (no face mesh, no fingers).
const POSE_BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 31], [28, 32],
]
const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
const BAD = new THREE.Color('#ff6b8a')
const GOOD = new THREE.Color('#8ff0b4')

/** A glowing stick figure over the body, tinted by form and flashing on each rep. */
export const Skeleton = defineNode<{ thickness: number }, AppServices>({
  type: 'fx.skeleton',
  title: 'Skeleton',
  category: 'fx',
  description: 'Draws the tracked body as a glowing skeleton. Tint it with a 0-100 score, flash it with a trigger.',
  inputs: { landmarks: { type: 'landmarks' }, tint: { type: 'number', label: 'tint (0-100)' }, flash: { type: 'trigger' } },
  outputs: { layer: { type: 'layer' } },
  params: z.object({ thickness: z.number().min(0.5).max(4).default(1.6).describe('Joint size') }),
  setup(ctx) {
    const group = new THREE.Group()
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POSE_BONES.length * 2 * 3), 3))
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false })
    const lines = new THREE.LineSegments(lineGeo, lineMat)
    const jointGeo = new THREE.BufferGeometry()
    jointGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(JOINTS.length * 3), 3))
    const jointMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, sizeAttenuation: true, transparent: true, depthTest: false })
    const joints = new THREE.Points(jointGeo, jointMat)
    lines.frustumCulled = joints.frustumCulled = false
    lines.renderOrder = joints.renderOrder = 10
    group.add(lines, joints)
    Object.assign(ctx.state, { group, lines, joints, flash: 0, color: new THREE.Color(0xffffff) })
  },
  onInput(ctx, port) {
    if (port === 'flash') ctx.state.flash = 1
  },
  tick(ctx, inputs) {
    const lm = inputs.landmarks
    const group = ctx.state.group as THREE.Group
    const pts = isLandmarks(lm) && lm.kind === 'pose' ? lm.points[0] : undefined
    group.visible = !!pts
    if (pts) {
      const view = ctx.services.stage.viewport()
      const aspect = (lm as LandmarksValue).aspect ?? 16 / 9
      const world = (i: number) => frameToWorld(pts[i].x, pts[i].y, aspect, view)
      const lp = (ctx.state.lines as THREE.LineSegments).geometry.attributes.position as THREE.BufferAttribute
      const seen = (i: number) => (pts[i]?.v ?? 1) >= 0.35
      POSE_BONES.forEach(([a, b], k) => {
        const [ax, ay] = world(a)
        // A bone to a joint the model can't see collapses to a point instead of flailing.
        const [bx, by] = seen(a) && seen(b) ? world(b) : [ax, ay]
        lp.setXYZ(k * 2, ax, ay, 0.4)
        lp.setXYZ(k * 2 + 1, bx, by, 0.4)
      })
      lp.needsUpdate = true
      const jp = (ctx.state.joints as THREE.Points).geometry.attributes.position as THREE.BufferAttribute
      JOINTS.forEach((j, k) => {
        const [x, y] = world(j)
        if (seen(j)) jp.setXYZ(k, x, y, 0.45)
        else jp.setXYZ(k, 1e5, 1e5, 0) // off-screen
      })
      jp.needsUpdate = true

      const color = ctx.state.color as THREE.Color
      const tint = typeof inputs.tint === 'number' && inputs.tint > 0 ? inputs.tint : null
      const target = tint === null ? new THREE.Color(0xffffff) : BAD.clone().lerp(GOOD, Math.min(1, Math.max(0, (tint - 40) / 50)))
      color.lerp(target, 0.1)
      const flash = (ctx.state.flash = (ctx.state.flash as number) * 0.88)
      const shown = color.clone().lerp(new THREE.Color(0xffffff), flash)
      const lm1 = (ctx.state.lines as THREE.LineSegments).material as THREE.LineBasicMaterial
      const jm = (ctx.state.joints as THREE.Points).material as THREE.PointsMaterial
      lm1.color.copy(shown)
      jm.color.copy(shown)
      jm.size = view.height * 0.012 * ctx.params.thickness * (1 + flash)
    }
    ctx.emit('layer', group)
  },
  dispose(ctx) {
    ;(ctx.state.lines as THREE.LineSegments).geometry.dispose()
    ;(ctx.state.joints as THREE.Points).geometry.dispose()
  },
})
