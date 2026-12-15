'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { toast, toastStore } from './toast'
import Icon from './Icon'

export default function Toaster() {
  const list = useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.empty)
  const [paused, setPaused] = useState(false)
  // Pause timers while the tab is hidden, so nothing expires unseen.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
  return (
    <section
      className="toaster"
      aria-label="Notifications"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <ol aria-live="polite" aria-relevant="additions">
        {list.map((t) => (
          <Toast key={t.id} toast={t} paused={paused} />
        ))}
      </ol>
    </section>
  )
}

function Toast({ toast: t, paused }) {
  const [leaving, setLeaving] = useState(false)
  const remaining = useRef(t.duration)
  useEffect(() => {
    if (paused || leaving) return
    const started = Date.now()
    const timer = setTimeout(() => setLeaving(true), remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current -= Date.now() - started
    }
  }, [paused, leaving])
  useEffect(() => {
    if (!leaving) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => toast.dismiss(t.id), reduce ? 0 : 160)
    return () => clearTimeout(timer)
  }, [leaving, t.id])
  return (
    <li
      className={`toast toast-${t.tone}`}
      data-leaving={leaving || undefined}
      role={t.tone === 'error' ? 'alert' : undefined}
    >
      <span className="toast-icon">
        <Icon name={t.tone === 'error' ? 'alert' : 'check'} />
      </span>
      <div className="toast-text">
        <p className="toast-title">{t.message}</p>
        {t.description && <p className="toast-desc">{t.description}</p>}
      </div>
      <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => setLeaving(true)}>
        <Icon name="close" size={14} />
      </button>
    </li>
  )
}
