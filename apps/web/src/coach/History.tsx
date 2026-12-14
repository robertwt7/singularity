import { Modal } from '../ui/Modal'
import { useStore } from '../store'
import { best, streak, type Session } from './api'
import { formatTime } from './CoachLayout'

/** A tiny line of the last sessions' headline numbers. */
function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - (v / max) * 26}`).join(' ')
  return (
    <svg viewBox="0 0 100 32" className="h-10 w-full" preserveAspectRatio="none" aria-hidden>
      <polyline points={pts} fill="none" stroke="var(--aura)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

export function History({
  open,
  onClose,
  sessions,
  groups,
  unit,
}: {
  open: boolean
  onClose: () => void
  sessions: Session[]
  /** detail value → label, e.g. pushup → Push-ups. */
  groups: Record<string, string>
  unit: (detail: string) => string
}) {
  const days = streak(sessions)
  const signedIn = useStore((s) => !!s.user)
  return (
    <Modal open={open} onClose={onClose} title="Your history">
      {sessions.length === 0 ? (
        <p className="text-muted">Nothing yet. Finish a session and it shows up here, {signedIn ? 'in your account' : 'on this device'}.</p>
      ) : (
        <div className="space-y-6">
          <p className="text-lg">
            {days > 0 ? (
              <>
                <span className="font-bold">{days}-day streak.</span> <span className="text-muted">Train today to keep it.</span>
              </>
            ) : (
              <span className="text-muted">No streak running. One session today starts one.</span>
            )}
          </p>
          {Object.entries(groups).map(([detail, label]) => {
            const mine = sessions.filter((s) => s.detail === detail)
            if (!mine.length) return null
            return (
              <section key={detail}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-semibold">{label}</h3>
                  <span className="text-sm text-muted">
                    Best {best(mine)} {unit(detail)}, {mine.length} {mine.length === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <Spark values={mine.slice(0, 30).reverse().map((s) => s.value)} />
                <ul className="mt-1 space-y-1 text-sm text-muted">
                  {mine.slice(0, 3).map((s) => (
                    <li key={s.id} className="flex justify-between">
                      <span>{new Date(s.createdAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                      <span>
                        {s.value} {unit(detail)} in {formatTime(s.durationMs)}
                        {s.score != null && `, form ${s.score}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
