import { motion, useReducedMotion } from 'motion/react'
import { useId, useState, type ReactNode } from 'react'
import { authClient, appUrl } from '../lib/auth'
import { useStore } from '../store'

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** The narrow column every account screen sits in, over the quiet scene. */
export function AccountPanel({ label, children }: { label: string; children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      aria-label={label}
      className="fixed inset-0 z-10 overflow-y-auto px-4 pb-16 pt-20 sm:px-10 sm:pt-24"
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.25 }}
    >
      <div className="max-w-[27rem]">{children}</div>
    </motion.section>
  )
}

export function Title({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <>
      <h1 className="display text-[clamp(2.8rem,11vw,4.75rem)]">{children}</h1>
      {lead && <p className="mt-3 text-lg text-text/80 [font-variation-settings:'wdth'_90]">{lead}</p>}
    </>
  )
}

export function Card({ children }: { children: ReactNode }) {
  return <div className="glass mt-7 rounded-[var(--radius-panel)] p-5 sm:p-6">{children}</div>
}

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <input id={id} className="field h-11 text-base" {...input} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  )
}

/** A password field with a show/hide toggle. */
export function PasswordField({ label, autoComplete, value, onChange, hint, minLength }: { label: string; autoComplete: 'current-password' | 'new-password'; value: string; onChange: (v: string) => void; hint?: string; minLength?: number }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          className="field h-11 pr-16 text-base"
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          minLength={minLength}
          required
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="absolute inset-y-0 right-1 my-auto h-9 rounded-full px-3 text-xs text-muted hover:text-text" onClick={() => setShown(!shown)} aria-pressed={shown} aria-controls={id}>
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  )
}

/** Errors are announced as they appear, and written in words. */
export function ErrorLine({ error }: { error: string | null }) {
  return (
    <p role="alert" aria-live="assertive" className="min-h-5 text-sm text-cat-fx">
      {error}
    </p>
  )
}

export function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" className="btn btn-aura h-12 justify-center px-7 text-base" disabled={busy} aria-busy={busy}>
      {busy ? 'One moment…' : children}
    </button>
  )
}

/** "Continue with Google", shown only when the server has a Google client configured. */
export function GoogleButton({ next }: { next?: string }) {
  const google = useStore((s) => s.caps?.auth?.google)
  const toast = useStore((s) => s.toast)
  if (!google) return null
  const go = async () => {
    const { error } = await authClient.signIn.social({
      provider: 'google',
      callbackURL: appUrl(next ?? `${BASE}/account`),
      errorCallbackURL: appUrl(`${BASE}/signin`),
    })
    if (error) toast(error.message ?? 'Google sign-in didn’t start. Try again.', 'warn')
  }
  return (
    <>
      <button type="button" className="btn h-12 w-full justify-center border border-line text-base" onClick={() => void go()}>
        Continue with Google
      </button>
      <p className="my-5 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or with email</p>
    </>
  )
}
