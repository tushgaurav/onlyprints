// A titled section inside the sheet: separated by a hairline, not boxed.
export default function Section({ title, action, id, className, children, description }) {
  const headingId = id ? `${id}-title` : undefined
  return (
    <section className={'section' + (className ? ' ' + className : '')} aria-labelledby={headingId}>
      {(title || action) && (
        <div className="section-header">
          <div>
            {title && <h2 id={headingId}>{title}</h2>}
            {description && <p className="section-desc">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
