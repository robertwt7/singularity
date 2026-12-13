/**
 * Follows a speaker through a script from a live, imperfect transcript, so a teleprompter can
 * scroll with their voice. It matches the last few spoken words against a window of the script
 * around the current position, tolerating misheard, dropped and extra words.
 */

const FILLER = new Set(['um', 'umm', 'uh', 'uhh', 'er', 'erm', 'ah', 'hmm', 'mm'])

/** Lowercase words without punctuation. */
export function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

function lev1(a: string, b: string) {
  // True when a and b differ by at most one edit.
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) (i++, j++)
    else {
      if (++edits > 1) return false
      if (a.length > b.length) i++
      else if (b.length > a.length) j++
      else (i++, j++)
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

export function sameWord(a: string, b: string) {
  if (a === b) return true
  if (a.length >= 4 && b.length >= 4 && lev1(a, b)) return true
  return a.length >= 5 && b.length >= 5 && a.slice(0, 4) === b.slice(0, 4)
}

/** Longest common subsequence length of two short word lists. */
function lcs(a: string[], b: string[]) {
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = sameWord(a[i - 1], b[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
  return dp[a.length][b.length]
}

const TAIL = 5
const AHEAD = 90
const BEHIND = 4

/**
 * How many of the latest spoken words line up, in a row, with the script ending at `p`.
 * One misheard, dropped or extra word is forgiven.
 */
function trailing(tail: string[], s: string[], p: number) {
  let i = tail.length - 1
  let j = p
  let matched = 0
  let forgiven = false
  while (i >= 0 && j >= 0 && j > p - TAIL - 2) {
    if (sameWord(tail[i], s[j])) {
      matched++
      i--
      j--
      continue
    }
    if (forgiven) break
    forgiven = true
    if (i > 0 && sameWord(tail[i - 1], s[j])) i-- // an extra spoken word
    else if (j > 0 && sameWord(tail[i], s[j - 1])) j-- // a skipped script word
    else (i--, j--) // a misheard word
  }
  return matched
}

export function createAligner(script: string) {
  const s = words(script)
  let cursor = -1

  /** Feed the whole transcript so far; returns the index of the last script word spoken. */
  function update(transcript: string) {
    const tail = words(transcript).filter((w) => !FILLER.has(w)).slice(-TAIL)
    if (!tail.length || !s.length) return cursor
    const need = Math.min(tail.length, tail.length >= 3 ? 3 : tail.length)
    let bestP = cursor
    let bestScore = -Infinity
    const from = Math.max(0, cursor - BEHIND)
    const to = Math.min(s.length - 1, cursor + AHEAD)
    for (let p = from; p <= to; p++) {
      const window = s.slice(Math.max(0, p - TAIL - 1), p + 1)
      const common = lcs(tail, window)
      if (common < need) continue
      const run = trailing(tail, s, p)
      if (run === 0) continue
      // Prefer the nearest plausible spot just ahead of the reader.
      const distance = p >= cursor ? (p - cursor) * 0.03 : (cursor - p) * 0.3
      const score = common + Math.min(run, 3) * 1.5 - distance
      if (score > bestScore) {
        bestScore = score
        bestP = p
      }
    }
    if (bestScore === -Infinity) return cursor
    // Backward moves need strong evidence; otherwise hold position.
    if (bestP < cursor && bestScore < 8) return cursor
    cursor = bestP
    return cursor
  }

  return {
    update,
    get cursor() {
      return cursor
    },
    words: s,
    reset() {
      cursor = -1
    },
  }
}
