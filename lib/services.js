// What OnlyPrints makes beyond printing a customer's own model: design,
// prototyping and engineering samples. Pure (no app-only imports), so the
// storefront, the project request form, the server, the admin and the schema
// (via a relative import) share one vocabulary.
//
// An order is either a 'print' (models priced on the order page) or a
// 'project' (a brief the shop reads, calls about and quotes).

export const orderKinds = ['print', 'project']
export const isProject = (order) => order?.kind === 'project'

// The services a project request can ask for, in the order they're offered.
// `prompt` is the brief's placeholder; `hints` are what a good brief mentions.
export const services = [
  {
    id: 'design',
    name: 'Design & CAD',
    tagline: 'From a sketch, photo or broken part to a model ready to print.',
    description:
      'Send a sketch, photos with measurements or the part that needs replacing. We model it in CAD, make sure it prints well and send you the part, the files, or both.',
    goodFor: [
      'Replacement parts and spares',
      'Enclosures, mounts and brackets',
      'Reverse engineering from photos',
      'Fixing models that won’t print',
    ],
    prompt:
      'What should the part do? Where does it fit and what does it attach to? Add key measurements in mm if you have them.',
    hints: [
      'What it does and where it fits',
      'Key measurements, in mm',
      'Photos from a few angles, with a ruler for scale',
      'Whether you want the files, the part, or both',
    ],
    deliverables: ['parts', 'files'],
  },
  {
    id: 'prototype',
    name: 'Prototyping',
    tagline: 'Working prototypes to test fit, form and function.',
    description:
      'Bring an idea or an early design. We help choose materials, print quickly and iterate with you, so you can hold it, test it and refine it before you commit.',
    goodFor: [
      'Product concepts and form studies',
      'Fit and assembly checks',
      'Moving parts and mechanisms',
      'Demo and pitch models',
    ],
    prompt:
      'Tell us about the product and what this prototype needs to prove. Does it need to move, snap together or carry a load?',
    hints: [
      'What you want to test',
      'Parts or electronics it has to fit',
      'How many versions you expect',
      'When you need the first one',
    ],
    deliverables: ['parts'],
  },
  {
    id: 'samples',
    name: 'Engineering Samples',
    tagline: 'Small batches of functional parts in engineering materials.',
    description:
      'Validation samples, pilot runs, jigs and spares, from a handful to a few hundred parts, printed in tough materials with the same settings batch after batch.',
    goodFor: [
      'Pre-production validation',
      'Jigs, fixtures and tooling',
      'Pilot and bridge production',
      'Samples for your customers',
    ],
    prompt:
      'Describe the part and how many you need. Mention requirements like material, tolerances, heat or chemical resistance.',
    hints: [
      'Quantity, and whether it repeats',
      'Material or properties it needs',
      'Critical dimensions and tolerances',
      'CAD files (STEP or STL) if you have them',
    ],
    deliverables: ['parts'],
  },
  {
    id: 'other',
    name: 'Something Else',
    tagline: 'Not sure which fits? Tell us what you’re making.',
    description:
      'Describe what you have in mind and we’ll suggest the best way to make it, whether that’s design, printing or a mix.',
    goodFor: [],
    prompt: 'Tell us what you’re trying to make, and anything you already have: sketches, photos, files.',
    hints: ['What you’re making and what it’s for', 'Anything you already have', 'Quantity and timeline'],
    deliverables: ['parts'],
  },
]

// A request for something on the products page (lib/products.js) is a project
// too: the shop reads it, calls and quotes. It starts from a product's page
// rather than the list above, so it isn't offered there. The form shows the
// product's name and its own list of what to send in place of these.
export const productService = {
  id: 'product',
  name: 'Product Order',
  tagline: 'Something from our products page, made for you.',
  description: '',
  goodFor: [],
  prompt:
    'Tell us what you’d like: the name or text to use, the size and colors you want, and who it’s for.',
  hints: [
    'The name, text or details to use',
    'The size and color you’d like',
    'Photos or a logo, attached below',
    'When you need it',
  ],
  deliverables: ['parts'],
}

export const serviceById = (id) =>
  services.find((s) => s.id === id) || (id === productService.id ? productService : null)
export const serviceName = (id) => serviceById(id)?.name || 'Custom Project'

// Choices on the project form. Values are stored; labels are shown.
export const quantities = [
  { value: '1', label: 'Just one' },
  { value: '2-5', label: '2–5' },
  { value: '6-20', label: '6–20' },
  { value: '21-100', label: '21–100' },
  { value: '100+', label: 'More than 100' },
]

export const timelines = [
  { value: 'flexible', label: 'Flexible' },
  { value: 'month', label: 'Within a month' },
  { value: 'two-weeks', label: 'Within 2 weeks' },
  { value: 'week', label: 'Within a week' },
  { value: 'urgent', label: 'Urgent, in a few days' },
]

export const budgets = [
  { value: 'unsure', label: 'Not sure yet' },
  { value: 'under-2k', label: 'Under ₹2,000' },
  { value: '2k-10k', label: '₹2,000 to ₹10,000' },
  { value: '10k-50k', label: '₹10,000 to ₹50,000' },
  { value: '50k-plus', label: 'Over ₹50,000' },
]

