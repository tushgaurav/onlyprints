'use client'
import { useEffect } from 'react'

// Renders templates for the page that embeds it (app/admin/emails/renderer.js):
//
//   in   { id, source, names }   the template as pasted, and who to render it for
//   out  { ready: true }         once it can take work
//        { id, ok: true, subject, emails }   one HTML string per name
//        { id, ok: false, error }            in words the admin can act on
export default function Sandbox({ env }) {
  useEffect(() => {
    // Read by emails/_components/Layout.js when it loads, so set it first.
    globalThis.emailEnv = env
    const loaded = import('./render')
    async function onMessage(event) {
      if (event.source !== window.parent || typeof event.data?.source !== 'string') return
      const { id, source, names } = event.data
      const { renderTemplate } = await loaded
      window.parent.postMessage({ id, ...(await renderTemplate(source, names)) }, '*')
    }
    window.addEventListener('message', onMessage)
    loaded.then(() => window.parent.postMessage({ ready: true }, '*'))
    return () => window.removeEventListener('message', onMessage)
  }, [env])
  return null
}
