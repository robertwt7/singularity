import * as THREE from 'three'
import { Runtime, type Graph } from '@singularity/core'
import { findLanguage, registry, type AppServices, type Capabilities, type FrameValue, type TranslateVia } from '@singularity/nodes'
import { useStore } from '../store'
import { clientId, loadKeys } from '../lib/keys'

const API = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

interface Attached {
  gl: THREE.WebGLRenderer
  camera: THREE.PerspectiveCamera
}

/**
 * Owns the node runtime and the browser-side services nodes are given (stage, media, api, ui).
 * One per page. The React tree only renders; all live state flows through here.
 */
class Engine {
  readonly root = new THREE.Group()
  private runtime: Runtime
  private attached: Attached | null = null
  private whenAttached: Promise<void>
  private resolveAttached!: () => void
  private mounted = new Map<string, THREE.Object3D>()
  private applyTimer: ReturnType<typeof setTimeout> | null = null
  private pending: Graph | null = null
  private streams = new Map<string, Promise<MediaStream>>()
  private ctx: AudioContext | null = null
  private auraCanvas = document.createElement('canvas')
  private auraAt = 0
  private mainTickAt = -Infinity
  private tickListeners = new Set<(time: number, dt: number) => void>()
  private translators = new Map<string, Promise<TranslatorInstance | null>>()
  readonly services: AppServices

  constructor() {
    this.whenAttached = new Promise((r) => (this.resolveAttached = r))
    this.services = {
      stage: {
        mount: (key, obj) => {
          const prev = this.mounted.get(key)
          if (prev === obj) return
          if (prev) this.root.remove(prev)
          this.mounted.set(key, obj)
          this.root.add(obj)
        },
        unmount: (key) => {
          const prev = this.mounted.get(key)
          if (prev) this.root.remove(prev)
          this.mounted.delete(key)
        },
        viewport: () => this.viewport(),
        setFx: (fx) => useStore.getState().set({ fx: { ...useStore.getState().fx, ...fx } }),
        renderer: () => this.attached!.gl,
      },
      media: {
        speakingUntil: 0,
        camera: (opts) =>
          this.stream(`cam:${opts?.width}:${opts?.facing ?? 'user'}`, {
            video: { width: { ideal: opts?.width ?? 1280 }, height: { ideal: opts?.height ?? 720 }, facingMode: opts?.facing ?? 'user' },
          }),
        mic: () => this.stream('mic', { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }),
        audioContext: () => {
          if (!this.ctx) this.ctx = new AudioContext()
          if (this.ctx.state === 'suspended') void this.ctx.resume()
          return this.ctx
        },
      },
      api: {
        fetch: (path, init = {}) => {
          const k = loadKeys()
          const headers = new Headers(init.headers)
          headers.set('x-client-id', clientId())
          if (k.falKey) headers.set('x-fal-key', k.falKey)
          if (k.anthropicKey) headers.set('x-anthropic-key', k.anthropicKey)
          if (k.ownerToken) headers.set('x-owner-token', k.ownerToken)
          return fetch(`${API}${path}`, { ...init, headers })
        },
        wsUrl: (path) => {
          const base = API ? new URL(API) : location
          return `${base.protocol === 'https:' ? 'wss' : 'ws'}://${base.host}${path}`
        },
        credentials: () => {
          const k = loadKeys()
          return { falKey: k.falKey, ownerToken: k.ownerToken }
        },
        caps: () => useStore.getState().caps,
      },
      ui: {
        toast: (m, tone) => useStore.getState().toast(m, tone),
        requestVoice: () =>
          new Promise<string | null>((resolve) => {
            const prev = useStore.getState().voiceRequest
            prev?.(null)
            useStore.getState().set({ voiceRequest: resolve })
          }),
      },
      translate: {
        prepare: (from, to, onProgress) => this.prepareTranslation(from, to, onProgress),
        translate: (text, from, to) => this.translate(text, from, to),
      },
    }
    this.runtime = this.createRuntime()
  }

  /** The browser's own translator for a pair, created once (downloading its model if needed). */
  private deviceTranslator(from: string, to: string, onProgress?: (p: number) => void) {
    const key = `${from}>${to}`
    let t = this.translators.get(key)
    if (!t) {
      t = (async () => {
        if (typeof Translator === 'undefined') return null
        const availability = await Translator.availability({ sourceLanguage: from, targetLanguage: to }).catch(() => 'unavailable' as const)
        if (availability === 'unavailable') return null
        return Translator.create({
          sourceLanguage: from,
          targetLanguage: to,
          monitor: (m) => m.addEventListener('downloadprogress', (e) => onProgress?.(e.total ? e.loaded / e.total : e.loaded)),
        }).catch(() => null)
      })()
      this.translators.set(key, t)
      // A failed create (say, no click to allow a download) can be retried later.
      void t.then((r) => r || this.translators.delete(key))
    }
    return t
  }

  private async prepareTranslation(from: string, to: string, onProgress?: (p: number) => void): Promise<TranslateVia> {
    if (await this.deviceTranslator(from, to, onProgress)) return 'device'
    if (!useStore.getState().caps) await this.refreshCaps()
    return useStore.getState().caps?.llm ? 'claude' : 'none'
  }

