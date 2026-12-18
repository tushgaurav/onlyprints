'use client'
import { useEffect, useId, useRef, useState } from 'react'

// Behaviour shared by the sidebar's two menus (switcher and account). Opens from
// its trigger and focuses the first item; arrow keys, Home and End move between
// items; Escape or a click outside closes it, Escape returning focus to the trigger.
//
// const menu = useMenu()
// <div ref={menu.root} onKeyDown={menu.onKeyDown}>
//   <button ref={menu.trigger} aria-expanded={menu.open} aria-controls={menu.id} onClick={menu.toggle}>
//   <div id={menu.id} role="menu" hidden={!menu.open}>…[role="menuitem"]…</div>
export default function useMenu() {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e) => !root.current?.contains(e.target) && setOpen(false)
    // Fallback for when focus has left the menu (a click on its heading).
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    root.current?.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function onKeyDown(event) {
    if (!open) return
    if (event.key === 'Escape') {
      // Stop here so the mobile sheet around the menu stays open.
      event.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    const items = [...root.current.querySelectorAll('[role="menuitem"]:not(:disabled)')]
    const i = items.indexOf(document.activeElement)
    const target = {
      ArrowDown: items[(i + 1) % items.length],
      ArrowUp: items[(i - 1 + items.length) % items.length],
      Home: items[0],
      End: items.at(-1),
    }[event.key]
    if (!target) return
    event.preventDefault()
    target.focus()
  }

  return {
    open,
    id,
    root,
    trigger,
    onKeyDown,
    toggle: () => setOpen((v) => !v),
    close: () => setOpen(false),
  }
}
