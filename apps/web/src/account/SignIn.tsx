import { useState } from 'react'
import { authClient, appUrl, authError } from '../lib/auth'
import { navigate } from '../lib/router'
import { AccountPanel, BASE, Card, ErrorLine, Field, GoogleButton, PasswordField, Submit, Title } from './ui'

/** Asks for a reset link. The answer never says whether the email has an account. */
export function ForgotForm({ initialEmail = '', onBack }: { initialEmail?: string; onBack?: () => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (sent)
    return (
      <div role="status">
        <p className="text-lg font-semibold">Check your inbox.</p>
        <p className="mt-1 text-sm text-text/80">If that email has an account, a link to set a new password is on its way. It works for an hour.</p>
        {onBack && (
          <button className="btn -ml-3 mt-3" onClick={onBack}>
            Back to sign in
          </button>
        )}
      </div>
    )
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError(null)
        const { error } = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: appUrl(`${BASE}/reset-password`) })
        setBusy(false)
        // Only a throttle is worth reporting; anything else would hint whether the account exists.
        if (error?.status === 429) return setError(authError(error))
        setSent(true)
      }}
    >
      <Field label="Email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <ErrorLine error={error} />
      <div className="flex flex-wrap items-center gap-2">
        <Submit busy={busy}>Send me a link</Submit>
        {onBack && (
          <button type="button" className="btn" onClick={onBack}>
            Back
          </button>
        )}
      </div>
    </form>
  )
}

export function SignIn({ next, onDone }: { next?: string; onDone: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [forgot, setForgot] = useState(false)

  return (
    <AccountPanel label="Sign in">
      <Title lead="Your packs, progress, history and voice, on every device.">Sign in</Title>
      <Card>
        {forgot ? (
          <ForgotForm initialEmail={email} onBack={() => setForgot(false)} />
        ) : (
          <>
            <GoogleButton next={next} />
            <form
              className="flex flex-col gap-4"
              onSubmit={async (e) => {
                e.preventDefault()
                setBusy(true)
                setError(null)
                const { error } = await authClient.signIn.email({ email: email.trim(), password })
                setBusy(false)
                if (error) return setError(authError(error))
                onDone()
              }}
            >
              <Field label="Email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <PasswordField label="Password" autoComplete="current-password" value={password} onChange={setPassword} />
              <ErrorLine error={error} />
              <div className="flex flex-wrap items-center gap-2">
                <Submit busy={busy}>Sign in</Submit>
                <button type="button" className="btn text-muted" onClick={() => setForgot(true)}>
                  Forgot password?
                </button>
              </div>
            </form>
          </>
        )}
      </Card>
      <p className="mt-5 text-sm text-muted">
        New here?{' '}
        <a
          href={`${BASE}/signup`}
          className="font-semibold text-text underline underline-offset-4"
          onClick={(e) => {
            e.preventDefault()
            navigate({ kind: 'account', view: 'signup', next }, true)
          }}
        >
          Make an account
        </a>
        . Or keep going without one: everything works on this device.
      </p>
    </AccountPanel>
  )
}
