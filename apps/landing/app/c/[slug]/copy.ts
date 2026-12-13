import { EXERCISES, type Exercise } from '@singularity/core'
import type { Challenge } from '@/lib/api'

/** "Robert did 42 push-ups." / "Robert held a plank for 60 seconds." */
export function brag(c: Pick<Challenge, 'name' | 'exercise' | 'target'>) {
  const ex = EXERCISES[c.exercise as Exercise]
  if (!ex) return `${c.name} set a challenge.`
  return ex.unit === 'seconds' ? `${c.name} held a ${ex.label.toLowerCase()} for ${c.target} seconds.` : `${c.name} did ${c.target} ${ex.label.toLowerCase()}.`
}
