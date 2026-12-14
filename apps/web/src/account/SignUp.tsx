import { useId, useState } from 'react'
import { checkNickname } from '@singularity/nodes/study'
import { authClient, authError } from '../lib/auth'
import { getPref, setPref } from '../lib/prefs'
import { navigate } from '../lib/router'
import { AccountPanel, BASE, Card, ErrorLine, Field, GoogleButton, PasswordField, Submit, Title } from './ui'

export function SignUp({ next, onDone }: { next?: string; onDone: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [adult, setAdult] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ageId = useId()

  return (
    <AccountPanel label="Make an account">
      <Title lead="Keep your packs, progress, history and voice on every device.">Make an account</Title>
      <Card>
        <GoogleButton next={next} />
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            if (password.length < 10) return setError('Use at least 10 characters.')
            if (!adult) return setError('Accounts are for people 13 or older. Everything still works without one.')
            setBusy(true)
            const { error } = await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
            setBusy(false)
            if (error) return setError(authError(error))
            // The name becomes the default nickname on boards, if it would pass as one.
            const nick = name.trim().slice(0, 24)
            if (!getPref('name') && checkNickname(nick).ok) setPref('name', nick)
            onDone()
          }}
        >
          <Field label="Name" hint="Shown as your nickname on leaderboards. You can change it there." autoComplete="nickname" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="Email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <PasswordField label="Password" autoComplete="new-password" minLength={10} hint="At least 10 characters." value={password} onChange={setPassword} />
          <div className="flex items-start gap-3">
            <input id={ageId} type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1 size-4.5 shrink-0 accent-[var(--aura)]" />
            <label htmlFor={ageId} className="text-sm">
              I’m 13 or older
            </label>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Your packs, source text, progress, history, preferences and cloned voice are saved to your account so they follow you. Your API keys stay in this browser. Delete everything any time in Account.
          </p>
          <ErrorLine error={error} />
          <Submit busy={busy}>Make my account</Submit>
        </form>
      </Card>
      <p className="mt-5 text-sm text-muted">
        Have one already?{' '}
        <a
          href={`${BASE}/signin`}
          className="font-semibold text-text underline underline-offset-4"
          onClick={(e) => {
            e.preventDefault()
            navigate({ kind: 'account', view: 'signin', next }, true)
          }}
        >
          Sign in
        </a>
      </p>
    </AccountPanel>
  )
}
