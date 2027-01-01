import 'server-only'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import NewYear from '@/emails/new-year'
import { renderEmail } from './email'

// Templates the shop can send from /admin/emails without pasting the source.
// Pasted markup is blocked by the live firewall, so these render here and the
// browser only names the template and the people who should get it.

const catalog = [
  {
    id: 'new-year',
    name: 'New Year 2027',
    file: 'new-year.js',
    Template: NewYear,
    subject: NewYear.subject,
  },
]

async function sourceOf(file) {
  return readFile(join(process.cwd(), 'emails', file), 'utf8')
}

// → [{ id, name, subject, source }]
export async function listBuiltInMailings() {
  return Promise.all(
    catalog.map(async ({ Template, file, ...item }) => ({
      ...item,
      source: await sourceOf(file),
    })),
  )
}

export async function getBuiltInMailing(id) {
  const item = catalog.find((entry) => entry.id === id)
  if (!item) return null
  return {
    ...item,
    source: await sourceOf(item.file),
    async render(name) {
      const { html } = await renderEmail(<item.Template name={name} />)
      return html
    },
  }
}
