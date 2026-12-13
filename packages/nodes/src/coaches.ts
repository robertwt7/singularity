import type { Exercise } from '@singularity/core'
import type { Graph, GraphEdge, GraphNode } from '@singularity/core'
import type { Strictness } from './lib/reps'

/**
 * Coach graphs. A coach is a React screen in the app that runs one of these graphs and reads its
 * node outputs; "Open in editor" turns the same graph into a ritual. Pure data, validated in tests.
 */
const node = (id: string, type: string, x: number, y: number, params: Record<string, unknown> = {}): GraphNode => ({ id, type, params, position: { x, y } })
const wire = (from: string, to: string): GraphEdge => {
  const [fn, fp] = from.split('.')
  const [tn, tp] = to.split('.')
  return { id: `${from}->${to}`, from: { node: fn, port: fp }, to: { node: tn, port: tp } }
}

export type CoachLook = 'particles' | 'mirror'
export type CoachId = 'reps' | 'speak' | 'pulse'

export interface CoachInfo {
  id: CoachId
  title: string
  tagline: string
  description: string
}

export const COACHES: CoachInfo[] = [
  { id: 'reps', title: 'Rep Coach', tagline: 'It counts. You sweat.', description: 'Push-ups, squats, jumping jacks and planks counted from your camera, with form checks called out loud.' },
  { id: 'speak', title: 'Speaking Coach', tagline: 'A teleprompter that listens.', description: 'Your script scrolls as you speak, while pace, filler words and eye contact are measured live.' },
  { id: 'pulse', title: 'Pulse', tagline: 'Your heartbeat, from your face.', description: 'Reads your heart rate from tiny colour changes in your skin, then breathes with you.' },
]

/** Ids the Rep Coach screen reads from. */
export const REP_NODES = { camera: 'cam', pose: 'pose', reps: 'reps' } as const

export function repCoachGraph(opts: { exercise: Exercise; strictness?: Strictness; facing?: 'user' | 'environment'; look?: CoachLook; light?: boolean }): Graph {
  const look = opts.look ?? 'particles'
  const nodes = [
    node('cam', 'input.camera', 0, 160, { facing: opts.facing ?? 'user', resolution: opts.light ? '480p' : '720p' }),
    node('pose', 'vision.pose', 280, 160),
    node('reps', 'fitness.reps', 560, 40, { exercise: opts.exercise, strictness: opts.strictness ?? 'normal' }),
    node('skeleton', 'fx.skeleton', 840, 300),
    node('stage', 'output.stage', 1120, 160, { bloom: look === 'particles' ? 1 : 0.5, grain: 0.08 }),
  ]
  const edges = [
    wire('cam.video', 'pose.video'),
    wire('pose.landmarks', 'reps.landmarks'),
    wire('pose.landmarks', 'skeleton.landmarks'),
    wire('reps.form', 'skeleton.tint'),
    wire('reps.rep', 'skeleton.flash'),
    wire('skeleton.layer', 'stage.layer2'),
  ]
  if (look === 'particles') {
    nodes.push(node('particles', 'fx.particles', 840, 40, { density: opts.light ? '64k' : '144k', palette: 'source', depth: 0.5 }))
    edges.push(wire('cam.video', 'particles.video'), wire('reps.pulse', 'particles.energy'), wire('particles.layer', 'stage.layer1'))
  } else {
    nodes.push(node('view', 'fx.shader', 840, 40, { mode: 'clean' }))
    edges.push(wire('cam.video', 'view.video'), wire('view.layer', 'stage.layer1'))
  }
  return { version: 1, nodes, edges }
}

/** Ids the Speaking Coach screen reads from. */
export const SPEAK_NODES = { delivery: 'delivery', stt: 'stt', face: 'face' } as const

export function speakCoachGraph(opts: { script?: string; language?: string; light?: boolean }): Graph {
  return {
    version: 1,
    nodes: [
      node('cam', 'input.camera', 0, 40, { resolution: opts.light ? '480p' : '720p' }),
      node('mic', 'input.mic', 0, 300),
      node('face', 'vision.face', 280, 40),
      node('stt', 'audio.stt', 280, 300, { engine: 'browser', language: opts.language ?? 'en-US' }),
      node('delivery', 'audio.delivery', 560, 200, { script: opts.script ?? '' }),
      node('view', 'fx.shader', 560, 0, { mode: 'clean' }),
      node('stage', 'output.stage', 840, 40, { bloom: 0.3, grain: 0.06, vignette: 0.75 }),
    ],
    edges: [
      wire('cam.video', 'face.video'),
      wire('cam.video', 'view.video'),
      wire('mic.audio', 'stt.audio'),
      wire('stt.text', 'delivery.text'),
      wire('stt.partial', 'delivery.partial'),
      wire('mic.level', 'delivery.level'),
      wire('face.gaze', 'delivery.gaze'),
      wire('view.layer', 'stage.layer1'),
    ],
  }
}

export function pulseCoachGraph(opts: { light?: boolean }): Graph {
  return {
    version: 1,
    nodes: [
      node('cam', 'input.camera', 0, 120, { resolution: '720p' }),
      node('face', 'vision.face', 280, 40),
      node('pulse', 'vision.pulse', 560, 120),
      node('particles', 'fx.particles', 840, 40, { density: opts.light ? '64k' : '144k', palette: 'source', depth: 0.7 }),
      node('stage', 'output.stage', 1120, 120, { bloom: 1.1, vignette: 0.7 }),
    ],
    edges: [
      wire('cam.video', 'face.video'),
      wire('cam.video', 'pulse.video'),
      wire('face.landmarks', 'pulse.landmarks'),
      wire('cam.video', 'particles.video'),
      wire('pulse.pulse', 'particles.energy'),
      wire('particles.layer', 'stage.layer1'),
    ],
  }
}
