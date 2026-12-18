'use client'
import { useEffect, useRef, useState } from 'react'
import Button from './Button'
import Icon from './Icon'

// The form's values as one comparable string, to tell whether anything changed.
function snapshot(dialog) {
  const form = dialog?.querySelector('form')
  if (!form) return null
  return JSON.stringify([...new FormData(form)].map(([k, v]) => [k, typeof v === 'string' ? v : v.name]))
}

// Side sheet for editing one record, over the list it belongs to.
// A native modal <dialog>: focus is trapped, the page behind is inert, and focus
// returns to the row that opened it. Slides in from the right; Escape closes it
// instantly (keyboard actions aren't animated), the close button and the
// backdrop close it with a short slide out.
//
// <Drawer open={open} onClose={() => setOpen(false)} title="Edit PLA">…</Drawer>
// Keep the children mounted while closing so the slide-out shows the same content.
// Put data-autofocus on the field that should take focus when it opens.
// Dismissing it (Escape, backdrop, close button) after a field has changed asks
// before discarding; closing it from code (onClose after a save) never asks.
export default function Drawer({ open, onClose, title, meta, children }) {
  const ref = useRef(null)
  const baseline = useRef(null)
  const keepRef = useRef(null)
  const [confirming, setConfirming] = useState(false)

  function dismiss() {
    const dialog = ref.current
    if (baseline.current != null && snapshot(dialog) !== baseline.current) {
      setConfirming(true)
      requestAnimationFrame(() => keepRef.current?.focus())
      return
    }
    onClose()
  }
  function keepEditing() {
    setConfirming(false)
    ref.current?.querySelector('form [name]')?.focus()
  }

  // A new record or row starts a new baseline.
  useEffect(() => {
    if (!open) return
    setConfirming(false)
    baseline.current = snapshot(ref.current)
  }, [open, title])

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
        // Escape: close at once, no animation. While asking, Escape keeps editing.
        event.preventDefault()
        if (confirming) return keepEditing()
        const dialog = event.currentTarget
        if (baseline.current != null && snapshot(dialog) !== baseline.current) return dismiss()
        dialog.close()
        onClose()
      }}
      onClick={(event) => {
        // Clicks on the backdrop land on the dialog element itself.
        if (event.target !== event.currentTarget) return
        const r = event.currentTarget.getBoundingClientRect()
        const inside = event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom
        if (!inside) dismiss()
      }}
    >
      <div className="drawer-head">
        <div>
          <h2 id="drawer-title" className="drawer-title">
            {title}
          </h2>
          {meta && <p className="drawer-meta">{meta}</p>}
        </div>
        <button type="button" className="drawer-close" aria-label="Close" onClick={dismiss}>
          <Icon name="close" />
        </button>
      </div>
      {confirming && (
        <div className="drawer-discard" role="alertdialog" aria-labelledby="drawer-discard-text">
          <p id="drawer-discard-text">Discard your unsaved changes?</p>
          <div>
            <Button type="button" size="sm" variant="ghost" ref={keepRef} onClick={keepEditing}>
              Keep Editing
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => {
                setConfirming(false)
                onClose()
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}
      {children}
    </dialog>
  )
}
