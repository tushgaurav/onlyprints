import * as React from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import * as ReactEmail from 'react-email'
import { parse } from 'acorn'
import { transform } from 'sucrase'
import * as Layout from '@/emails/_components/Layout'
import * as Order from '@/emails/_components/Order'

// Compiles a pasted React Email template and renders it once per name. Only
// ever loaded inside the sandbox (page.js).

// What a template can import. The shop's own pieces are matched by file name,
// so a template copied out of emails/ works with its imports as they are.
const packages = {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  'react-email': ReactEmail,
  '@react-email/components': ReactEmail, // the package's name before v6
  '@react-email/render': ReactEmail,
}
const shared = { Layout, Order }

// As the compiled code expects a module: a plain object marked as ES.
const asModule = (ns) => ({ ...ns, default: ns.default ?? ns, __esModule: true })

function load(name) {
  if (Object.hasOwn(packages, name)) return asModule(packages[name])
  const file = name.match(/(?:^|\/)_components\/(\w+)(?:\.js)?$/)?.[1]
  if (file && Object.hasOwn(shared, file)) return asModule(shared[file])
  throw new Error(
    `The template imports “${name}”, which isn’t available here. It can use react, react-email, and ./_components/Layout or ./_components/Order.`,
  )
}

// A loop that never ends would hang the frame's process, and removing the frame
// doesn't free it: no template would render again until the browser restarts. So
// every loop in the template checks the clock on each turn.
const LIMIT = 5000
const ENDLESS = 'The template has a loop that never ends.'
let deadline = 0
const checkLoop = () => {
  if (performance.now() > deadline) throw new Error(ENDLESS)
}

function guardLoops(code) {
  const inserts = []
  const visit = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(visit)
    if (/^(?:While|DoWhile|For|ForIn|ForOf)Statement$/.test(node.type)) {
      const { start, end } = node.body
      inserts.push([start, '{checkLoop();'], [end, '}'])
    }
    for (const value of Object.values(node)) visit(value)
  }
  visit(parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true }).body)
  // From the last to the first, so the earlier positions stay right. Where one
  // loop ends inside another at the same place, either order closes both.
  return inserts
    .sort((a, b) => b[0] - a[0])
    .reduce((text, [at, insert]) => text.slice(0, at) + insert + text.slice(at), code)
}

function compile(source) {
  const { code } = transform(source, {
    transforms: ['jsx', 'typescript', 'imports'],
    jsxRuntime: 'automatic',
    production: true,
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', 'checkLoop', guardLoops(code))(load, module, module.exports, checkLoop)
  const Template = module.exports.default
  if (typeof Template !== 'function')
    throw new Error('The template has no default export. Start its component with “export default function”.')
  return Template
}

// A subject the template carries, as the shop's own do (NewYear.subject).
function subjectOf(Template) {
  try {
    const subject = typeof Template.subject === 'function' ? Template.subject({}) : Template.subject
    return typeof subject === 'string' ? subject : ''
  } catch {
    return '' // it needs an order or something else that isn't here
  }
}

// "Error transforming …: Unexpected token (12:5)" → "Line 12: Unexpected token"
function explain(error) {
  const message = String(error?.message || error)
  const at = message.match(/^(?:Error transforming [^:]*: )?([\s\S]*?) \((\d+):\d+\)$/)
  return at ? `Line ${at[2]}: ${at[1]}` : message
}

export async function renderTemplate(source, names) {
  let Template
  deadline = performance.now() + LIMIT
  try {
    Template = compile(source)
  } catch (error) {
    return { ok: false, error: explain(error) }
  }
  try {
    const emails = []
    for (const name of names) {
      deadline = performance.now() + LIMIT
      emails.push(await ReactEmail.render(jsxRuntime.jsx(Template, { name })))
    }
    return { ok: true, subject: subjectOf(Template), emails }
  } catch (error) {
    if (error?.message === ENDLESS) return { ok: false, error: ENDLESS }
    // Most often a template written for an order, or for props it was given elsewhere.
    return { ok: false, error: `The template failed: ${error?.message || error}. It is only given “name”.` }
  }
}
