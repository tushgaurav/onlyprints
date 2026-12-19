import 'server-only'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins/admin'
import { nextCookies } from 'better-auth/next-js'
import { after } from 'next/server'
import { db } from '@/db'
import * as schema from '@/db/schema'
import { sendEmail } from '@/lib/email'
import { discardAvatar } from '@/lib/avatars'
import VerifyEmail from '@/emails/verify-email'
import ResetPassword from '@/emails/reset-password'

// BETTER_AUTH_SECRET and BETTER_AUTH_URL are read from the environment.
export const auth = betterAuth({
  appName: 'OnlyPrints',
  // BETTER_AUTH_URL is always trusted. DEV_ORIGINS (hosts, comma-separated)
  // lets sign-in work when the dev server is opened from another device.
  trustedOrigins: (process.env.DEV_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((host) => `http://${host}:${process.env.PORT || 3000}`),
  database: drizzleAdapter(db, {
    provider: 'sqlite',
    schema,
  }),
  advanced: {
    database: { joins: true },
    // Emails go out after the response is sent. Sign-up and password-reset
    // requests then take as long whether or not an email is sent, so response
    // times don't reveal which addresses have accounts. after() is best-effort:
    // if a send fails it is logged, and the user can ask for another email.
    backgroundTasks: { handler: (promise) => after(() => promise) },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    // New accounts get a verification email but can sign in before verifying.
    // Until user.emailVerified is true, never link orders to an account by
    // email address alone.
    requireEmailVerification: false,
    sendResetPassword: ({ user, url }) =>
      sendEmail({
        to: user.email,
        subject: 'Reset Your Password',
        template: <ResetPassword name={user.name} email={user.email} url={url} />,
      }),
    // A reset signs the account out everywhere, in case someone else was in it.
    revokeSessionsOnPasswordReset: true,
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) =>
      sendEmail({
        to: user.email,
        subject: 'Verify Your Email',
        template: <VerifyEmail name={user.name} email={user.email} url={url} />,
      }),
  },
  // user.image is the profile picture, set only by lib/avatars.js (which writes
  // the column itself). Sign-up and updateUser accept any image URL from the
  // browser, so they may not set it: a user could otherwise make every page
  // that shows their picture load an address of their choosing.
  databaseHooks: {
    user: {
      create: { before: async (user) => (user.image ? { data: { image: null } } : undefined) },
      update: { before: async (data) => (data.image !== undefined ? false : undefined) },
      delete: { after: async (user) => discardAvatar(user.image) },
    },
  },
  // Rate limiting is on by default in production (sign-in/sign-up: 3 per 10 s per IP).
  // Users get role "user"; role "admin" unlocks /admin. nextCookies must be last.
  plugins: [admin(), nextCookies()],
})
