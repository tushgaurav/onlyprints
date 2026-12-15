import 'server-only'
import { createDb } from './client.js'

// Reuse one client across dev hot reloads.
const cached = globalThis.__onlyprintsDb ?? createDb()
if (process.env.NODE_ENV !== 'production') globalThis.__onlyprintsDb = cached

export const db = cached.db
export const client = cached.client
export * from './schema.js'
