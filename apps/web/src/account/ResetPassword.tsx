import { useState } from 'react'
import { authClient, authError } from '../lib/auth'
import { navigate } from '../lib/router'
import { ForgotForm } from './SignIn'
import { AccountPanel, Card, ErrorLine, PasswordField, Submit, Title } from './ui'

/** Arrives from the emailed link with `?token=` (or `?error=INVALID_TOKEN` once it has expired). */
export function ResetPassword() {
  const params = new URLSearchParams(location.search)
  const token = params.get('token')
  const expired = params.get('error') === 'INVALID_TOKEN'
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [resend, setResend] = useState(expired || !token)

  if (resend)
    return (
      <AccountPanel label="Reset your password">
        <Title lead={expired ? 'That link expired or was already used. Ask for a new one.' : 'We’ll email you a link to set a new one.'}>{expired ? 'That link expired' : 'Reset your password'}</Title>
        <Card>
          <ForgotForm />
        </Card>
      </AccountPanel>
    )

  return (
    <AccountPanel label="Set a new password">
      <Title lead={done ? 'Your other devices were signed out. Sign in with the new password.' : 'Pick something you don’t use anywhere else.'}>{done ? 'Password changed' : 'Set a new password'}</Title>
      <Card>
        {done ? (
          <button className="btn btn-aura h-12 px-7 text-base" onClick={() => navigate({ kind: 'account', view: 'signin' }, true)}>
            Sign in
          </button>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={async (e) => {
              e.preventDefault()
              setError(null)
              if (password.length < 10) return setError('Use at least 10 characters.')
              setBusy(true)
              const { error } = await authClient.resetPassword({ newPassword: password, token: token! })
              setBusy(false)
              if (error) {
                if (error.code === 'INVALID_TOKEN') return setResend(true)
                return setError(authError(error))
              }
              history.replaceState(history.state, '', location.pathname)
              setDone(true)
            }}
          >
            <PasswordField label="New password" autoComplete="new-password" minLength={10} hint="At least 10 characters." value={password} onChange={setPassword} />
            <ErrorLine error={error} />
            <Submit busy={busy}>Save the new password</Submit>
          </form>
        )}
      </Card>
    </AccountPanel>
  )
}
