import type * as THREE from 'three'

/** A live or still frame. `frame` increments whenever the pixels change. */
export interface FrameValue {
  kind: 'video' | 'image'
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement | ImageBitmap
  texture: THREE.Texture
  width: number
  height: number
  /** Whether the pixels should be shown mirrored (selfie view). */
  mirrored: boolean
  frame: number
}

export interface Point3 {
  x: number
  y: number
  z: number
  /** Landmark visibility 0..1, when the model reports it (pose). */
  v?: number
}

/** A force applied to particles. Coordinates are display-space (mirroring applied), 0..1, y down. */
export interface Attractor {
  x: number
  y: number
  /** 0 = repel, 1 = attract, 2 = vortex */
  mode: 0 | 1 | 2
  strength: number
}

export interface LandmarksValue {
  kind: 'hands' | 'pose' | 'face'
  /** Display-space normalized points, one array per detected subject. */
  points: Point3[][]
  attractors: Attractor[]
  /** Width/height of the frame the points were measured in; needed for true angles. */
  aspect?: number
}

export interface Detection {
  label: string
  score: number
  /** Display-space normalized box. */
  box: { x: number; y: number; w: number; h: number }
  /** Aspect ratio (w/h) of the frame the box was measured in. */
  aspect: number
}

export interface AudioValue {
  context: AudioContext
  /** Tap this node to analyse the signal. */
  node: AudioNode
  stream?: MediaStream
}

export const isFrame = (v: unknown): v is FrameValue => !!v && typeof v === 'object' && 'texture' in v && 'source' in v
export const isLandmarks = (v: unknown): v is LandmarksValue => !!v && typeof v === 'object' && 'attractors' in v
export const isDetections = (v: unknown): v is Detection[] => Array.isArray(v)
export const isAudio = (v: unknown): v is AudioValue => !!v && typeof v === 'object' && 'context' in v && 'node' in v
