import Link from 'next/link'
import Icon from './Icon'

// Title row for every admin page. meta is a short line under the title.
export default function PageHeader({ title, meta, actions, back, kicker, children }) {
  return (
    <header className="page-header">
      {back && (
        <Link className="back-link" href={back.href}>
          <Icon name="back" />
          {back.label}
        </Link>
      )}
      <div className="page-header-row">
        <div className="page-header-text">
          {kicker && <p className="page-kicker">{kicker}</p>}
          <h1>{title}</h1>
          {meta && <div className="page-meta">{meta}</div>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
      {children}
    </header>
  )
}
