import type { Config } from './config'

/** Sends account email: password resets and address verification. */
export interface Mailer {
  /** True when mail actually leaves the server; false when links only go to the console. */
  real: boolean
  send(to: string, subject: string, text: string): Promise<void>
}

const firstLink = (text: string) => /https?:\/\/\S+/.exec(text)?.[0] ?? ''
const domainOf = (email: string) => email.split('@')[1] ?? '?'

/**
 * Resend over plain fetch when `RESEND_API_KEY` and `MAIL_FROM` are set (no SDK). Otherwise the
 * link is printed to the server console, which is enough to sign up and reset passwords locally.
 */
export function mailerFrom(cfg: Config): Mailer {
  const { resendKey, mailFrom } = cfg
  if (!resendKey || !mailFrom) {
    return {
      real: false,
      async send(to, subject, text) {
        // No sender configured: this is a local or self-hosted setup, and the console is the inbox.
        console.log(`[mail] to=${cfg.production ? `*@${domainOf(to)}` : to} subject=${JSON.stringify(subject)} link=${firstLink(text)}`)
      },
    }
  }
  return {
    real: true,
    async send(to, subject, text) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${resendKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: mailFrom, to: [to], subject, text }),
      })
      // Never log the link or the full address here: real mail means real people.
      if (!res.ok) console.error(`[mail] send failed (${res.status}) to=*@${domainOf(to)} subject=${JSON.stringify(subject)}`)
      else console.log(`[mail] sent to=*@${domainOf(to)} subject=${JSON.stringify(subject)}`)
    },
  }
}

/** Collects mail instead of sending it, for tests. */
export function captureMailer(): Mailer & { sent: { to: string; subject: string; text: string; link: string }[] } {
  const sent: { to: string; subject: string; text: string; link: string }[] = []
  return {
    real: false,
    sent,
    async send(to, subject, text) {
      sent.push({ to, subject, text, link: firstLink(text) })
    },
  }
}
