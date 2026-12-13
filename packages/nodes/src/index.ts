import { createRegistry, type NodeDef } from '@singularity/core'
import { Camera, Mic } from './nodes/input'
import { Face, Hands, Objects, Pose } from './nodes/vision'
import { Reactive, SpeechToText } from './nodes/audio'
import { ImageGen, Llm, Voice } from './nodes/ai'
import { Keywords, Oscillator, Prompt } from './nodes/transform'
import { ShaderFx } from './nodes/fx-shader'
import { Particles } from './nodes/fx-particles'
import { Text3D } from './nodes/fx-text'
import { Stage } from './nodes/output'

/**
 * Every built-in node. To add your own: write a file with `defineNode(...)` and add it here
 * (or call `createRegistry([...BUILTIN_NODES, MyNode])` in the app).
 */
export const BUILTIN_NODES: NodeDef<any, any>[] = [
  Camera, Mic,
  Hands, Face, Pose, Objects,
  Reactive, SpeechToText,
  ImageGen, Llm, Voice,
  Prompt, Keywords, Oscillator,
  ShaderFx, Particles, Text3D,
  Stage,
]

export const registry = createRegistry(BUILTIN_NODES)

export * from './values'
export * from './services'
export * from './rituals'
export { frameToWorld, coverScale } from './lib/fit'
