import type { LocalPack, LogEntry, SrsCard, StudyExport } from '@singularity/nodes/study'
import { signedInUser } from '../../lib/auth'
import { useStore } from '../../store'
import * as local from './local'
import * as remote from './remote'

/**
 * Where Study state lives: this browser (a guest) or the account (signed in). Screens import from
 * here and never need to know which. A sign-in mid-session takes effect at the next refresh.
 */

export type { LocalPack, LogEntry, PackOrigin, StudyExport } from '@singularity/nodes/study'
export { AccountUnreachable } from './remote'

const pick = () => (signedInUser() ? remote : local)

/** True when Study state is in the account rather than this browser. */
export const inAccount = () => !!signedInUser()

export const listPacks = (): Promise<LocalPack[]> => pick().listPacks()
export const listCards = (): Promise<SrsCard[]> => pick().listCards()
export const listLog = (): Promise<LogEntry[]> => pick().listLog()
export const getPack = (id: string): Promise<LocalPack | undefined> => pick().getPack(id)
/** A write to the account that fails is said out loud and never quietly kept on this device instead. */
const write =
  <A extends unknown[]>(f: (...a: A) => Promise<void>) =>
  async (...a: A) => {
    try {
      await f(...a)
    } catch (err) {
      if (inAccount()) useStore.getState().toast(err instanceof Error ? err.message : 'Couldn’t reach your account. Check your connection.', 'warn')
      throw err
    }
  }

export const savePack = write((p: LocalPack, now: number = Date.now()) => pick().savePack(p, now))
export const deletePack = write((id: string) => pick().deletePack(id))
export const recordReview = write((card: SrsCard, entry: LogEntry) => pick().recordReview(card, entry))
export const findBySlug = (slug: string): Promise<LocalPack | undefined> => pick().findBySlug(slug)
export const exportAll = (): Promise<StudyExport> => pick().exportAll()
export const importAll = (data: unknown): Promise<number> => pick().importAll(data)
export const newPackId = () => crypto.randomUUID()
