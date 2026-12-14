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
export type CoachId = 'reps' | 'speak' | 'pulse' | 'desk' | 'translate' | 'hands' | 'study'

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
  { id: 'desk', title: 'Desk Guardian', tagline: 'Sit well without thinking about it.', description: 'A small always-on-top window that notices slouching, leaning in and staring, runs your focus timer and makes sure you actually rest your eyes.' },
  { id: 'translate', title: 'Live Translator', tagline: 'Subtitles for real life.', description: 'Speak and your words appear in another language beside your face, translated on your device. Or lay your phone between two people and talk.' },
  { id: 'hands', title: 'Hands-free', tagline: 'Wave it through.', description: 'Swipe the air to turn recipe steps or slides, pinch to start a timer, point to use a laser pointer. For messy hands and big screens.' },
  { id: 'study', title: 'Study Packs', tagline: 'Notes in. A quiz out.', description: 'Turn a PDF, your notes or a photo of a page into flashcards and quizzes that cite the page they came from, then review them on a schedule and challenge your class with a link.' },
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

/** Ids the Desk Guardian screen reads from. */
export const DESK_NODES = { camera: 'cam', face: 'face', posture: 'posture' } as const

/** Low resolution and no particles: this one runs all day next to your work. */
export function deskCoachGraph(): Graph {
  return {
    version: 1,
    nodes: [
      node('cam', 'input.camera', 0, 40, { resolution: '480p' }),
      node('face', 'vision.face', 280, 40),
      node('posture', 'vision.posture', 560, 40),
      node('view', 'fx.shader', 560, 240, { mode: 'clean' }),
      node('stage', 'output.stage', 840, 120, { bloom: 0.2, grain: 0.05, vignette: 0.85 }),
    ],
    edges: [
      wire('cam.video', 'face.video'),
      wire('face.landmarks', 'posture.landmarks'),
      wire('face.blink', 'posture.blink'),
      wire('cam.video', 'view.video'),
      wire('view.layer', 'stage.layer1'),
    ],
  }
}

/** Ids the Live Translator screen reads from. */
export const TRANSLATE_NODES = { stt: 'stt', translate: 'translate', face: 'face' } as const

/**
 * Live Translator. `subtitles` floats your words beside your face, so it needs the camera;
 * `conversation` is a phone between two people and only listens.
 */
export function translateCoachGraph(opts: { from: string; to: string; locale: string; mode: 'subtitles' | 'conversation'; light?: boolean }): Graph {
  const listen = [
    node('mic', 'input.mic', 0, 300),
    node('stt', 'audio.stt', 280, 300, { engine: 'browser', language: opts.locale }),
    node('translate', 'ai.translate', 560, 300, { from: opts.from, to: opts.to, live: true }),
  ]
  const listenEdges = [wire('mic.audio', 'stt.audio'), wire('stt.text', 'translate.text'), wire('stt.partial', 'translate.partial')]
  if (opts.mode === 'conversation') return { version: 1, nodes: listen, edges: listenEdges }
  return {
    version: 1,
    nodes: [
      node('cam', 'input.camera', 0, 40, { resolution: opts.light ? '480p' : '720p' }),
      node('face', 'vision.face', 280, 40),
      node('view', 'fx.shader', 560, 40, { mode: 'clean' }),
      node('stage', 'output.stage', 840, 40, { bloom: 0.25, grain: 0.05, vignette: 0.8 }),
      ...listen,
    ],
    edges: [wire('cam.video', 'face.video'), wire('cam.video', 'view.video'), wire('view.layer', 'stage.layer1'), ...listenEdges],
  }
}

/** Ids the Hands-free screen reads from. */
export const HANDS_NODES = { hands: 'hands', gestures: 'gestures' } as const

export function handsCoachGraph(opts: { light?: boolean }): Graph {
  return {
    version: 1,
    nodes: [
      node('cam', 'input.camera', 0, 40, { resolution: opts.light ? '480p' : '720p' }),
      node('hands', 'vision.hands', 280, 40, { maxHands: 2 }),
      node('gestures', 'vision.gestures', 560, 40),
      node('view', 'fx.shader', 560, 240, { mode: 'clean' }),
      node('stage', 'output.stage', 840, 120, { bloom: 0.2, grain: 0.05, vignette: 0.9 }),
    ],
    edges: [
      wire('cam.video', 'hands.video'),
      wire('hands.landmarks', 'gestures.landmarks'),
      wire('hands.gesture', 'gestures.gesture'),
      wire('hands.pinch', 'gestures.pinch'),
      wire('cam.video', 'view.video'),
      wire('view.layer', 'stage.layer1'),
    ],
  }
}

/**
 * Study Packs keep the scene quiet: drifting particles, no camera and no microphone, so nothing
 * from a learner's face or voice is captured while they study.
 */
export function studyCoachGraph(): Graph {
  return {
    version: 1,
    nodes: [
      node('lfo', 'transform.lfo', 0, 0, { speed: 0.05 }),
      node('particles', 'fx.particles', 280, 0, { palette: 'aurora', depth: 0.3 }),
      node('stage', 'output.stage', 560, 0, { bloom: 0.8, vignette: 0.9 }),
    ],
    edges: [wire('lfo.value', 'particles.energy'), wire('particles.layer', 'stage.layer1')],
  }
}
