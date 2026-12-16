// Links to model pages on 3D model sites, for customers who found a model
// online and don't have the STL. Pure, so the order page and the server check
// a link the same way.
//
// We never fetch these pages: a model page can hold several files, paid
// downloads or a sign-in wall. The shop downloads the files itself and prices
// a linked model on its call with the customer.

export class ModelLinkError extends Error {}

const MAX_LENGTH = 500

// Each pattern matches the path of a model page. Named groups, when present:
// `id`, the site's model number; `slug`, the words the model's name is read from.
export const modelSites = [
  {
    name: 'Printables',
    domain: 'printables.com',
    patterns: [/^\/(?:[a-z]{2}\/)?model\/(?<id>\d+)(?:-(?<slug>[^/]+))?/],
  },
  {
    name: 'Thingiverse',
    domain: 'thingiverse.com',
    patterns: [/^\/thing:(?<id>\d+)/],
  },
  {
    name: 'MakerWorld',
    domain: 'makerworld.com',
    patterns: [/^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?models\/(?<id>\d+)(?:-(?<slug>[^/]+))?/],
  },
  {
    name: 'Cults',
    domain: 'cults3d.com',
    // /en/3d-model/<category>/<slug>; other languages translate "3d-model".
    patterns: [/^\/[a-z]{2}\/[^/]*3d[^/]*\/[^/]+\/(?<slug>[^/]+)/],
  },
  {
    name: 'MyMiniFactory',
    domain: 'myminifactory.com',
    patterns: [/^\/(?:[a-z]{2}\/)?object\/(?:3d-print-)?(?<slug>[^/]+?)(?:-(?<id>\d+))?(?:\/|$)/],
  },
  {
    name: 'Thangs',
    domain: 'thangs.com',
    patterns: [
      /^\/designer\/[^/]+\/3d-model\/(?<slug>[^/]+?)(?:-(?<id>\d+))?(?:\/|$)/,
      /^\/m\/(?<id>\d+)/,
    ],
  },
]

// "Printables, Thingiverse, … and Thangs"
export const modelSiteList =
  modelSites
    .slice(0, -1)
    .map((site) => site.name)
    .join(', ') +
  ' and ' +
  modelSites.at(-1).name

const siteForHost = (host) =>
  modelSites.find((site) => host === site.domain || host.endsWith('.' + site.domain)) || null

// "cute-dragon-v2" → "Cute dragon v2". Empty when the slug has no words.
function nameFromSlug(slug) {
  let text
  try {
    text = decodeURIComponent(slug || '')
  } catch {
    return ''
  }
  text = text.replace(/[-_+\s]+/g, ' ').trim()
  if (!/\p{L}/u.test(text)) return ''
  return (text[0].toUpperCase() + text.slice(1)).slice(0, 80).trim()
}

// Checks a pasted link and returns { url, site, name }: the link to store, the
// site's name and a name for the model read from the link (the shop sees the
// real title when it opens the page). Throws ModelLinkError with a message for
// the customer.
export function parseModelLink(input) {
  const text = String(input ?? '').trim()
  if (!text) throw new ModelLinkError('Paste a link to a model page.')
  if (text.length > MAX_LENGTH) throw new ModelLinkError('That link is too long.')
  let url
  try {
    // People often copy links without the scheme.
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : 'https://' + text)
  } catch {
    throw new ModelLinkError('That doesn’t look like a link. Copy it from your browser’s address bar.')
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password)
    throw new ModelLinkError('That doesn’t look like a link. Copy it from your browser’s address bar.')
  const site = siteForHost(url.hostname)
  if (!site)
    throw new ModelLinkError(
      `We take links from ${modelSiteList}. For other sites, download the STL and upload it.`,
    )
  const match = site.patterns.map((pattern) => pattern.exec(url.pathname)).find(Boolean)
  if (!match)
    throw new ModelLinkError(
      `That isn’t a model page on ${site.name}. Open the model and copy the link from the address bar.`,
    )
  const { id, slug } = match.groups || {}
  const name =
    nameFromSlug(slug) || (id ? `${site.name} model ${id}` : `${site.name} model`)
  // Drop the query (tracking tags); keep the hash, which can pick a print
  // profile on MakerWorld.
  return { url: `https://${url.hostname}${url.pathname}${url.hash}`, site: site.name, name }
}

// The site a stored link points to, for labels. Falls back to the host name.
export function siteName(link) {
  try {
    const { hostname } = new URL(link)
    return siteForHost(hostname)?.name || hostname.replace(/^www\./, '')
  } catch {
    return 'the web'
  }
}
