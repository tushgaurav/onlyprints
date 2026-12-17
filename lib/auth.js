import 'server-only'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins/admin'
import { nextCookies } from 'better-auth/next-js'
import { db } from '@/db'
import * as schema from '@/db/schema'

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
  advanced: { database: { joins: true } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    // There is no email infrastructure yet, so we skip email verification and
    // password-reset emails. Add emailVerification.sendVerificationEmail and
    // sendResetPassword once a mail provider is configured. Until emails are
    // verified, never link orders to accounts by email address alone.
    requireEmailVerification: false,
  },
  // Rate limiting is on by default in production (sign-in/sign-up: 3 per 10 s per IP).
  // Users get role "user"; role "admin" unlocks /admin. nextCookies must be last.
  plugins: [admin(), nextCookies()],
})
