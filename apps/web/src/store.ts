import { create } from 'zustand'
import type { Graph, NodeStatus } from '@singularity/core'
import type { Capabilities, StageFx } from '@singularity/nodes'

export interface Toast {
  id: number
  message: string
  tone: 'info' | 'warn'
  action?: { label: string; run: () => void }
}

/** The signed-in person, mirrored from the Better Auth session. */
export interface AccountUser {
  id: string
  name: string
  email: string
  image: string | null
}

interface State {
  graph: Graph
  title: string
  tagline: string
  slug: string | null
  started: boolean
  editorOpen: boolean
  settingsOpen: boolean
  selected: string | null
  statuses: Record<string, NodeStatus>
  caps: Capabilities | null
  fx: StageFx
  voiceRequest: ((id: string | null) => void) | null
  toasts: Toast[]
  /** Null when signed out (a guest: everything stays on this device). */
  user: AccountUser | null
  /** False until the first session check has answered. */
  authReady: boolean
  /** Bumped after a sign-in has moved this browser's data into the account and pulled preferences. */
  syncedAt: number
  set: (patch: Partial<State>) => void
  setGraph: (fn: (g: Graph) => Graph) => void
  toast: (message: string, tone?: Toast['tone'], action?: Toast['action']) => void
}

let toastId = 0

export const EMPTY_GRAPH: Graph = { version: 1, nodes: [], edges: [] }

export const useStore = create<State>((set, get) => ({
  graph: EMPTY_GRAPH,
  title: '',
  tagline: '',
  slug: null,
  started: false,
  editorOpen: false,
  settingsOpen: false,
  selected: null,
  statuses: {},
  caps: null,
  fx: { bloom: 0.9, grain: 0.12, chroma: 0.25, vignette: 0.55 },
  voiceRequest: null,
  toasts: [],
  user: null,
  authReady: false,
  syncedAt: 0,
  set: (patch) => set(patch),
  setGraph: (fn) => set({ graph: fn(get().graph) }),
  toast: (message, tone = 'info', action) => {
    const id = ++toastId
    set({ toasts: [...get().toasts, { id, message, tone, action }].slice(-4) })
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), action ? 9000 : 4500)
  },
}))
