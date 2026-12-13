export interface LatestRunner<A> {
  (args: A): void
  busy(): boolean
  cancel(): void
}

/**
 * Wrap an async job so that at most one runs at a time and, while busy, only the newest
 * request is kept. Ideal for slow models fed by a 60fps loop: stale frames are dropped.
 */
export function latestWins<A, R>(job: (args: A) => Promise<R>, onResult: (r: R) => void, onError?: (e: unknown) => void): LatestRunner<A> {
  let running = false
  let pending: { args: A } | null = null
  let cancelled = false

  const start = (args: A) => {
    running = true
    job(args)
      .then((r) => {
        if (!cancelled) onResult(r)
      })
      .catch((e) => {
        if (!cancelled) onError?.(e)
      })
      .finally(() => {
        running = false
        if (pending && !cancelled) {
          const next = pending
          pending = null
          start(next.args)
        }
      })
  }

  const run = ((args: A) => {
    if (cancelled) return
    if (running) pending = { args }
    else start(args)
  }) as LatestRunner<A>
  run.busy = () => running
  run.cancel = () => {
    cancelled = true
    pending = null
  }
  return run
}
