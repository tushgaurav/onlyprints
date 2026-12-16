// toast('Marked shipped') / toast.error('Couldn’t save') from any client component.
// <Toaster /> (mounted once in app/admin/layout.js) renders them.
let toasts = []
let nextId = 1
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn())

function push(message, { tone = 'success', description, duration } = {}) {
  const id = nextId++
  toasts = [...toasts, { id, message, tone, description, duration: duration ?? (tone === 'error' ? 7000 : 4000) }].slice(-4)
  emit()
  return id
}

export function toast(message, options) {
  return push(message, options)
}
toast.success = (message, options) => push(message, { ...options, tone: 'success' })
toast.error = (message, options) => push(message, { ...options, tone: 'error' })
toast.dismiss = (id) => {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

const none = []

export const toastStore = {
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  get: () => toasts,
  empty: () => none,
}
