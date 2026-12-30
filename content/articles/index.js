// Every published article. To publish one, import its file and add it to
// `files` under its slug (the file's name). See README.md for how to write one.
import * as slicers from './history-of-slicers.mdx'
import * as printers from './best-3d-printers-for-beginners-india.mdx'
import * as filaments from './3d-printing-filament-types.mdx'

const files = {
  '3d-printing-filament-types': filaments,
  'best-3d-printers-for-beginners-india': printers,
  'history-of-slicers': slicers,
}

// Words a minute for text with tables and links in it.
const PACE = 220

// Newest first; articles from the same day keep the order above.
export const articles = Object.entries(files)
  .map(([slug, file]) => ({
    slug,
    ...file.article,
    minutes: Math.max(1, Math.round(file.words / PACE)),
    outline: file.outline,
    Body: file.default,
  }))
  .sort((a, b) => b.published.localeCompare(a.published))

export const getArticle = (slug) => articles.find((article) => article.slug === slug)
export const articleHref = (slug) => `/articles/${slug}`
