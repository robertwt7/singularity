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
import { Reps, Skeleton } from './nodes/fitness'
import { Delivery } from './nodes/speech'
import { Pulse } from './nodes/pulse'
import { Posture } from './nodes/desk'
import { Translate } from './nodes/translate'
import { Gestures } from './nodes/gestures'

/**
 * Every built-in node. To add your own: write a file with `defineNode(...)` and add it here
 * (or call `createRegistry([...BUILTIN_NODES, MyNode])` in the app).
 */
export const BUILTIN_NODES: NodeDef<any, any>[] = [
  Camera, Mic,
  Hands, Face, Pose, Objects, Reps, Pulse, Posture, Gestures,
  Reactive, SpeechToText, Delivery,
  ImageGen, Llm, Voice, Translate,
  Prompt, Keywords, Oscillator,
  ShaderFx, Particles, Text3D, Skeleton,
  Stage,
]

export const registry = createRegistry(BUILTIN_NODES)

export * from './values'
export * from './services'
export * from './rituals'
export * from './coaches'
export { frameToWorld, coverScale } from './lib/fit'
export { CUES, type CueId, type RepSnapshot, type Strictness } from './lib/reps'
export { words as scriptWords } from './lib/align'
export { countFillers, type DeliverySnapshot } from './lib/delivery'
export { QUALITY_THRESHOLD, type PulseEstimate } from './lib/rppg'
export { NUDGES, POSTURE, type PostureSnapshot, type PostureState, type NudgeId } from './lib/posture'
export * from './content/speaking'
export { createFocusSession, DEFAULT_FOCUS, type FocusSnapshot, type FocusOptions, type FocusEvent } from './lib/focus'
export * from './content/languages'
export { type Command as GestureCommand } from './lib/gestures'
export * from './content/recipes'
