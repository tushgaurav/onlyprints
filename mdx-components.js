// What Markdown and MDX turn into in the articles (content/articles). Next
// looks for this file by name.
import Link from 'next/link'
import Lineage from './app/articles/Lineage'
import SliceDemo from './app/articles/SliceDemo'
import { Note, Printer, Project } from './app/articles/blocks'

function Anchor({ href = '', children, ...props }) {
  if (href.startsWith('/')) return <Link href={href}>{children}</Link>
  const external = /^https?:/.test(href)
  return (
    <a {...props} href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}>
      {children}
    </a>
  )
}

// Wide tables scroll inside their own box, which takes focus so the keyboard
// can scroll it too.
function Table(props) {
  return (
    <div className="article-table" role="region" aria-label="Table" tabIndex={0}>
      <table {...props} />
    </div>
  )
}

const components = { a: Anchor, table: Table, Lineage, Note, Printer, Project, SliceDemo }

export function useMDXComponents() {
  return components
}
