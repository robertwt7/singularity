import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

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
  /** Model for Study Packs generation and grading. */
  studyModel: string
  imageProvider: ProviderChoice
  voiceProvider: ProviderChoice
  sttProvider: ProviderChoice
  dataDir: string
  /** Public origin Better Auth builds links and OAuth callbacks from (`BETTER_AUTH_URL`). */
  authUrl: string
  /** Signs session cookies. Unset → `loadAuthSecret` keeps one in the data dir. */
  authSecret?: string
  /** Origins allowed to send cookie-bearing writes (Better Auth's CSRF check and ours). */
  trustedOrigins: string[]
  googleClientId?: string
  googleClientSecret?: string
  /** Resend API key; with `mailFrom`, turns on real email. Otherwise links are logged. */
  resendKey?: string
  mailFrom?: string
  production: boolean
}

const choice = (v: string | undefined): ProviderChoice => (v === 'local' || v === 'fal' ? v : 'auto')
const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined)

const originOf = (url: string | undefined) => {
  try {
    return url ? new URL(url).origin : undefined
  } catch {
    return undefined
  }
}

const DEV_ORIGINS = [5173, 3000, 8787].flatMap((p) => [`http://localhost:${p}`, `http://127.0.0.1:${p}`])

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databasePath = env.DATABASE_PATH || './data/singularity.db'
  const port = Number(env.PORT || 8787)
  const production = env.NODE_ENV === 'production'
  const authUrl = (opt(env.BETTER_AUTH_URL) ?? originOf(opt(env.PUBLIC_APP_URL)) ?? `http://localhost:${port}`).replace(/\/$/, '')
  const extra = (env.TRUSTED_ORIGINS ?? '').split(',').map((o) => originOf(o.trim())).filter((o): o is string => !!o)
  const trustedOrigins = [...new Set([originOf(authUrl) ?? authUrl, ...extra, ...(production ? [] : DEV_ORIGINS)])]
  return {
    port,
    databasePath,
    dataDir: env.DATA_DIR || './data',
    ownerToken: opt(env.OWNER_TOKEN),
    landingUrl: opt(env.LANDING_URL),
    webDist: env.WEB_DIST || '../web/dist',
    gpuUrl: opt(env.GPU_URL),
    falKey: opt(env.FAL_KEY),
    anthropicKey: opt(env.ANTHROPIC_API_KEY),
    llmModel: env.LLM_MODEL || 'claude-opus-5-5',
    studyModel: env.STUDY_MODEL || 'claude-haiku-5-5',
    imageProvider: choice(env.IMAGE_PROVIDER),
    voiceProvider: choice(env.VOICE_PROVIDER),
    sttProvider: choice(env.STT_PROVIDER),
    authUrl,
    authSecret: opt(env.BETTER_AUTH_SECRET),
    trustedOrigins,
    googleClientId: opt(env.GOOGLE_CLIENT_ID),
    googleClientSecret: opt(env.GOOGLE_CLIENT_SECRET),
    resendKey: opt(env.RESEND_API_KEY),
    mailFrom: opt(env.MAIL_FROM),
    production,
  }
}

/**
 * The session-signing secret when `BETTER_AUTH_SECRET` is unset: read from, or created in,
 * `${dataDir}/auth-secret`, so sessions survive restarts with no setup.
 */
export function loadAuthSecret(dataDir: string): string {
  const file = join(dataDir, 'auth-secret')
  if (existsSync(file)) return readFileSync(file, 'utf8').trim()
  mkdirSync(dataDir, { recursive: true })
  const secret = randomBytes(32).toString('base64')
  writeFileSync(file, secret + '\n', { mode: 0o600 })
  chmodSync(file, 0o600)
  console.log(`[auth] created a session secret in ${file} (set BETTER_AUTH_SECRET to choose your own)`)
  return secret
}
