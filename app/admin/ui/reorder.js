'use client'
import { startTransition, useOptimistic } from 'react'
import Icon from './Icon'
import { toast } from './toast'

// Up and down arrows that change the order of a list's rows (the catalog's
// tabs, the products).

// Rows move the moment the arrow is pressed (useOptimistic); the server's order
// replaces it when the action returns. Focus stays on the arrow that was pressed.
// action: a server action given (previous, formData) with kind, id and
// direction ('up' or 'down'), answering { ok } or { ok: false, error }.
export function useReorder(kind, rows, action) {
  const [shown, move] = useOptimistic(rows, (list, { id, direction }) => {
    const from = list.findIndex((r) => r.id === id)
    const to = from + (direction === 'up' ? -1 : 1)
    if (from < 0 || to < 0 || to >= list.length) return list
    const next = [...list]
    ;[next[from], next[to]] = [next[to], next[from]]
    return next
  })
  function reorder(id, direction) {
    startTransition(async () => {
      move({ id, direction })
      const data = new FormData()
      data.set('kind', kind)
      data.set('id', id)
      data.set('direction', direction)
      let result
      try {
        result = await action({}, data)
      } catch {
        result = { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' }
      }
      if (!result.ok) toast.error('Couldn’t change the order', { description: result.error })
    })
    requestAnimationFrame(() => {
      const button =
        document.querySelector(`[data-move="${kind}-${id}-${direction}"]:not(:disabled)`) ||
        document.querySelector(`[data-move^="${kind}-${id}-"]:not(:disabled)`)
      button?.focus()
    })
  }
  return [shown, reorder]
}

export function MoveButtons({ kind, row, index, total, reorder, label }) {
  return (
    <span className="move above-row">
      <button
        type="button"
        className="move-btn"
        data-move={`${kind}-${row.id}-up`}
        disabled={index === 0}
        aria-label={`Move ${label} Up`}
        onClick={() => reorder(row.id, 'up')}
      >
        <Icon name="up" />
      </button>
      <button
        type="button"
        className="move-btn"
        data-move={`${kind}-${row.id}-down`}
        disabled={index === total - 1}
        aria-label={`Move ${label} Down`}
        onClick={() => reorder(row.id, 'down')}
      >
        <Icon name="down" />
      </button>
    </span>
  )
}
