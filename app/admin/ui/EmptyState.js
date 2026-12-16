// Empty and no-results states: say what's missing and what to do next.
export default function EmptyState({ title, children, action, compact }) {
  return (
    <div className={'empty-state' + (compact ? ' empty-compact' : '')}>
      <svg className="empty-mark" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M24 6 42 15 24 24 6 15Z" />
        <path d="M6 23 24 32 42 23" />
        <path d="M6 31 24 40 42 31" />
      </svg>
      <p className="empty-title">{title}</p>
      {children && <p className="empty-body">{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}
