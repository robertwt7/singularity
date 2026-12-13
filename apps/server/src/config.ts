export type ProviderChoice = 'auto' | 'local' | 'fal'

export interface Config {
  port: number
  databasePath: string
  ownerToken?: string
  landingUrl?: string
  webDist: string
  gpuUrl?: string
  falKey?: string
  anthropicKey?: string
  llmModel: string
  imageProvider: ProviderChoice
  voiceProvider: ProviderChoice
  sttProvider: ProviderChoice
  dataDir: string
}

const choice = (v: string | undefined): ProviderChoice => (v === 'local' || v === 'fal' ? v : 'auto')
const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined)

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databasePath = env.DATABASE_PATH || './data/singularity.db'
  return {
    port: Number(env.PORT || 8787),
    databasePath,
    dataDir: env.DATA_DIR || './data',
    ownerToken: opt(env.OWNER_TOKEN),
    landingUrl: opt(env.LANDING_URL),
    webDist: env.WEB_DIST || '../web/dist',
    gpuUrl: opt(env.GPU_URL),
    falKey: opt(env.FAL_KEY),
    anthropicKey: opt(env.ANTHROPIC_API_KEY),
    llmModel: env.LLM_MODEL || 'claude-opus-5-5',
    imageProvider: choice(env.IMAGE_PROVIDER),
    voiceProvider: choice(env.VOICE_PROVIDER),
    sttProvider: choice(env.STT_PROVIDER),
  }
}
