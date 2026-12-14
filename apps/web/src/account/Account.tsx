import { useEffect, useState, type ReactNode } from 'react'
import { engine } from '../engine/engine'
import { authClient, authError } from '../lib/auth'
import { clearPrefs } from '../lib/prefs'
import { navigate } from '../lib/router'
import { useStore, type AccountUser } from '../store'
import { AccountPanel, Card, ErrorLine, PasswordField, Submit, Title } from './ui'

const METHOD: Record<string, string> = { credential: 'Email and password', google: 'Google' }

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10" aria-label={title}>
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

/** Signed out on this device: the store, and anything a coach would read, go back to a guest's. */
function leaveDevice(message: string) {
  clearPrefs()
  useStore.getState().set({ user: null })
  useStore.getState().toast(message)
  navigate({ kind: 'coach', coach: 'study' }, true)
}

export function Account({ user }: { user: AccountUser }) {
  const toast = useStore((s) => s.toast)
  const [methods, setMethods] = useState<string[] | null>(null)
  const hasPassword = methods?.includes('credential') ?? true

  useEffect(() => {
    void authClient.listAccounts().then(({ data }) => setMethods(data ? data.map((a) => a.providerId) : []))
  }, [user.id])

  const download = async () => {
    const res = await engine.services.api.fetch('/api/me/export').catch(() => null)
    if (!res?.ok) return toast('Couldn’t reach your account. Check your connection.', 'warn')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(await res.blob())
    a.download = `singularity-account-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const signOut = async () => {
    await authClient.signOut()
    leaveDevice('Signed out. This device is a guest again; your data is safe in your account.')
  }

  return (
    <AccountPanel label="Account">
      <Title>Account</Title>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
          <dt className="text-muted">Name</dt>
          <dd className="min-w-0 break-words font-semibold">{user.name}</dd>
          <dt className="text-muted">Email</dt>
          <dd className="min-w-0 break-words">{user.email}</dd>
          <dt className="text-muted">Sign-in</dt>
          <dd>{methods === null ? '…' : methods.map((m) => METHOD[m] ?? m).join(', ') || 'Email and password'}</dd>
        </dl>
        <div className="-ml-3 mt-4 flex flex-wrap">
          <button className="btn" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </Card>
      <p className="mt-4 text-sm text-muted">Your packs, source text, progress, coach history, preferences and cloned voice are saved here. API keys stay in each browser and are never synced.</p>

      <Section title="Your data">
        <p className="mt-1 text-sm text-muted">Everything this account holds, as one JSON file.</p>
        <button className="btn -ml-3 mt-2" onClick={() => void download()}>
          Export my data
        </button>
      </Section>

      {hasPassword && <ChangePassword />}
      <DeleteAccount hasPassword={hasPassword} />
    </AccountPanel>
  )
}

function ChangePassword() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useStore((s) => s.toast)
  return (
    <Section title="Change password">
      <form
        className="mt-3 flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setError(null)
          if (next.length < 10) return setError('Use at least 10 characters.')
          setBusy(true)
          const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true })
          setBusy(false)
          if (error) return setError(authError(error))
          setCurrent('')
          setNext('')
          toast('Password changed. Your other devices were signed out.')
        }}
      >
        <PasswordField label="Current password" autoComplete="current-password" value={current} onChange={setCurrent} />
        <PasswordField label="New password" autoComplete="new-password" minLength={10} value={next} onChange={setNext} />
        <ErrorLine error={error} />
        <div>
          <Submit busy={busy}>Change password</Submit>
        </div>
      </form>
    </Section>
  )
}

function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <Section title="Delete my account">
      <p className="mt-1 text-sm text-muted">
        This removes your packs, source text, progress, history, preferences and cloned voice for good. Quizzes, challenges and rituals you shared stay up, without your name.
      </p>
      {!open ? (
        <button className="btn -ml-3 mt-2 text-cat-fx" onClick={() => setOpen(true)}>
          Delete my account…
        </button>
      ) : (
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            if (typed.trim().toLowerCase() !== 'delete') return setError('Type “delete” to confirm.')
            setBusy(true)
            const { error } = await authClient.deleteUser(hasPassword ? { password } : {})
            setBusy(false)
            if (error) return setError(authError(error, 'Your account wasn’t deleted. Try again.'))
            leaveDevice('Your account and everything in it is gone.')
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm">
            Type “delete” to confirm
            <input className="field h-11 text-base" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" />
          </label>
          {hasPassword && <PasswordField label="Your password" autoComplete="current-password" value={password} onChange={setPassword} />}
          {!hasPassword && <p className="text-xs text-muted">If you signed in more than a day ago, sign out and in again first.</p>}
          <ErrorLine error={error} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn h-12 bg-cat-fx px-6 font-semibold text-ink" disabled={busy}>
              {busy ? 'Deleting…' : 'Delete everything'}
            </button>
            <button type="button" className="btn h-12" onClick={() => setOpen(false)}>
              Keep my account
            </button>
          </div>
        </form>
      )}
    </Section>
  )
}
