'use client'
import { useEffect, useId, useRef, useState } from 'react'

// Behaviour shared by the sidebar's two menus (switcher and account). Opens from
// its trigger and focuses the first item; arrow keys, Home and End move between
// items; Escape or a click outside closes it, Escape returning focus to the trigger.
// A row of choices (role="group" of menuitemradio buttons) is one stop going up
// and down, landing on the choice that's on; Left and Right move along it.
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
    const items = [...root.current.querySelectorAll('[role^="menuitem"]:not(:disabled)')]
    const active = document.activeElement
    const row = active?.closest('[role="group"]')
    if (row && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const choices = items.filter((item) => row.contains(item))
      const step = event.key === 'ArrowRight' ? 1 : -1
      event.preventDefault()
      choices[(choices.indexOf(active) + step + choices.length) % choices.length].focus()
      return
    }
    const stopOf = (item) => item.closest('[role="group"]') ?? item
    const stops = [...new Set(items.map(stopOf))]
    const i = stops.indexOf(active && stopOf(active))
    const stop = {
      ArrowDown: stops[(i + 1) % stops.length],
      ArrowUp: stops[(i - 1 + stops.length) % stops.length],
      Home: stops[0],
      End: stops.at(-1),
    }[event.key]
    if (!stop) return
    event.preventDefault()
    const target = stop.matches('[role="group"]')
      ? (stop.querySelector('[aria-checked="true"]') ?? stop.querySelector('[role^="menuitem"]'))
      : stop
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
