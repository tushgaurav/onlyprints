import 'server-only'
import { cache } from 'react'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { auth } from './auth'

// One session lookup per request, shared by layouts, pages and actions.
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }))

export const isAdmin = (session) => session?.user?.role === 'admin'

// Pages: send signed-out visitors to sign in, then back here.
export async function requireUser(next = '/account') {
  const session = await getSession()
  if (!session) redirect('/signin?next=' + encodeURIComponent(next))
  return session
}

// Admin pages and server actions. Non-admins see a 404 so the area isn't advertised.
export async function requireAdmin(next = '/admin') {
  const session = await getSession()
  if (!session) redirect('/signin?next=' + encodeURIComponent(next))
  if (!isAdmin(session)) notFound()
  return session
}

// Server actions: never redirect silently; fail closed.
export async function assertAdmin() {
  const session = await getSession()
  if (!isAdmin(session)) throw new Error('Not authorized')
  return session
}

// Route handlers receive the Request directly.
export async function sessionFromRequest(request) {
  return auth.api.getSession({ headers: request.headers })
}
