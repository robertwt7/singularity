import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import type { Config } from './config'
import { authAccount, authSession, authUser, authVerification, type Db } from './db'
import type { Mailer } from './mail'

/**
 * Optional accounts (Better Auth): email and password, plus Google when it is configured.
 * Mounted at /api/auth/*. Everything still works signed out; an account only makes data follow you.
 */
export function createAuth({ db, config, mailer, secret }: { db: Db; config: Config; mailer: Mailer; secret: string }) {
  const google = config.googleClientId && config.googleClientSecret
  return betterAuth({
    appName: 'Singularity',
    baseURL: config.authUrl,
    basePath: '/api/auth',
    secret,
    trustedOrigins: config.trustedOrigins,
    // The adapter looks tables up by model name, so the schema object is keyed by table name.
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: { auth_user: authUser, auth_session: authSession, auth_account: authAccount, auth_verification: authVerification },
    }),
    user: {
      modelName: 'auth_user',
      deleteUser: {
        enabled: true,
        // Rows keyed on the user cascade in SQLite (foreign_keys = ON). Published links stay up, without an author.
        afterDelete: async () => console.log('[auth] an account was deleted'),
      },
    },
    session: {
      modelName: 'auth_session',
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      // One DB read per 5 minutes per browser instead of one per request. Revocation takes up to 5 minutes.
      cookieCache: { enabled: true, maxAge: 300 },
    },
    account: { modelName: 'auth_account', accountLinking: { enabled: true, trustedProviders: ['google'] } },
    verification: { modelName: 'auth_verification' },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        void mailer.send(
          user.email,
          'Reset your Singularity password',
          `Someone asked to reset the password for this Singularity account.\n\nSet a new one here (the link works for an hour):\n${url}\n\nIf it wasn't you, ignore this email.`,
        )
      },
    },
    emailVerification: {
      // Verification is never required to sign in; the email only goes out when a sender is set up.
      sendOnSignUp: mailer.real,
      sendVerificationEmail: async ({ user, url }) => {
        void mailer.send(user.email, 'Confirm your Singularity email', `Confirm this address for your Singularity account:\n${url}`)
      },
    },
    socialProviders: google ? { google: { clientId: config.googleClientId!, clientSecret: config.googleClientSecret! } } : {},
    rateLimit: { enabled: true, window: 60, max: 30 },
    advanced: { cookiePrefix: 'singularity', ipAddress: { ipAddressHeaders: ['x-forwarded-for'] } },
    telemetry: { enabled: false },
  })
}

export type Auth = ReturnType<typeof createAuth>
export type AuthUser = Auth['$Infer']['Session']['user']
