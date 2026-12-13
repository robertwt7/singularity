/** Tiny in-memory token bucket, keyed by caller + bucket name. */
export interface BucketSpec {
  ratePerSec: number
  burst: number
}

export const BUCKETS = {
  image: { ratePerSec: 10, burst: 20 },
  voice: { ratePerSec: 0.5, burst: 5 },
  stt: { ratePerSec: 1, burst: 6 },
  llm: { ratePerSec: 0.5, burst: 6 },
  write: { ratePerSec: 0.2, burst: 10 },
} satisfies Record<string, BucketSpec>

export type BucketName = keyof typeof BUCKETS

export class RateLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>()
  constructor(private now: () => number = () => Date.now()) {}

  take(key: string, name: BucketName, cost = 1): boolean {
    const spec = BUCKETS[name]
    const k = `${name}:${key}`
    const t = this.now()
    const b = this.buckets.get(k) ?? { tokens: spec.burst, at: t }
    b.tokens = Math.min(spec.burst, b.tokens + ((t - b.at) / 1000) * spec.ratePerSec)
    b.at = t
    if (b.tokens < cost) {
      this.buckets.set(k, b)
      return false
    }
    b.tokens -= cost
    this.buckets.set(k, b)
    if (this.buckets.size > 50_000) this.buckets.clear()
    return true
  }
}