export const deliverableOptions = [
  { value: 'parts', label: 'Printed parts' },
  { value: 'files', label: '3D files (STL, STEP)' },
]

// Material is free text: a catalog material's name, or one of these.
export const RECOMMEND_MATERIAL = 'Recommend one for me'

export const MAX_PROJECT_LINKS = 5
export const PROJECT_LIMITS = { title: 80, brief: 4000, briefMin: 20, size: 60, company: 80, link: 500 }

const labelOf = (list, value) => list.find((o) => o.value === value)?.label

const clean = (value) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
// Keeps line breaks (a brief reads better in paragraphs), trims each line.
const cleanBlock = (value) =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

// A reference link: any http(s) page (a product, a photo, a shared folder).
function checkLink(value) {
  const raw = clean(value)
  if (!raw) return null
  if (raw.length > PROJECT_LIMITS.link) throw new Error('That link is too long.')
  let url
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : 'https://' + raw)
  } catch {
    throw new Error('Check that link: it isn’t a web address.')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new Error('Links must start with http:// or https://.')
  if (!url.hostname.includes('.')) throw new Error('Check that link: it isn’t a web address.')
  return url.href
}
export const parseProjectLink = checkLink

// Validates the project part of a request (not contact details or files).
// input: { service, title, brief, company, details: { quantity, timeline,
// budget, material, size, deliverables, links } }.
// Returns { values, errors }; error keys match the form's field names
// ('service', 'title', 'brief', 'company', 'details.quantity', …).
export function validateProject(input = {}) {
  const values = {},
    errors = {}
  values.service = serviceById(input.service)?.id || ''
  if (!values.service) errors.service = 'Choose what you need help with.'

  values.title = clean(input.title)
  if (values.title.length < 3) errors.title = 'Give your project a short name.'
  else if (values.title.length > PROJECT_LIMITS.title)
    errors.title = `Keep the name under ${PROJECT_LIMITS.title} characters.`

  values.brief = cleanBlock(input.brief)
  if (values.brief.length < PROJECT_LIMITS.briefMin)
    errors.brief = 'Tell us a bit more: what it is, what it’s for and any sizes you know.'
  else if (values.brief.length > PROJECT_LIMITS.brief)
    errors.brief = `Keep the description under ${PROJECT_LIMITS.brief.toLocaleString('en-IN')} characters.`

  values.company = clean(input.company)
  if (values.company.length > PROJECT_LIMITS.company)
    errors.company = `Keep the company name under ${PROJECT_LIMITS.company} characters.`

  const d = input.details || {}
  const details = {}
  details.quantity = labelOf(quantities, d.quantity) ? d.quantity : ''
  if (!details.quantity) errors['details.quantity'] = 'Choose roughly how many you need.'
  details.timeline = labelOf(timelines, d.timeline) ? d.timeline : 'flexible'
  details.budget = labelOf(budgets, d.budget) ? d.budget : 'unsure'
  details.material = clean(d.material).slice(0, 60) || RECOMMEND_MATERIAL
  details.size = clean(d.size)
  if (details.size.length > PROJECT_LIMITS.size)
    errors['details.size'] = `Keep the size under ${PROJECT_LIMITS.size} characters.`
  const wanted = Array.isArray(d.deliverables) ? d.deliverables : []
  details.deliverables = deliverableOptions.map((o) => o.value).filter((v) => wanted.includes(v))
  if (!details.deliverables.length) details.deliverables = ['parts']
  details.links = []
  const links = Array.isArray(d.links) ? d.links : []
  if (links.length > MAX_PROJECT_LINKS)
    errors['details.links'] = `Add up to ${MAX_PROJECT_LINKS} links.`
  else
    for (const link of links) {
      try {
        const href = checkLink(link)
        if (href && !details.links.includes(href)) details.links.push(href)
      } catch (error) {
        errors['details.links'] = error.message
        break
      }
    }
  values.details = details
  return { values, errors }
}

// A project's answers as label/value rows, for the customer's and the shop's
// views. details: the stored `orders.details` (may be null for print orders).
export function describeDetails(details) {
  if (!details) return []
  const rows = []
  // Set by the server for a request that came from a product's page.
  if (details.product?.name) rows.push({ label: 'Product', value: details.product.name })
  const quantity = labelOf(quantities, details.quantity)
  if (quantity) rows.push({ label: 'Quantity', value: quantity })
  const timeline = labelOf(timelines, details.timeline)
  if (timeline) rows.push({ label: 'Timeline', value: timeline })
  const budget = labelOf(budgets, details.budget)
  if (budget) rows.push({ label: 'Budget', value: budget })
  if (details.material) rows.push({ label: 'Material', value: details.material })
  if (details.size) rows.push({ label: 'Approx. size', value: details.size })
  const wants = (details.deliverables || []).map((v) => labelOf(deliverableOptions, v)).filter(Boolean)
  if (wants.length) rows.push({ label: 'Wants', value: wants.join(' and ') })
  return rows
}
