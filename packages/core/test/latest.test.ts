import { describe, expect, it } from 'vitest'
import { latestWins } from '../src'

const deferred = <T,>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

describe('latestWins', () => {
  it('runs at most one job at a time and only the newest pending one afterwards', async () => {
    const started: number[] = []
    const gates = new Map<number, ReturnType<typeof deferred<number>>>()
    const results: number[] = []
    const run = latestWins(async (n: number) => {
      started.push(n)
      const d = deferred<number>()
      gates.set(n, d)
      return d.promise
    }, (r) => results.push(r))

    run(1)
    run(2)
    run(3)
    expect(started).toEqual([1])
    gates.get(1)!.resolve(10)
    await new Promise((r) => setTimeout(r, 0))
    expect(started).toEqual([1, 3])
    gates.get(3)!.resolve(30)
    await new Promise((r) => setTimeout(r, 0))
    expect(results).toEqual([10, 30])
  })

  it('reports busy state', async () => {
    const d = deferred<void>()
    const run = latestWins(() => d.promise, () => {})
    expect(run.busy()).toBe(false)
    run(undefined)
    expect(run.busy()).toBe(true)
    d.resolve()
    await new Promise((r) => setTimeout(r, 0))
    expect(run.busy()).toBe(false)
  })

  it('swallows errors into the onError callback and keeps going', async () => {
    const errors: unknown[] = []
    let calls = 0
    const run = latestWins(async () => {
      calls++
      if (calls === 1) throw new Error('bad')
      return 'ok'
    }, () => {}, (e) => errors.push(e))
    run(undefined)
    await new Promise((r) => setTimeout(r, 0))
    run(undefined)
    await new Promise((r) => setTimeout(r, 0))
    expect(errors).toHaveLength(1)
    expect(calls).toBe(2)
  })
})
