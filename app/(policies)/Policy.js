import Link from 'next/link'
import Interior from '../Interior'
import { business } from '@/lib/business'
import { policyPages } from '@/lib/policies'

const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' })

export const Mail = () => <a href={`mailto:${business.email}`}>{business.email}</a>

// The frame the policy pages share: the title, the sections, and beside them
// a list of the page's sections (on the longer pages) and of the policies.
// Phones show the text alone; the footer has the policy links.
// sections: [{ id, title, body }]. updated: 'YYYY-MM-DD', the day the text
// last changed. Change it whenever the wording does.
export default function Policy({ current, kicker = 'Policies', title, lede, updated, sections }) {
  return (
    <Interior current={current}>
      <div className="policy">
        <header className="policy-head">
          <p className="kicker">{kicker}</p>
          <h1>{title}</h1>
          <p className="policy-lede">{lede}</p>
          {updated && (
            <p className="policy-updated">
              Last updated <time dateTime={updated}>{dayFormat.format(new Date(updated))}</time>
            </p>
          )}
        </header>
        <aside className="policy-aside">
          {sections.length > 4 && (
            <nav className="policy-contents" aria-labelledby="policy-contents-title">
              <h2 id="policy-contents-title">On This Page</h2>
              <ol>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <nav className="policy-others" aria-labelledby="policy-others-title">
            <h2 id="policy-others-title">Policies</h2>
            <ul>
              {policyPages.map((page) => (
                <li key={page.id}>
                  <Link href={page.href} aria-current={page.id === current ? 'page' : undefined}>
                    {page.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <div className="policy-text">
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.body}
            </section>
          ))}
        </div>
      </div>
    </Interior>
  )
}