  private async translate(text: string, from: string, to: string) {
    const device = await this.deviceTranslator(from, to)
    if (device) return device.translate(text)
    const res = await this.services.api.fetch('/api/llm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        system: `You translate speech from ${findLanguage(from).name} to ${findLanguage(to).name}. The text comes from speech recognition and may have small errors; translate what was meant. Reply with the translation only: no quotes, notes or alternatives.`,
        prompt: text,
      }),
    })
    if (!res.ok) throw new Error(res.status === 402 ? 'Translation needs a Claude key here.' : 'Translation failed')
    return (await res.text()).trim()
  }

  private createRuntime() {
    const rt = new Runtime(registry, this.services)
    rt.onStatus((id, status) => {
      const statuses = { ...useStore.getState().statuses, [id]: status }
      useStore.getState().set({ statuses })
    })
    return rt
  }

  private stream(key: string, constraints: MediaStreamConstraints) {
    let s = this.streams.get(key)
    if (!s) {
      s = navigator.mediaDevices.getUserMedia(constraints).catch((err) => {
        this.streams.delete(key)
        throw new Error(err?.name === 'NotAllowedError' ? 'Permission denied. Allow camera/mic access in the address bar.' : err?.message ?? 'Device unavailable')
      })
      this.streams.set(key, s)
    }
    return s
  }

  attach(a: Attached) {
    this.attached = a
    this.resolveAttached()
  }

  viewport() {
    const cam = this.attached?.camera
    if (!cam) return { width: 8, height: 4.5 }
    const height = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.position.z
    return { width: height * cam.aspect, height }
  }

  /** Debounced so dragging a slider doesn't thrash the runtime. */
  apply(graph: Graph, immediate = false) {
    this.pending = graph
    if (this.applyTimer) clearTimeout(this.applyTimer)
    const run = async () => {
      this.applyTimer = null
      const g = this.pending
      if (!g) return
      await this.whenAttached
      await this.runtime.apply(g)
    }
    if (immediate) void run()
    else this.applyTimer = setTimeout(run, 120)
  }

  /** Tear everything down and rebuild, e.g. after keys change so nodes re-read capabilities. */
  async reload(graph: Graph) {
    this.runtime.dispose()
    this.runtime = this.createRuntime()
    useStore.getState().set({ statuses: {} })
    await this.whenAttached
    await this.runtime.apply(graph)
  }

  /** `background` ticks come from keepTicking(), every other one from the scene's frame loop. */
  tick(time: number, dt: number, background = false) {
    if (!background) this.mainTickAt = performance.now()
    this.runtime.tick(time, dt)
    for (const fn of this.tickListeners) fn(time, dt)
    if (time - this.auraAt > 500) {
      this.auraAt = time
      this.sampleAura()
    }
  }

  /** Called after every tick, from whichever loop is driving: for screen logic that must keep running in a hidden tab. */
  onTick(fn: (time: number, dt: number) => void) {
    this.tickListeners.add(fn)
    return () => void this.tickListeners.delete(fn)
  }

  /**
   * Keeps nodes ticking while this tab is hidden, when the scene's requestAnimationFrame stops.
   * Pass a visible window (a Document Picture-in-Picture window) to tick from its animation frames;
   * otherwise a timer is used, which browsers slow to about once a second in background tabs.
   * Ticks only while the main loop is idle, at `fps`. Returns a stop function.
   */
  keepTicking(win: Window | null, fps = 5) {
    let last = performance.now()
    const step = () => {
      const now = performance.now()
      if (now - this.mainTickAt < 300 || now - last < 1000 / fps - 2) return
      this.tick(now, now - last, true)
      last = now
    }
    if (win) {
      let raf = 0
      const loop = () => {
        raf = win.requestAnimationFrame(loop)
        step()
      }
      raf = win.requestAnimationFrame(loop)
      return () => win.cancelAnimationFrame(raf)
    }
    const id = setInterval(step, 1000 / fps)
    return () => clearInterval(id)
  }

  action(nodeId: string, actionId: string) {
    return this.runtime.action(nodeId, actionId)
  }

  /** The latest value a node emitted on a port (what coach screens read every frame). */
  value<T = unknown>(nodeId: string, port: string): T | undefined {
    return this.runtime.value(nodeId, port) as T | undefined
  }

  /** Override a node output; see Runtime.pin. Used by the dev replay hook. */
  pin(nodeId: string, port: string, value: unknown) {
    this.runtime.pin(nodeId, port, value)
  }

  /** Tint the interface with the average colour of whatever the camera sees. */
  private sampleAura() {
    const g = useStore.getState().graph
    const cam = g.nodes.find((n) => n.type === 'input.camera')
    const frame = cam && (this.runtime.value(cam.id, 'video') as FrameValue | undefined)
    if (!frame?.width) return
    const c = this.auraCanvas
    c.width = c.height = 4
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.drawImage(frame.source as CanvasImageSource, 0, 0, 4, 4)
    const d = x.getImageData(0, 0, 4, 4).data
    let r = 0, gg = 0, b = 0
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2] }
    const color = new THREE.Color(r / 16 / 255, gg / 16 / 255, b / 16 / 255)
    const hsl = { h: 0, s: 0, l: 0 }
    color.getHSL(hsl)
    color.setHSL(hsl.h, Math.max(0.6, hsl.s), 0.74)
    document.documentElement.style.setProperty('--aura', `#${color.getHexString()}`)
  }

  async refreshCaps() {
    try {
      const res = await this.services.api.fetch('/api/capabilities')
      if (res.ok) useStore.getState().set({ caps: (await res.json()) as Capabilities })
    } catch {
      useStore.getState().set({ caps: null })
    }
  }

  async snapshot(width = 960): Promise<string | undefined> {
    const canvas = this.attached?.gl.domElement
    if (!canvas) return
    const out = document.createElement('canvas')
    out.width = width
    out.height = Math.round((width * canvas.height) / canvas.width)
    out.getContext('2d')!.drawImage(canvas, 0, 0, out.width, out.height)
    return out.toDataURL('image/jpeg', 0.78)
  }
}

export const engine = new Engine()
