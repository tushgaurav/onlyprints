'use client'

// Arrow keys (and j/k) move focus between the .row-link of each table row.
// No animation: keyboard navigation happens hundreds of times a day.
export default function TableNav({ children }) {
  function onKeyDown(event) {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    const step = { ArrowDown: 1, j: 1, ArrowUp: -1, k: -1 }[event.key]
    if (!step) return
    const links = [...event.currentTarget.querySelectorAll('tbody .row-link')]
    const index = links.indexOf(document.activeElement)
    if (index === -1) return
    const next = links[index + step]
    if (next) {
      event.preventDefault()
      next.focus()
      next.closest('tr')?.scrollIntoView({ block: 'nearest' })
    }
  }
  return (
    <div className="table-wrap" onKeyDown={onKeyDown}>
      {children}
    </div>
  )
}
