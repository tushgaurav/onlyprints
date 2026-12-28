// /llms.txt (https://llmstxt.org): a plain Markdown summary of the site for
// language models and AI search. Built from the same data as the pages, so it
// stays in step with them: services (lib/services.js), products and materials
// (the database), the articles (content/articles), and the policy promises
// (lib/policies.js).
import { business } from '@/lib/business'
import { services } from '@/lib/services'
import { policyPages, policyTerms, span } from '@/lib/policies'
import { getProducts } from '@/lib/product-data'
import { getCatalog } from '@/lib/catalog'
import { productHref } from '@/lib/products'
import { articleHref, articles } from '@/content/articles'

// Same fallback as the products page: a save in the admin refreshes the data
// caches, and this picks it up within five minutes.
export const revalidate = 300

const site = (process.env.BETTER_AUTH_URL || 'https://onlyprints.site').replace(/\/$/, '')
const url = (path) => site + path
const link = (name, path, note) => `- [${name}](${url(path)})${note ? `: ${note}` : ''}`

// A missing table or an unreachable database leaves that section out rather
// than failing the whole file.
const safely = async (load, fallback) => {
  try {
    return await load()
  } catch (error) {
    console.error('llms.txt:', error)
    return fallback
  }
}

export async function GET() {
  const [products, catalog] = await Promise.all([
    safely(getProducts, []),
    safely(getCatalog, { materials: [], qualities: [] }),
  ])
  const offered = services.filter((s) => s.id !== 'other')

  const lines = [
    `# ${business.name}`,
    '',
    '> OnlyPrints is a 3D printing and design studio. Customers upload an STL or paste a model link and the team prices the print, or send a brief and OnlyPrints designs it, prototypes it or makes engineering samples, with a call and a quote first. Nothing is charged until the customer approves the price.',
    '',
    'Prices are in Indian rupees (INR). Print orders and project requests are both checked by a person, who calls the customer to confirm the price before anything is made. Project requests usually get a call within one working day.',
    '',
    '## Ordering',
    '',
    link('Order a print', '/order', 'upload STL files or paste links (Printables, Thingiverse and similar) and choose a material, color and layer height for each part'),
    link('Start a project', '/order/project', 'send a brief with photos, sketches or CAD files for design, prototyping or engineering samples'),
    link('Services', '/services', 'what OnlyPrints makes and how a project works, from brief to delivery'),
    '',
    '## Services',
    '',
    link('3D Printing', '/order', 'you have a 3D model, we print it'),
    ...offered.map((s) => link(s.name, `/order/project?service=${s.id}`, s.description)),
  ]

  if (catalog.materials.length) {
    lines.push('', '## Print materials', '')
    for (const m of catalog.materials) lines.push(`- ${m.name}${m.description ? `: ${m.description}` : ''}`)
    if (catalog.qualities.length)
      lines.push(
        '',
        `Layer heights: ${catalog.qualities.map((q) => `${q.name} (${q.layerHeight} mm)`).join(', ')}.`
      )
  }

  if (products.length) {
    lines.push('', '## Products', '', link('All products', '/products', 'made-to-order items, priced on a call'))
    for (const p of products) lines.push(link(p.name, productHref(p.slug), p.tagline))
  }

  lines.push('', '## Articles', '', ...articles.map((a) => link(a.title, articleHref(a.slug), a.description)))

  lines.push(
    '',
    '## Policies',
    '',
    `- Print orders are handed to the courier ${span(policyTerms.dispatchDays)} working days after payment, then take ${span(policyTerms.transitDays)} working days in transit.`,
    `- Damaged or faulty parts can be reported within ${policyTerms.issueDays} days of delivery.`,
    `- Approved refunds are processed within ${span(policyTerms.refundDays)} working days.`,
    ...policyPages.filter((p) => p.id !== 'contact').map((p) => link(p.name, p.href)),
    '',
    '## About',
    '',
    link('About us', '/about'),
    link('Customer reviews', '/reviews'),
    link('Contact us', '/contact', `email ${business.email}`),
    ''
  )

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}
