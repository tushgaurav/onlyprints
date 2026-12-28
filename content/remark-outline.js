// A remark plugin for the articles (next.config.mjs). It gives every heading an
// id to link to, and adds two exports to the compiled file:
//   outline: [{ id, title }], the ## headings, for the "On This Page" list
//   words:   how many words there are before the sources, for the reading time

// The same rule as product addresses (slugify in lib/catalog-admin.js, which
// only the server can load).
const slugify = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'section'

const textOf = (node) => node.value ?? (node.children ?? []).map(textOf).join('')

// Attribute values of components count too: a printer's pros and cons are read
// like any other text. Links and code around them don't.
function* readable(node) {
  if (node.type === 'mdxjsEsm') return
  if (node.type === 'text' || node.type === 'inlineCode') yield node.value
  for (const attribute of node.attributes ?? []) {
    const value = typeof attribute.value === 'string' ? attribute.value : attribute.value?.value
    for (const [, string] of value?.matchAll(/'([^']*)'/g) ?? []) if (!string.includes('://')) yield string
  }
  for (const child of node.children ?? []) yield* readable(child)
}

const literal = (value) => ({ type: 'Literal', value, raw: JSON.stringify(value) })
const object = (entries) => ({
  type: 'ObjectExpression',
  properties: Object.entries(entries).map(([key, value]) => ({
    type: 'Property',
    kind: 'init',
    method: false,
    shorthand: false,
    computed: false,
    key: { type: 'Identifier', name: key },
    value: literal(value),
  })),
})
const exported = (name, init) => ({
  type: 'ExportNamedDeclaration',
  specifiers: [],
  source: null,
  declaration: {
    type: 'VariableDeclaration',
    kind: 'const',
    declarations: [{ type: 'VariableDeclarator', id: { type: 'Identifier', name }, init }],
  },
})

export default function remarkOutline() {
  return (tree) => {
    const outline = []
    const used = new Map()
    for (const node of tree.children) {
      if (node.type !== 'heading') continue
      const title = textOf(node)
      const slug = slugify(title)
      const count = used.get(slug) ?? 0
      used.set(slug, count + 1)
      const id = count ? `${slug}-${count + 1}` : slug
      node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } }
      if (node.depth === 2) outline.push({ id, title })
    }
    const sources = tree.children.findIndex((node) => node.type === 'heading' && textOf(node) === 'Sources')
    const body = sources === -1 ? tree : { children: tree.children.slice(0, sources) }
    const words = [...readable(body)].join(' ').split(/\s+/).filter(Boolean).length
    tree.children.push({
      type: 'mdxjsEsm',
      value: '',
      data: {
        estree: {
          type: 'Program',
          sourceType: 'module',
          body: [
            exported('outline', { type: 'ArrayExpression', elements: outline.map(object) }),
            exported('words', literal(words)),
          ],
        },
      },
    })
  }
}
