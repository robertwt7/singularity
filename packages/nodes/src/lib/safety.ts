/**
 * Safety checks for anything a stranger can put on a public board. Under COPPA a nickname is not
 * personal information unless it works as contact information, so contact details are blocked
 * outright and full real names get a warning.
 */

// A short, conservative list; published pack text also goes through a model moderation pass.
const BLOCKED = [
  'fuck', 'shit', 'cunt', 'bitch', 'bastard', 'dick', 'cock', 'pussy', 'whore', 'slut', 'wank', 'twat', 'prick',
  'nigger', 'nigga', 'faggot', 'fag', 'retard', 'spic', 'chink', 'kike', 'tranny', 'nazi', 'hitler',
  'porn', 'sex', 'nude', 'rape', 'kill yourself', 'kys',
]
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' }

const flatten = (s: string) =>
  s
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z ]+/g, '')

export function hasBlockedWord(text: string): boolean {
  const flat = ` ${flatten(text).replace(/\s+/g, ' ')} `
  const squashed = flat.replace(/ /g, '')
  return BLOCKED.some((w) => (w.length <= 4 ? flat.includes(` ${w} `) || flat.includes(` ${w}s `) : squashed.includes(w.replace(/ /g, ''))))
}

export interface NameCheck {
  ok: boolean
  /** Why it was refused. */
  reason?: string
  /** Allowed, but worth a second look. */
  warn?: string
}

export function checkNickname(raw: string): NameCheck {
  const name = raw.trim()
  if (name.length < 1 || name.length > 24) return { ok: false, reason: 'Use 1–24 characters.' }
  if (/@/.test(name)) return { ok: false, reason: 'No emails or @handles. Pick a nickname.' }
  if (/https?:|www\.|\.(com|net|org|io|co|uk|edu|gg|me|ly|app)\b/i.test(name)) return { ok: false, reason: 'No links. Pick a nickname.' }
  if ((name.match(/\d/g) ?? []).length >= 7) return { ok: false, reason: 'No phone numbers. Pick a nickname.' }
  if (hasBlockedWord(name)) return { ok: false, reason: 'Pick a different nickname.' }
  if (/^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+$/u.test(name)) return { ok: true, warn: 'That looks like a full name. A nickname keeps you private.' }
  return { ok: true }
}

export function checkTitle(raw: string): NameCheck {
  const t = raw.trim()
  if (t.length < 1 || t.length > 80) return { ok: false, reason: 'Titles are 1–80 characters.' }
  if (hasBlockedWord(t)) return { ok: false, reason: 'Pick a different title.' }
  return { ok: true }
}

const ADJECTIVES = ['Blue', 'Swift', 'Quiet', 'Bright', 'Clever', 'Brave', 'Calm', 'Lucky', 'Sunny', 'Witty', 'Bold', 'Keen', 'Merry', 'Nimble', 'Steady', 'Cosmic']
const ANIMALS = ['Otter', 'Falcon', 'Panda', 'Lynx', 'Heron', 'Koala', 'Fox', 'Orca', 'Gecko', 'Ibis', 'Marten', 'Puffin', 'Tapir', 'Wren', 'Yak', 'Zebra']

/** A safe default nickname, e.g. "Blue Otter 42". */
export function funName(rand: () => number = Math.random): string {
  const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)]
  return `${pick(ADJECTIVES)} ${pick(ANIMALS)} ${10 + Math.floor(rand() * 90)}`
}
