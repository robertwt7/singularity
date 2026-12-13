import type { Graph, GraphEdge, GraphNode } from '@singularity/core'

/**
 * Built-in rituals. Pure data: imported by the server (to seed share links) and the app.
 * Node types are defined in ./nodes/*.ts.
 */
export interface BuiltinRitual {
  slug: string
  title: string
  tagline: string
  description: string
  needs: ('camera' | 'mic' | 'image' | 'voice' | 'stt' | 'llm')[]
  graph: Graph
}

const node = (id: string, type: string, x: number, y: number, params: Record<string, unknown> = {}): GraphNode => ({ id, type, params, position: { x, y } })
const wire = (from: string, to: string): GraphEdge => {
  const [fn, fp] = from.split('.')
  const [tn, tp] = to.split('.')
  return { id: `${from}->${to}`, from: { node: fn, port: fp }, to: { node: tn, port: tp } }
}

export const BUILTIN_RITUALS: BuiltinRitual[] = [
  {
    slug: 'particle-mirror',
    title: 'Particle Mirror',
    tagline: 'You, as a quarter-million particles.',
    description: 'Your camera dissolves into 262,144 GPU particles. Open palm pushes them away, a fist pulls them in, a pinch spins a vortex. Open your mouth and everything detonates. Runs fully in your browser.',
    needs: ['camera'],
    graph: {
      version: 1,
      nodes: [
        node('cam', 'input.camera', 0, 160),
        node('hands', 'vision.hands', 300, 40),
        node('face', 'vision.face', 300, 300),
        node('particles', 'fx.particles', 640, 140, { palette: 'source', depth: 0.6 }),
        node('stage', 'output.stage', 960, 160, { bloom: 1.1 }),
      ],
      edges: [wire('cam.video', 'hands.video'), wire('cam.video', 'face.video'), wire('cam.video', 'particles.video'), wire('hands.landmarks', 'particles.landmarks'), wire('face.mouth', 'particles.energy'), wire('particles.layer', 'stage.layer1')],
    },
  },
  {
    slug: 'dreamwalk',
    title: 'Dreamwalk',
    tagline: 'Say a world. Walk into it.',
    description: 'Your camera feed is repainted live by SDXL-Turbo, several times a second. Speak a style out loud ("underwater cathedral", "ukiyo-e storm") and reality re-renders around you.',
    needs: ['camera', 'mic', 'stt', 'image'],
    graph: {
      version: 1,
      nodes: [
        node('cam', 'input.camera', 0, 60),
        node('mic', 'input.mic', 0, 300),
        node('stt', 'audio.stt', 280, 300),
        node('prompt', 'transform.prompt', 540, 300, { template: '{a}, dreamlike, volumetric light, cinematic, highly detailed', fallback: 'bioluminescent jungle at night' }),
        node('gen', 'ai.imagegen', 820, 60, { mode: 'stream', strength: 0.55, steps: 2, fps: 8 }),
        node('fx', 'fx.shader', 1100, 60, { mode: 'dream' }),
        node('subs', 'fx.text3d', 1100, 320, { style: 'subtitle' }),
        node('stage', 'output.stage', 1380, 160, { bloom: 0.7 }),
      ],
      edges: [
        wire('mic.audio', 'stt.audio'),
        wire('stt.text', 'prompt.a'),
        wire('cam.video', 'gen.video'),
        wire('prompt.text', 'gen.prompt'),
        wire('gen.image', 'fx.video'),
        wire('stt.text', 'subs.text'),
        wire('fx.layer', 'stage.layer1'),
        wire('subs.layer', 'stage.layer2'),
      ],
    },
  },
  {
    slug: 'echo',
    title: 'Echo',
    tagline: 'Talk to something that answers in your voice.',
    description: 'Speak, and an AI answers out loud in a clone of your own voice (recorded live, with consent). The particle field around you breathes with every syllable.',
    needs: ['camera', 'mic', 'stt', 'llm', 'voice'],
    graph: {
      version: 1,
      nodes: [
        node('mic', 'input.mic', 0, 280),
        node('stt', 'audio.stt', 260, 280),
        node('llm', 'ai.llm', 520, 280, { mode: 'on-text', system: 'You are an echo of the person speaking: a slightly uncanny, poetic version of them. Answer in one or two short spoken sentences, in the first person.' }),
        node('voice', 'ai.voice', 800, 280),
        node('react', 'audio.reactive', 1060, 280),
        node('cam', 'input.camera', 0, 40),
        node('particles', 'fx.particles', 1060, 40, { palette: 'ember', depth: 0.9 }),
        node('subs', 'fx.text3d', 1060, 480, { style: 'subtitle' }),
        node('stage', 'output.stage', 1340, 200, { bloom: 1.3 }),
      ],
      edges: [
        wire('mic.audio', 'stt.audio'),
        wire('stt.text', 'llm.prompt'),
        wire('llm.final', 'voice.text'),
        wire('voice.audio', 'react.audio'),
        wire('cam.video', 'particles.video'),
        wire('react.level', 'particles.energy'),
        wire('llm.text', 'subs.text'),
        wire('particles.layer', 'stage.layer1'),
        wire('subs.layer', 'stage.layer2'),
      ],
    },
  },
  {
    slug: 'oracle-eye',
    title: 'Oracle Eye',
    tagline: 'It sees what you see, and has opinions.',
    description: 'Objects in your room are detected and tagged in thermal vision; every few seconds an oracle looks through your camera and narrates what it sees.',
    needs: ['camera', 'llm'],
    graph: {
      version: 1,
      nodes: [
        node('cam', 'input.camera', 0, 160),
        node('objects', 'vision.objects', 280, 60),
        node('fx', 'fx.shader', 560, 300, { mode: 'thermal' }),
        node('llm', 'ai.llm', 560, 40, {
          mode: 'interval',
          every: 9,
          prompt: 'Look through my camera. In one or two sentences, narrate what you see like an ancient, slightly dramatic oracle.',
        }),
        node('labels', 'fx.text3d', 860, 60, { style: 'labels' }),
        node('subs', 'fx.text3d', 860, 260, { style: 'subtitle' }),
        node('stage', 'output.stage', 1140, 160, { bloom: 0.9 }),
      ],
      edges: [
        wire('cam.video', 'objects.video'),
        wire('cam.video', 'fx.video'),
        wire('cam.video', 'llm.image'),
        wire('objects.detections', 'llm.detections'),
        wire('objects.detections', 'labels.detections'),
        wire('llm.text', 'subs.text'),
        wire('fx.layer', 'stage.layer1'),
        wire('labels.layer', 'stage.layer2'),
        wire('subs.layer', 'stage.layer3'),
      ],
    },
  },
]
