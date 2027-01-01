'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Button from '../../ui/Button'
import EmptyState from '../../ui/EmptyState'
import Field from '../../ui/Field'
import Section from '../../ui/Section'
import { Select, TextInput, Textarea } from '../../ui/inputs'
import { count, formatShortDay } from '../../ui/format'
import { toast } from '../../ui/toast'
import EmailFrame from '../EmailFrame'
import { previewBuiltInAction } from '../actions'
import { renderTemplate } from '../renderer'
import { attempt, prepareBuiltIn, prepareMailing, sendAll } from '../sending'
import { people } from '../words'

// Write an email: pick a built-in template or paste one, check the preview,
// choose who gets it, send yourself a test, send it.
//
// audience: everyone with an address (listAudience in lib/mailings.js).
// builtIns: [{ id, name, subject }] rendered on the server.
// initial: { builtInId, template, subject } to start from; a null subject
//   follows the template's own, if it has one. An empty builtInId pastes.
// testTo: where a test goes unless the admin types another address.
export default function Composer({ audience, max, builtIns, initial, testTo }) {
  const router = useRouter()
  const [builtInId, setBuiltInId] = useState(initial.builtInId)
  const [template, setTemplate] = useState(initial.template)
  const [typedSubject, setSubject] = useState(initial.subject)
  const [chosen, setChosen] = useState(() => new Set())
  const [previewEmail, setPreviewEmail] = useState(audience[0]?.email ?? '')
  const [testAddress, setTestAddress] = useState(testTo)
  const [errors, setErrors] = useState({})
  const [confirming, setConfirming] = useState(false)
  // What is running: { test, done, total }. Null when idle.
  const [job, setJob] = useState(null)

  const previewName = audience.find((person) => person.email === previewEmail)?.name || 'Ananya Rao'
  const builtIn = builtIns.find((item) => item.id === builtInId)
  const pasted = usePreview(builtIn ? '' : template, previewName)
  const readyMade = useBuiltInPreview(builtIn?.id, previewName)
  const preview = builtIn ? readyMade : pasted
  const subject = typedSubject ?? preview.subject ?? builtIn?.subject ?? ''
  const selected = audience.filter((person) => chosen.has(person.email))
  const templateError = errors.template || preview.error

  // Leaving while emails go out stops the rest, so the browser asks first.
  useEffect(() => {
    if (!job) return
    const ask = (event) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [job])

  const clear = (...fields) =>
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([k]) => !fields.includes(k))))

  // What's missing before anything can be sent. Returns true when it's ready.
  function check({ test }) {
    const found = {}
    if (builtIn) {
      if (preview.error) found.template = preview.error
      else if (!preview.html) found.template = 'Wait for the preview, then try again.'
    } else if (!template.trim()) found.template = 'Paste a template.'
    else if (preview.error) found.template = preview.error
    if (!subject.trim()) found.subject = 'Write a subject.'
    if (test && !testAddress.trim()) found.test = 'Enter an email address.'
    if (!test && !selected.length) found.people = 'Choose who to send it to.'
    if (!test && selected.length > max) found.people = `One email can go to up to ${people(max)}.`
    setErrors(found)
    return !Object.keys(found).length
  }

  async function deliver({ test }) {
    const list = test ? [{ email: testAddress.trim(), name: previewName }] : selected
    setConfirming(false)
    setJob({ test, done: 0, total: list.length })
    const saved = builtIn
      ? await prepareBuiltIn({
          templateId: builtIn.id,
          subject,
          emails: list.map((person) => person.email),
          test,
          name: previewName,
        })
      : await prepareMailing({ subject, template, people: list, test })
    if (!saved.ok) {
      setJob(null)
      setErrors(saved.fieldErrors ?? {})
      return void toast.error(test ? 'Couldn’t send the test' : 'Nothing was sent', { description: saved.error })
    }
    const result = await sendAll(saved.id, (counts) => setJob({ test, done: counts.total - counts.queued, total: counts.total }))
    setJob(null)
    const href = `/admin/emails/${saved.id}`
    if (!result.ok) {
      toast.error('Sending stopped', { description: `${result.error} The log shows who still needs it.` })
      return router.push(href)
    }
    const { sent, failed, logged } = result.counts
    if (failed) {
      toast.error(test ? 'Couldn’t send the test' : `${people(failed)} didn’t get it`, {
        description: 'The log says why.',
      })
      return router.push(href)
    }
    if (logged) toast('Email not sent', { description: 'SES isn’t set up here, so it went to the server log.' })
    else toast(test ? 'Test sent' : 'Email sent', { description: `To ${test ? testAddress.trim() : people(sent)}.` })
    if (!test) router.push(href)
  }

  return (
    <div className="mail-grid">
      <div className="mail-form">
        <Section id="template" title="Template">
          <Field label="Which email">
            <Select
              value={builtInId}
              disabled={Boolean(job)}
              onChange={(event) => {
                setBuiltInId(event.target.value)
                setSubject(null)
                setConfirming(false)
                clear('template', 'subject')
              }}
            >
              {builtIns.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
              <option value="">Paste a template</option>
            </Select>
          </Field>
          {builtIn ? (
            <p className="form-aside">
              This greeting is already on the site. Each person is greeted by first name.
            </p>
          ) : (
            <Field
              label="React Email template"
              hint={
                <>
                  A component with a default export. It gets <code>name</code>, the person’s full name, and can import from{' '}
                  <code>react-email</code> and <code>./_components/Layout</code>.
                </>
              }
              error={templateError}
            >
              <Textarea
                className="mail-code"
                rows={16}
                value={template}
                onChange={(event) => {
                  setTemplate(event.target.value)
                  clear('template')
                }}
                disabled={Boolean(job)}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="none"
                placeholder="import { Layout, Paragraph, Title } from './_components/Layout'"
              />
            </Field>
          )}
          {builtIn && templateError && <p className="field-err">{templateError}</p>}
          <Field label="Subject" error={subject.trim() ? undefined : errors.subject}>
            <TextInput
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value)
                clear('subject')
              }}
              disabled={Boolean(job)}
              maxLength={150}
              autoComplete="off"
            />
          </Field>
        </Section>

        <Recipients
          audience={audience}
          chosen={chosen}
          disabled={Boolean(job)}
          error={errors.people}
          onChange={(next) => {
            setChosen(next)
            setConfirming(false)
            clear('people')
          }}
        />

        <Section id="send" title="Send">
          <form
            className="recipient-add"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              if (check({ test: true })) deliver({ test: true })
            }}
          >
            <Field label="Send a test to" error={errors.test}>
              <TextInput
                type="email"
                value={testAddress}
                onChange={(event) => {
                  setTestAddress(event.target.value)
                  clear('test')
                }}
                disabled={Boolean(job)}
                maxLength={254}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
            </Field>
            <Button pending={job?.test} disabled={Boolean(job)}>
              Send Test
            </Button>
          </form>

          {confirming && !job ? (
            <Confirm
              subject={subject}
              selected={selected}
              onCancel={() => setConfirming(false)}
              onConfirm={() => deliver({ test: false })}
            />
          ) : (
            <div className="mail-send">
              <Button
                type="button"
                variant="primary"
                pending={Boolean(job && !job.test)}
                disabled={Boolean(job)}
                onClick={() => check({ test: false }) && setConfirming(true)}
              >
                {selected.length ? `Send to ${people(selected.length)}` : 'Send Email'}
              </Button>
              <p className="form-aside" role="status">
                {job && !job.test && `Sent ${job.done} of ${job.total}. Keep this page open.`}
              </p>
            </div>
          )}
        </Section>
      </div>

      <Preview preview={preview} audience={audience} value={previewEmail} onChange={setPreviewEmail} />
    </div>
  )
}

