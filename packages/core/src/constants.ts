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
