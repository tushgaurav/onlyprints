// Renders a pasted template in the sandbox (app/email-sandbox), from any client
// component:
//
//   const result = await renderTemplate(source, ['Ananya Rao'])
//   // { ok: true, subject, emails: [html] } | { ok: false, error }
//
// One hidden frame is opened on first use and kept. If it never answers, it is
// thrown away and the next render opens a new one.

const OPENING = 40_000
const RENDERING = 15_000

let sandbox = null
let nextId = 1

function open() {
  const frame = document.createElement('iframe')
  // `next dev` refuses its scripts to a frame with no origin (next.config.mjs).
  const dev = process.env.NODE_ENV === 'development'
  frame.setAttribute('sandbox', dev ? 'allow-scripts allow-same-origin' : 'allow-scripts')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.title = 'Email template renderer'
  frame.style.display = 'none'
  frame.src = '/email-sandbox'
  const waiting = new Map()
  let markReady
  const ready = new Promise((resolve) => (markReady = resolve))
  // It has no origin to check, so a message is known by the window it came from.
  function onMessage(event) {
    if (event.source !== frame.contentWindow) return
    if (event.data?.ready) return markReady(true)
    waiting.get(event.data?.id)?.(event.data)
    waiting.delete(event.data?.id)
  }
  window.addEventListener('message', onMessage)
  document.body.append(frame)
  return {
    ready,
    ask(message) {
      return new Promise((resolve) => {
        waiting.set(message.id, resolve)
        frame.contentWindow.postMessage(message, '*')
      })
    },
    close() {
      window.removeEventListener('message', onMessage)
      frame.remove()
    },
  }
}

const within = (promise, time) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(resolve, time, null))])

function giveUp(box, error) {
  box.close()
  if (sandbox === box) sandbox = null
  return { ok: false, error }
}

export async function renderTemplate(source, names) {
  const box = (sandbox ??= open())
  if (!(await within(box.ready, OPENING)))
    return giveUp(box, 'The template renderer didn’t load. Check your connection, then reload the page.')
  const result = await within(box.ask({ id: nextId++, source, names }), RENDERING + names.length * 50)
  return result ?? giveUp(box, 'The template took too long to render.')
}
