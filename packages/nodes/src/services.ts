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
  studyModel?: string
  consentLine: string
  /** Which sign-in methods the server offers (accounts are optional). */
  auth?: { email: boolean; google: boolean }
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

/** How a language pair gets translated: on this device, through Claude on the server, or not at all. */
export type TranslateVia = 'device' | 'claude' | 'none'

export interface TranslateService {
  /**
   * Gets a pair ready (an on-device model may download first, reported through `onProgress` 0..1).
   * Call it from a click: browsers only allow the download right after one.
   */
  prepare(from: string, to: string, onProgress?: (p: number) => void): Promise<TranslateVia>
  translate(text: string, from: string, to: string): Promise<string>
}

export interface AppServices {
  stage: StageService
  api: ApiService
  media: MediaService
  ui: UiService
  translate: TranslateService
  [key: string]: unknown
}

export type Ctx<P> = NodeContext<P, AppServices>
export type Def<P> = NodeDef<P, AppServices>
