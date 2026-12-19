'use client'
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import Icon from '../ui/Icon'
import { MOBILE_QUERY, SIDEBAR_COOKIE, SIDEBAR_ID, THEME_COOKIE } from './state'

// The workshop shell: a sidebar that collapses to icons on desktop and becomes
// an off-canvas sheet below 900px.
//
// <SidebarProvider defaultCollapsed>      the .admin root; owns the state
//   <Sidebar>…</Sidebar>                  the <aside>, its rail and the mobile backdrop
//   <SidebarInset>                        the white sheet beside it
//     <SidebarTrigger />                  collapses (desktop) or opens (mobile)
//
// ⌘B / Ctrl+B toggles it from anywhere. The collapsed state is kept in a cookie
// the layout reads, so a reload paints at the right width.
//
// The root also carries the color theme (data-theme: light, dark or system),
// starting from defaultTheme, kept in a cookie the same way and changed from
// the account menu (NavUser.js). The colors are the light-dark() pairs in
// ui/ui.css.

const SidebarContext = createContext(null)
export const useSidebar = () => use(SidebarContext)

const ThemeContext = createContext(null)
// const { theme, setTheme } = useTheme()
export const useTheme = () => use(ThemeContext)

const remember = (name, value) => {
  document.cookie = `${name}=${value}; path=/admin; max-age=31536000; samesite=lax`
}

function subscribe(onChange) {
  const query = window.matchMedia(MOBILE_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const isMobileNow = () => window.matchMedia(MOBILE_QUERY).matches
// The server renders the desktop markup; the sheet is closed either way, so
// switching after hydration changes nothing on screen.
const useIsMobile = () => useSyncExternalStore(subscribe, isMobileNow, () => false)

// Keyboard actions aren't animated: drop transitions for the frame that changes.
// A theme change does the same for the whole page (scope 'all').
function withoutTransitions(element, scope = '') {
  if (!element) return
  element.dataset.instant = scope
  requestAnimationFrame(() => requestAnimationFrame(() => delete element.dataset.instant))
}

export function SidebarProvider({ defaultCollapsed = false, defaultTheme = 'system', children }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const [theme, setThemeState] = useState(defaultTheme)
  const [mobileOpen, setMobileOpen] = useState(false)
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const root = useRef(null)
  const triggerRef = useRef(null)
  const restoreFocus = useRef(false)

  // Leaving the mobile layout or changing page closes the sheet.
  const [seen, setSeen] = useState({ isMobile, pathname })
  if (seen.isMobile !== isMobile || seen.pathname !== pathname) {
    setSeen({ isMobile, pathname })
    setMobileOpen(false)
  }
  const sheetOpen = isMobile && mobileOpen

  const toggle = useCallback(
    ({ instant = false } = {}) => {
      if (isMobileNow()) {
        setMobileOpen((open) => !open)
        return
      }
      if (instant) withoutTransitions(root.current)
      const next = !collapsed
      setCollapsed(next)
      remember(SIDEBAR_COOKIE, next ? 'collapsed' : 'expanded')
    },
    [collapsed],
  )

  const setTheme = useCallback((next) => {
    withoutTransitions(root.current, 'all')
    setThemeState(next)
    remember(THEME_COOKIE, next)
  }, [])
  const themeValue = useMemo(() => ({ theme, setTheme }), [theme, setTheme])

  // Closing from the sheet (Escape, backdrop, close button) hands focus back to
  // the trigger; following a link doesn't, the new page takes it.
  const closeSheet = useCallback(({ returnFocus = true } = {}) => {
    restoreFocus.current = returnFocus
    setMobileOpen(false)
  }, [])

  useEffect(() => {
    function onKey(event) {
      if (event.key?.toLowerCase() !== 'b' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
      event.preventDefault()
      toggle({ instant: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  useEffect(() => {
    if (sheetOpen) {
      const side = document.getElementById(SIDEBAR_ID)
      const target = side?.querySelector('.nav [aria-current]') ?? side?.querySelector('a[href], button')
      target?.focus()
      const html = document.documentElement
      const overflow = html.style.overflow
      html.style.overflow = 'hidden'
      return () => {
        html.style.overflow = overflow
      }
    }
    if (restoreFocus.current) {
      restoreFocus.current = false
      triggerRef.current?.focus()
    }
  }, [sheetOpen])

  const value = useMemo(
    () => ({ collapsed, isMobile, sheetOpen, toggle, closeSheet, triggerRef }),
    [collapsed, isMobile, sheetOpen, toggle, closeSheet],
  )

  return (
    <SidebarContext value={value}>
      <ThemeContext value={themeValue}>
        <div
          ref={root}
          className="admin"
          data-theme={theme}
          data-sidebar={collapsed ? 'collapsed' : 'expanded'}
          data-sheet={sheetOpen ? 'open' : undefined}
        >
          {children}
        </div>
      </ThemeContext>
    </SidebarContext>
  )
}

export function Sidebar({ children }) {
  const { isMobile, sheetOpen, toggle, closeSheet } = useSidebar()

  function onClick(event) {
    if (isMobile && event.target.closest('a[href]')) closeSheet({ returnFocus: false })
  }
  function onKeyDown(event) {
    if (sheetOpen && event.key === 'Escape') {
      event.preventDefault()
      closeSheet()
    }
  }

  return (
    <>
      <aside id={SIDEBAR_ID} className="side" aria-label="Workshop" onClick={onClick} onKeyDown={onKeyDown}>
        {children}
        <button type="button" className="side-rail" tabIndex={-1} title="Toggle Sidebar" onClick={() => toggle()}>
          <span className="visually-hidden">Toggle Sidebar</span>
        </button>
      </aside>
      <div className="side-backdrop" aria-hidden="true" onClick={() => closeSheet()} />
    </>
  )
}

// Only shown in the mobile sheet, where the trigger sits behind it.
export function SidebarClose() {
  const { closeSheet } = useSidebar()
  return (
    <button type="button" className="side-close" onClick={() => closeSheet()}>
      <Icon name="close" />
      <span className="visually-hidden">Close Navigation</span>
    </button>
  )
}

export function SidebarTrigger() {
  const { collapsed, isMobile, sheetOpen, toggle, triggerRef } = useSidebar()
  return (
    <button
      ref={triggerRef}
      type="button"
      className="side-trigger"
      aria-controls={SIDEBAR_ID}
      aria-expanded={isMobile ? sheetOpen : !collapsed}
      aria-keyshortcuts="Meta+B Control+B"
      onClick={() => toggle()}
    >
      <Icon name="sidebar" />
      <span className="visually-hidden">{isMobile ? 'Open Navigation' : 'Toggle Sidebar'}</span>
    </button>
  )
}

// The page's white sheet. Inert while the mobile sheet covers it, so focus and
// screen readers stay in the navigation.
export function SidebarInset({ children }) {
  const { sheetOpen } = useSidebar()
  return (
    <div className="inset" inert={sheetOpen}>
      {children}
    </div>
  )
}