// The last thing before it goes out: what, and to whom.
function Confirm({ subject, selected, onCancel, onConfirm }) {
  const ref = useRef(null)
  useEffect(() => ref.current?.focus(), [])
  const shown = selected.slice(0, 12)
  const more = selected.length - shown.length
  return (
    <div className="pane mail-confirm" role="group" aria-labelledby="confirm-title" tabIndex={-1} ref={ref}>
      <p id="confirm-title" className="mail-confirm-title">
        Send “{subject.trim()}” to {people(selected.length)}?
      </p>
      <p className="form-aside">
        {shown.map((person) => person.name || person.email).join(', ')}
        {more > 0 && ` and ${more} more`}. This can’t be undone.
      </p>
      <div className="form-buttons">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="primary" onClick={onConfirm}>
          Send Now
        </Button>
      </div>
    </div>
  )
}

function Recipients({ audience, chosen, onChange, error, disabled }) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const shown = term
    ? audience.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(term))
    : audience
  // The shop's own accounts are never picked in bulk, only one at a time.
  const customers = shown.filter((person) => !person.admin)

  function toggle(email) {
    const next = new Set(chosen)
    if (!next.delete(email)) next.add(email)
    onChange(next)
  }

  return (
    <Section
      id="recipients"
      title="Recipients"
      description="Everyone with an account, and everyone who ordered as a guest."
      action={<span className="mail-count">{chosen.size} selected</span>}
    >
      {audience.length ? (
        <fieldset className="mail-people" disabled={disabled} aria-describedby={error ? 'people-error' : undefined}>
          <legend className="visually-hidden">Recipients</legend>
          <div className="mail-people-bar">
            <TextInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name or email"
              aria-label="Filter recipients"
              autoComplete="off"
              spellCheck={false}
            />
            <Button
              type="button"
              size="sm"
              disabled={!customers.length}
              onClick={() => onChange(new Set([...chosen, ...customers.map((person) => person.email)]))}
            >
              {term ? 'Select These' : 'Select All Customers'}
            </Button>
            <Button type="button" size="sm" variant="ghost" disabled={!chosen.size} onClick={() => onChange(new Set())}>
              Clear
            </Button>
          </div>
          <ul className="mail-people-list" data-error={error ? '' : undefined}>
            {shown.map((person) => (
              <li key={person.email}>
                <label className="mail-person">
                  <input type="checkbox" checked={chosen.has(person.email)} onChange={() => toggle(person.email)} />
                  <span className="mail-person-who">
                    <span className="mail-person-name">{person.name || person.email}</span>
                    <span className="cell-sub">{person.email}</span>
                  </span>
                  <span className="mail-person-about">
                    {person.admin ? 'Admin' : person.account ? 'Account' : 'Guest'}
                    <span className="cell-sub">
                      {person.orders
                        ? `${count(person.orders, 'order')}, last ${formatShortDay(person.lastOrderAt)}`
                        : 'No orders'}
                    </span>
                  </span>
                </label>
              </li>
            ))}
            {!shown.length && <li className="mail-people-none">Nobody matches “{query.trim()}”.</li>}
          </ul>
          {error && (
            <p className="field-err" id="people-error">
              {error}
            </p>
          )}
        </fieldset>
      ) : (
        <EmptyState compact title="No Customers Yet">
          People appear here once they open an account or place an order.
        </EmptyState>
      )}
    </Section>
  )
}

