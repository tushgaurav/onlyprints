import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import * as schema from './schema.js'

// Shared by the app (via db/index.js) and Node scripts (seed).
export function createDb() {
  const url = process.env.TURSO_DATABASE_URL
  if (!url) throw new Error('TURSO_DATABASE_URL is not set. Copy .env.example to .env.local.')
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
  return { client, db: drizzle(client, { schema }) }
}
