'use client'
import { useEffect, useRef } from 'react'
import Icon from './Icon'

// Side sheet for editing one record, over the list it belongs to.
// A native modal <dialog>: focus is trapped, the page behind is inert, and focus
// returns to the row that opened it. Slides in from the right; Escape closes it
// instantly (keyboard actions aren't animated), the close button and the
// backdrop close it with a short slide out.
//
// <Drawer open={open} onClose={() => setOpen(false)} title="Edit PLA">…</Drawer>
// Keep the children mounted while closing so the slide-out shows the same content.
// Put data-autofocus on the field that should take focus when it opens.
export default function Drawer({ open, onClose, title, meta, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open) {
      dialog.removeAttribute('data-closing')
      if (!dialog.open) {
        dialog.showModal()
        // New records start in their first field; edits start on the close button.
        dialog.querySelector('[data-autofocus]')?.focus()
      }
      return
    }
    if (!dialog.open) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    dialog.setAttribute('data-closing', '')
    const timer = setTimeout(() => {
      dialog.close()
      dialog.removeAttribute('data-closing')
    }, reduce ? 120 : 200)
    return () => clearTimeout(timer)
  }, [open])

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="drawer-title"
      onCancel={(event) => {
        // Escape: close at once, no animation.
        event.preventDefault()
        event.currentTarget.close()
        onClose()
      }}
      onClick={(event) => {
        // Clicks on the backdrop land on the dialog element itself.
        if (event.target !== event.currentTarget) return
        const r = event.currentTarget.getBoundingClientRect()
        const inside = event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom
        if (!inside) onClose()
      }}
    >
      <div className="drawer-head">
        <div>
          <h2 id="drawer-title" className="drawer-title">
            {title}
          </h2>
          {meta && <p className="drawer-meta">{meta}</p>}
        </div>
        <button type="button" className="drawer-close" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  )
}
