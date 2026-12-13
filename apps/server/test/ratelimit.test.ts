import { describe, expect, it } from 'vitest'
import { RateLimiter } from '../src/ratelimit'

describe('RateLimiter', () => {
  it('allows a burst then refills over time', () => {
    let now = 0
    const rl = new RateLimiter(() => now)
    for (let i = 0; i < 5; i++) expect(rl.take('ip', 'voice')).toBe(true)
    expect(rl.take('ip', 'voice')).toBe(false)
    now += 2000
    expect(rl.take('ip', 'voice')).toBe(true)
    expect(rl.take('other-ip', 'voice')).toBe(true)
  })
})
