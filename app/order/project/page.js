import Interior from '../../Interior'
import Project from '../Project'
import { getCatalog } from '@/lib/catalog'
import { getSession } from '@/lib/session'
import { listAddresses } from '@/lib/addresses'
import { serviceById } from '@/lib/services'

export const metadata = {
  title: 'Start a Project — OnlyPrints',
  description:
    'Design & CAD, prototyping and engineering samples. Describe what you need, attach photos, sketches or CAD files, and we’ll call you with a quote.',
}

// ?service=design|prototype|samples|other (from the services pages) picks the
// service and opens on the details step.
export default async function ProjectPage({ searchParams }) {
  const [{ service }, catalog, session] = await Promise.all([searchParams, getCatalog(), getSession()])
  const preset = typeof service === 'string' && serviceById(service) ? service : null
  const addresses = session ? await listAddresses(session.user.id) : []
  const viewer = session && {
    name: session.user.name,
    email: session.user.email,
    // The default address comes first; its phone saves typing it again.
    phone: addresses[0]?.phone || '',
  }
  return (
    <Interior current="order" role={session ? session.user.role ?? 'user' : null}>
      {/* A link to another service remounts the form; the draft brings back the text. */}
      <Project key={preset || 'any'} catalog={catalog} viewer={viewer} preset={preset} />
    </Interior>
  )
}