// Gmail stops showing an email after this much HTML.
const GMAIL_LIMIT = 102 * 1024

function Preview({ preview, audience, value, onChange }) {
  const [phone, setPhone] = useState(false)
  const size = preview.html ? new Blob([preview.html]).size : 0
  return (
    <Section
      id="preview"
      className="mail-preview"
      title="Preview"
      action={
        <fieldset className="segmented">
          <legend className="visually-hidden">Preview width</legend>
          {['Desktop', 'Phone'].map((label) => (
            <label key={label}>
              <input
                type="radio"
                name="preview-width"
                checked={phone === (label === 'Phone')}
                onChange={() => setPhone(label === 'Phone')}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
      }
    >
      {audience.length > 0 && (
        <Field label="Show it as sent to">
          <Select value={value} onChange={(event) => onChange(event.target.value)}>
            {audience.map((person) => (
              <option key={person.email} value={person.email}>
                {person.name || person.email}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {size > GMAIL_LIMIT && (
        <p className="field-err">
          This email is {Math.round(size / 1024)} KB. Gmail cuts emails off at 102 KB, so shorten it if you can.
        </p>
      )}
      {preview.html ? (
        <EmailFrame html={preview.html} title="Email preview" phone={phone} />
      ) : (
        <div className="mail-frame mail-frame-empty">
          <p>{preview.pending ? 'Rendering…' : preview.error ? 'Fix the template to see it here.' : 'Choose a template to see it here.'}</p>
        </div>
      )}
    </Section>
  )
}

// Renders the template shortly after the admin stops typing.
// → { html, subject, error, pending }. While a change doesn't compile, html
// stays at the last version that did.
function usePreview(template, name) {
  const [state, setState] = useState({ html: '', subject: '', error: null, pending: Boolean(template) })
  useEffect(() => {
    let stale = false
    const timer = setTimeout(async () => {
      if (!template.trim()) return setState({ html: '', subject: '', error: null, pending: false })
      setState((current) => ({ ...current, pending: true }))
      const result = await renderTemplate(template, [name])
      if (stale) return
      setState((current) =>
        result.ok
          ? { html: result.emails[0], subject: result.subject, error: null, pending: false }
          : { ...current, error: result.error, pending: false },
      )
    }, 300)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [template, name])
  return state
}

function useBuiltInPreview(id, name) {
  const [state, setState] = useState({ html: '', subject: '', error: null, pending: Boolean(id) })
  useEffect(() => {
    let stale = false
    if (!id) return setState({ html: '', subject: '', error: null, pending: false })
    setState((current) => ({ ...current, pending: true }))
    attempt(previewBuiltInAction, { templateId: id, name }).then((result) => {
      if (stale) return
      setState(
        result.ok
          ? { html: result.html, subject: result.subject, error: null, pending: false }
          : { html: '', subject: '', error: result.error, pending: false },
      )
    })
    return () => {
      stale = true
    }
  }, [id, name])
  return state
}
