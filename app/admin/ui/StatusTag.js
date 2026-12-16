import { statusLabels } from '@/lib/status'

// The status vocabulary as label-shaped tags. Colors: see docs/admin-design.md.
export default function StatusTag({ status, size }) {
  return (
    <span className={`tag status-tag is-${status}${size === 'lg' ? ' tag-lg' : ''}`}>
      <span className="tag-dot" aria-hidden="true" />
      {statusLabels[status] || status}
    </span>
  )
}
