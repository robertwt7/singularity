import type * as THREE from 'three'
import type { NodeContext, NodeDef } from '@singularity/core'

export interface Capabilities {
  owner: boolean
  gated: boolean
  image: 'local' | 'fal' | null
  voice: 'local' | 'fal' | null
  stt: 'local' | 'fal' | null
  llm: 'anthropic' | null
  llmModel: string
  consentLine: string
}

export interface StageFx {
  bloom: number
  grain: number
  chroma: number
  vignette: number
}

export interface StageService {
  mount(key: string, object: THREE.Object3D): void
  unmount(key: string): void
  /** World-space size of the visible plane at z = 0. */
  viewport(): { width: number; height: number }
  setFx(fx: Partial<StageFx>): void
  renderer(): THREE.WebGLRenderer
}

export interface ApiService {
  /** fetch() against the server with the visitor's keys and client id attached. */
  fetch(path: string, init?: RequestInit): Promise<Response>
  wsUrl(path: string): string
  /** Credentials for the WS config message (browsers can't set WS headers). */
  credentials(): { ownerToken?: string; falKey?: string }
  caps(): Capabilities | null
}

export interface MediaService {
  camera(opts?: { width?: number; height?: number; facing?: 'user' | 'environment' }): Promise<MediaStream>
  mic(): Promise<MediaStream>
  audioContext(): AudioContext
  /** Set by speaking nodes so listening nodes can ignore our own voice (no feedback loops). */
  speakingUntil: number
}

export interface UiService {
  toast(message: string, tone?: 'info' | 'warn'): void
  /** Opens the consent recorder. Resolves with a voice id, or null if the person declines. */
  requestVoice(): Promise<string | null>
}

export interface AppServices {
  stage: StageService
  api: ApiService
  media: MediaService
  ui: UiService
  [key: string]: unknown
}

export type Ctx<P> = NodeContext<P, AppServices>
export type Def<P> = NodeDef<P, AppServices>
