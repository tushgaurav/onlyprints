'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Icon from './Icon'

// Live search that writes ?q= to the URL (debounced) and resets paging.
// "/" focuses it from anywhere on the page; Escape clears it.
// Wrapped in a GET form, so Enter still works before hydration.
export default function SearchField({ placeholder = 'Search', label = 'Search', param = 'q' }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [value, setValue] = useState(params.get(param) ?? '')
  const [pending, startTransition] = useTransition()
  const input = useRef(null)
  const timer = useRef(null)

  useEffect(() => {
    function onKey(event) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const el = document.activeElement
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      event.preventDefault()
      input.current?.focus()
      input.current?.select()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  function navigate(next) {
    const query = new URLSearchParams(params)
    if (next.trim()) query.set(param, next.trim())
    else query.delete(param)
    query.delete('page')
    const href = pathname + (query.size ? '?' + query : '')
    startTransition(() => router.replace(href, { scroll: false }))
  }

  function onChange(event) {
    const next = event.target.value
    setValue(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => navigate(next), 220)
  }

  return (
    <form
      className="search"
      role="search"
      action={pathname}
      onSubmit={(event) => {
        event.preventDefault()
        clearTimeout(timer.current)
        navigate(value)
      }}
    >
      {[...params].map(([k, v]) =>
        k === param || k === 'page' ? null : <input key={k} type="hidden" name={k} value={v} />,
      )}
      <Icon name="search" />
      <input
        ref={input}
        name={param}
        type="search"
        value={value}
        onChange={onChange}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault()
            setValue('')
            clearTimeout(timer.current)
            navigate('')
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        spellCheck={false}
      />
      <span className="search-end">
        {pending ? (
          <span className="spinner is-on" aria-hidden="true" />
        ) : value ? (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear Search"
            onClick={() => {
              setValue('')
              clearTimeout(timer.current)
              navigate('')
              input.current?.focus()
            }}
          >
            <Icon name="close" size={14} />
          </button>
        ) : (
          <kbd aria-hidden="true">/</kbd>
        )}
      </span>
    </form>
  )
}
