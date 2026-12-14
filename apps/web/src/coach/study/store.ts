import type { LocalPack, LogEntry, SrsCard, StudyExport } from '@singularity/nodes/study'
import { signedInUser } from '../../lib/auth'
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
export const savePack = (p: LocalPack, now = Date.now()): Promise<void> => pick().savePack(p, now)
export const deletePack = (id: string): Promise<void> => pick().deletePack(id)
export const recordReview = (card: SrsCard, entry: LogEntry): Promise<void> => pick().recordReview(card, entry)
export const findBySlug = (slug: string): Promise<LocalPack | undefined> => pick().findBySlug(slug)
export const exportAll = (): Promise<StudyExport> => pick().exportAll()
export const importAll = (data: unknown): Promise<number> => pick().importAll(data)
export const newPackId = () => crypto.randomUUID()
