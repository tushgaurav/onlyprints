import { statusLabel } from '@/lib/status'

// The status vocabulary as label-shaped tags. Colors: see docs/admin-design.md.
// kind 'project' swaps in the project words ("Request Received", "Quote Accepted").
export default function StatusTag({ status, kind, size }) {
  return (
    <span className={`tag status-tag is-${status}${size === 'lg' ? ' tag-lg' : ''}`}>
      <span className="tag-dot" aria-hidden="true" />
      {statusLabel(status, kind)}
    </span>
  )
}
