import { navigate } from '../lib/router'
import { useStore } from '../store'

/** "Sign in", or the signed-in person's initial; both lead to the account screens. */
export function AccountChip({ compact = false }: { compact?: boolean }) {
  const user = useStore((s) => s.user)
  const ready = useStore((s) => s.authReady)
  if (!ready) return null
  if (!user)
    return (
      <button className={`btn ${compact ? 'px-3' : 'glass h-9 text-sm'}`} onClick={() => navigate({ kind: 'account', view: 'signin', next: location.pathname })}>
        Sign in
      </button>
    )
  const initial = (user.name.trim() || user.email).charAt(0).toUpperCase()
  return (
    <button
      className="grid size-9 shrink-0 place-items-center rounded-full border border-aura/60 bg-black/30 text-sm font-bold text-aura transition-colors duration-1000 hover:bg-white/10"
      onClick={() => navigate({ kind: 'account', view: 'profile' })}
      aria-label={`Account: ${user.name || user.email}`}
      title={user.email}
    >
      {initial}
    </button>
  )
}
