/**
 * The line a person reads aloud to clone their voice. It doubles as the reference transcript
 * the voice model needs, and the server refuses reference audio recorded without it.
 */
export const CONSENT_LINE =
  'This is my own voice, and I consent to Singularity using it to speak for me in this session.'

/** Exercises Rep Coach can count. `unit` says whether the headline number is reps or seconds held. */
export const EXERCISES = {
  pushup: { label: 'Push-ups', unit: 'reps' },
  squat: { label: 'Squats', unit: 'reps' },
  jack: { label: 'Jumping jacks', unit: 'reps' },
  plank: { label: 'Plank', unit: 'seconds' },
} as const

export type Exercise = keyof typeof EXERCISES
export const EXERCISE_IDS = Object.keys(EXERCISES) as Exercise[]

/**
 * Preferences that follow a signed-in account (stored in localStorage as `singularity.<key>`).
 * API keys and the owner token are deliberately absent: they never leave the browser.
 */
export const SYNCED_PREFS = [
  'name',
  'reps',
  'desk',
  'translate',
  'pulse.pattern',
  'hands.recipe',
  'hands.own',
  'speak.mode',
  'speak.pick',
  'speak.questions',
  'speak.script',
  'coachVoice',
  'voiceId',
] as const

export type SyncedPref = (typeof SYNCED_PREFS)[number]

/** Largest preferences snapshot an account stores, in characters of JSON. */
export const MAX_PREFS_CHARS = 64_000

/** Keeps only synced keys with string values; anything else in `data` is dropped. */
export function pickSyncedPrefs(data: unknown): Partial<Record<SyncedPref, string>> {
  const out: Partial<Record<SyncedPref, string>> = {}
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out
  for (const key of SYNCED_PREFS) {
    const v = (data as Record<string, unknown>)[key]
    if (typeof v === 'string') out[key] = v
  }
  return out
}
