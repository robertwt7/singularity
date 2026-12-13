import type { Config, ProviderChoice } from './config'
import type { GpuHealth } from './providers/local'

/** Who is calling and which credentials they may use. */
export interface Access {
  owner: boolean
  falKey?: string
  anthropicKey?: string
  gpu: boolean
}

export interface Credentials {
  ownerToken?: string | null
  falKey?: string | null
  anthropicKey?: string | null
}

export function resolveAccess(cfg: Config, creds: Credentials, gpu: GpuHealth): Access {
  const owner = !cfg.ownerToken || creds.ownerToken === cfg.ownerToken
  return {
    owner,
    falKey: creds.falKey || (owner ? cfg.falKey : undefined),
    anthropicKey: creds.anthropicKey || (owner ? cfg.anthropicKey : undefined),
    gpu: owner && !!cfg.gpuUrl && gpu.healthy(),
  }
}

export type Backend = 'local' | 'fal'

export function pickBackend(choice: ProviderChoice, access: Access): Backend | null {
  if (choice === 'local') return access.gpu ? 'local' : null
  if (choice === 'fal') return access.falKey ? 'fal' : null
  if (access.gpu) return 'local'
  if (access.falKey) return 'fal'
  return null
}

export const credsFromHeaders = (h: (name: string) => string | undefined): Credentials => ({
  ownerToken: h('x-owner-token'),
  falKey: h('x-fal-key'),
  anthropicKey: h('x-anthropic-key'),
})
