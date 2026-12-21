'use client'

// The custom project request: design & CAD, prototyping, engineering samples
// or something else (lib/services.js). Service → Details → Contact, then a
// confirmation. Nothing is priced here: the shop reads the brief, calls and
// quotes. Files upload straight to storage when the request is sent, like the
// print flow's models.
// A product's page (/products) opens the same form for that product: it takes
// the service's place, with its own name and list of what to send.
import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Arrow } from '../Interior'
import NavLink from '../NavLink'
import Attachments, { FileThumb, useAttachments } from './Attachments'
import { uploadFiles, UploadError } from './upload'
import { Agreement, Check, Cross, Field, InlineSignIn, OrderPaths, Phone, Progress, confirmLeave } from './shared'
import {
  MAX_PROJECT_LINKS,
  PROJECT_LIMITS,
  RECOMMEND_MATERIAL,
  budgets,
  deliverableOptions,
  describeDetails,
  parseProjectLink,
  productService,
  quantities,
  serviceById,
  services,
  timelines,
  validateProject,
} from '@/lib/services'
import { isViewableImage } from '@/lib/attachment-types'
import { formatPhone, hasErrors, validateContact } from '@/lib/validate'

const steps = ['Service', 'Details', 'Contact']
const productSteps = ['Product', 'Details', 'Contact']
const DRAFT = 'onlyprints:project-draft'
// The material for "none of these": the description says what's needed.
const OTHER_MATERIAL = 'Other, see description'

// Example names, to show how short a project name can be.
const titleExamples = {
  design: 'Replacement knob for a gas stove',
  prototype: 'Handheld sensor enclosure',
  samples: 'Mounting bracket, batch of 50',
  other: 'Display stand for a shop counter',
}

const labelOf = (list, value) => list.find((o) => o.value === value)?.label
const text = (value) => (typeof value === 'string' ? value : '')
const count = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`
// The step that asks for a field, to go back to when it's flagged.
const stepOf = (key) => (key === 'service' ? 0 : key === 'company' || key.startsWith('contact.') ? 2 : 1)
// "printables.com/model/123" for "https://www.printables.com/model/123/".
const shortLink = (href) => href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

// A product request starts with the product's name, which is name enough.
function blankForm(service = '', product = null) {
  return {
    service,
    title: service === productService.id && product ? product.name : '',
    brief: '',
    company: '',
    details: {
      quantity: '',
      timeline: 'flexible',
      budget: 'unsure',
      material: RECOMMEND_MATERIAL,
      size: '',
      deliverables: serviceById(service)?.deliverables || ['parts'],
      links: [],
    },
  }
}

// The typed fields survive a refresh in this tab. Files can't be kept, so the
// draft only remembers how many there were. Storage may be off or full
// (private browsing): the form still works, just without a draft.
function readDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT))
    return draft && typeof draft === 'object' ? draft : null
  } catch {
    return null
  }
}
function writeDraft(draft) {
  try {
    if (draft) sessionStorage.setItem(DRAFT, JSON.stringify(draft))
    else sessionStorage.removeItem(DRAFT)
  } catch {
    // Nowhere to keep it; nothing else depends on it.
  }
}

// The service a form is on, as the page shows it. A product request reads as
// the product: its name, and what it needs in place of the general hints.
function serviceOf(id, product) {
  if (id !== productService.id) return serviceById(id)
  if (!product) return null
  return {
    ...productService,
    name: product.name,
    tagline: product.tagline,
    hints: product.sends.length ? product.sends : productService.hints,
  }
}

// The line above a request's name. A product request starts out named after
// its product, so until it's renamed the line says what kind of request it is
// instead of repeating the name.
const kickerOf = (service, title) =>
  service.id === productService.id && title === service.name ? productService.name : service.name

// What a link asked for, to tell whether a draft was started from the same one.
const linkOf = (preset, product) => (product ? 'product:' + product.slug : preset)

// A saved draft as form state, trusting nothing about its shape. A service or
// product in the link (preset) wins over the draft's, unless the draft was
// started from that same link: then the customer may have changed service since.
function fromDraft(saved, preset, product, materials) {
  const f = saved.form || {}
  const d = f.details || {}
  const fresh = preset && linkOf(preset, product) !== saved.preset
  let service = (fresh ? preset : serviceById(f.service)?.id) || preset || ''
  // A draft for a product, opened without its link: there's no product to ask for.
  if (service === productService.id && !product) service = ''
  const base = blankForm(service).details
  const oneOf = (list, value, fallback) => (labelOf(list, value) ? value : fallback)
  return {
    service,
    title: fresh && product ? product.name : text(f.title),
    brief: text(f.brief),
    company: text(f.company),
    details: {
      quantity: oneOf(quantities, d.quantity, ''),
      timeline: oneOf(timelines, d.timeline, base.timeline),
      budget: oneOf(budgets, d.budget, base.budget),
      material: materials.includes(d.material) ? d.material : base.material,
      size: text(d.size),
      // Deliverables follow the service, unless the draft was for this one.
      deliverables:
        f.service === service && Array.isArray(d.deliverables)
          ? d.deliverables.filter((v) => labelOf(deliverableOptions, v))
          : base.deliverables,
      links: Array.isArray(d.links) ? d.links.filter((l) => typeof l === 'string').slice(0, MAX_PROJECT_LINKS) : [],
    },
  }
}

// What the customer has chosen so far, as [label, value] chips. Defaults that
// say nothing yet (no budget, a recommended material) are left out.
function facts(details) {
  return [
    details.quantity && ['Quantity', labelOf(quantities, details.quantity)],
    ['Timeline', labelOf(timelines, details.timeline)],
    details.budget !== 'unsure' && ['Budget', labelOf(budgets, details.budget)],
    details.material !== RECOMMEND_MATERIAL && [
      'Material',
      details.material === OTHER_MATERIAL ? 'Other' : details.material,
    ],
    details.size.trim() && ['Size', details.size.trim()],
  ].filter(Boolean)
}

function ServiceIcon({ id }) {
  const paths = {
    design: 'm4 20 4.2-1L19 8.2a2.1 2.1 0 0 0-3-3L5.1 15.9zM14.5 6.7l3 3',
    prototype: 'm12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
    samples: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
    product:
      'M3.5 11.6V5A1.5 1.5 0 0 1 5 3.5h6.6a1.5 1.5 0 0 1 1 .4l7.5 7.5a1.5 1.5 0 0 1 0 2.2l-6.5 6.5a1.5 1.5 0 0 1-2.2 0L4 12.6a1.5 1.5 0 0 1-.5-1ZM8 8h.01',
    other:
      'M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9a1.5 1.5 0 0 1-1.5 1.5h-8l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5ZM8 10.5h.01M12 10.5h.01M16 10.5h.01',
  }
  return (
    <span className="service-icon">
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[id] || paths.other} />
      </svg>
    </span>
  )
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m4.5 7 4.5 4.5L13.5 7" />
    </svg>
  )
}

// Radio or checkbox chips under a legend. value: the chosen value, or the
// chosen values when multiple.
function Choices({ name, legend, note, options, value, onChange, error, multiple }) {
  const id = 'field-' + name.replace('.', '-')
  function pick(option, checked) {
    if (!multiple) return onChange(option)
    const next = checked ? [...value, option] : value.filter((v) => v !== option)
    onChange(options.map((o) => o.value).filter((v) => next.includes(v)))
  }
  return (
    <fieldset className="choices" aria-describedby={error ? id + '-error' : undefined}>
      <legend>
        {legend}
        {note && <span>{note}</span>}
      </legend>
      <div className="chips">
        {options.map((o, i) => (
          <label key={o.value} className="chip">
            <input
              type={multiple ? 'checkbox' : 'radio'}
              id={i === 0 ? id : undefined}
              name={name}
              value={o.value}
              checked={multiple ? value.includes(o.value) : value === o.value}
              aria-invalid={error ? 'true' : undefined}
              onChange={(e) => pick(o.value, e.target.checked)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <small className="field-error" id={id + '-error'}>
          {error}
        </small>
      )}
    </fieldset>
  )
}

// The left column: the request as the shop will read it, filling in as the
// customer types. On phones it folds into a bar above the form.
function Brief({ form, service, files, stage }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const title = form.title.trim()
  const brief = form.brief.trim()
  const chips = facts(form.details)
  const thumbs = files.slice(0, 7)
  return (
    <aside className="brief" data-stage={stage} data-open={open} aria-label="Your Brief">
      <button
        type="button"
        className="brief-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <strong>Your Brief</strong>
        <span>{title || service?.name}</span>
        {files.length > 0 && <small>{count(files.length, 'file', 'files')}</small>}
        <Chevron />
      </button>
      <div className="brief-body" id={id}>
        <span className="brief-label">{stage === 3 ? 'What You Sent' : 'Your Brief'}</span>
        <div className="brief-card">
          <p className={'brief-service' + (service ? '' : ' none')}>
            {service ? kickerOf(service, title) : 'Choose a Service'}
          </p>
          {title ? <p className="brief-title">{title}</p> : <span className="brief-blank title" />}
          {brief ? (
            <p className="brief-text">{brief}</p>
          ) : (
            <span className="brief-blank lines">
              <span />
              <span />
              <span />
            </span>
          )}
          {files.length > 0 && (
            <ul className="brief-files" aria-label={count(files.length, 'file', 'files')}>
              {thumbs.map((file, i) => (
                <li key={file.id ?? i} title={file.name}>
                  <FileThumb name={file.name} preview={file.preview} />
                </li>
              ))}
              {files.length > thumbs.length && <li className="more">+{files.length - thumbs.length}</li>}
            </ul>
          )}
          {chips.length > 0 && (
            <ul className="brief-chips">
              {chips.map(([label, value]) => (
                <li key={label}>
                  <span>{label}</span> {value}
                </li>
              ))}
            </ul>
          )}
          {!title && !brief && <p className="brief-empty">Your answers show up here as you go.</p>}
        </div>
        {stage < 3 && (
          <ol className="brief-how" aria-label="How It Works">
            <li>
              <strong>Send Your Brief</strong>
              <span>Describe it and add any photos, sketches or files.</span>
            </li>
            <li>
              <strong>We Call You</strong>
              <span>Usually within one working day, to talk it through.</span>
            </li>
            <li>
              <strong>Approve a Quote</strong>
              <span>You get a price and timeline. Nothing to pay until you say yes.</span>
            </li>
          </ol>
        )}
      </div>
    </aside>
  )
}

// On the contact step: the whole request in brief, with a way back to edit it.
function RequestSummary({ form, service, files, edit }) {
  const rows = describeDetails(form.details)
  const links = form.details.links.length
  return (
    <div className="request-summary">
      <div className="row">
        <h3>Your Request</h3>
        <button type="button" className="minor" aria-label="Edit Your Request" onClick={edit}>
          Edit
        </button>
      </div>
      <p className="request-service">{service && kickerOf(service, form.title.trim())}</p>
      <strong className="request-title">{form.title.trim()}</strong>
      <p className="request-brief">{form.brief.trim()}</p>
      <dl>
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
        {(files > 0 || links > 0) && (
          <div>
            <dt>Attached</dt>
            <dd>
              {[files && count(files, 'file', 'files'), links && count(links, 'link', 'links')]
                .filter(Boolean)
                .join(', ')}
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}

export default function Project({ catalog, viewer, preset, product }) {
  const router = useRouter()
  const { settings: shop } = catalog
  const materials = [RECOMMEND_MATERIAL, ...catalog.materials.map((m) => m.name), OTHER_MATERIAL]
  // 0 Service, 1 Details, 2 Contact, 3 confirmation. A service from the link
  // skips straight to the details.
  const [stage, setStage] = useState(preset ? 1 : 0)
  const [form, setForm] = useState(() => blankForm(preset || '', product))
  const [contact, setContact] = useState({
    name: viewer?.name || '',
    email: viewer?.email || '',
    phone: viewer?.phone ? formatPhone(viewer.phone) : '',
  })
  const [attachments, setAttachments] = useAttachments()
  // The reference link being typed, before it's added to the list.
  const [link, setLink] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  // While sending: the share of the files uploaded so far, 0–1.
  const [uploading, setUploading] = useState(null)
  const [receipt, setReceipt] = useState(null)
  // How many files the draft had before a reload; only the customer can add
  // them back.
  const [lostFiles, setLostFiles] = useState(0)
  const [restored, setRestored] = useState(false)
  const title = useRef(null),
    linkInput = useRef(null)
  const service = serviceOf(form.service, product)
  const forProduct = service?.id === productService.id
  // Without a service there's nothing to describe yet.
  const at = stage < 3 && !service ? 0 : stage
  const links = form.details.links

  // Storage only exists in the browser, so the draft comes back after the
  // first render.
  useEffect(() => {
    const saved = readDraft()
    if (saved) {
      const restoredForm = fromDraft(saved, preset, product, materials)
      const c = saved.contact || {}
      setForm(restoredForm)
      setContact((current) => ({
        name: text(c.name) || current.name,
        email: current.email || text(c.email),
        phone: text(c.phone) || current.phone,
      }))
      const lost = Math.max(Number(saved.files) || 0, 0)
      // Files don't survive a reload: reopen on Details, where they're added.
      if (!preset && restoredForm.service)
        setStage(Math.min(Math.max(Number(saved.stage) || 0, 0), lost ? 1 : 2))
      setLostFiles(lost)
    }
    setRestored(true)
    // Once, on arrival: a different preset remounts this component.
  }, [])

  useEffect(() => {
    if (!restored || stage === 3) return
    const blank = !form.service && !form.title.trim() && !form.brief.trim()
    writeDraft(
      blank ? null : { form, contact, stage, preset: linkOf(preset, product), files: attachments.length },
    )
  }, [restored, stage, form, contact, attachments.length, preset, product])

  // After signing in on the contact step, use the account's details.
  useEffect(() => {
    if (!viewer) return
    setContact((c) => ({
      name: c.name || viewer.name,
      email: viewer.email,
      phone: c.phone || (viewer.phone ? formatPhone(viewer.phone) : ''),
    }))
  }, [viewer])

  // Shows step i with focus on the page title, as the print flow does, or on
  // the first flagged field when it's sent back to fix something.
  function jump(i, focus = 'title') {
    setStage(i)
    setError('')
    requestAnimationFrame(() => {
      const field = focus === 'invalid' && document.querySelector('.options [aria-invalid="true"]')
      if (field) return field.focus()
      title.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }
  const focusInvalid = () =>
    requestAnimationFrame(() => document.querySelector('.options [aria-invalid="true"]')?.focus())

  function clearError(key) {
    setFieldErrors((errors) => {
      if (!(key in errors)) return errors
      const rest = { ...errors }
      delete rest[key]
      return rest
    })
  }
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }))
    clearError(key)
  }
  const setDetail = (key) => (value) => {
    setForm((f) => ({ ...f, details: { ...f.details, [key]: value } }))
    clearError('details.' + key)
  }

  function choose(id) {
    setForm((f) => {
      // Deliverables the customer changed stay; otherwise they follow the service.
      const defaults = serviceById(f.service)?.deliverables || ['parts']
      const untouched = f.details.deliverables.join() === defaults.join()
      const toProduct = id === productService.id
      const deliverables = toProduct || untouched ? serviceById(id).deliverables : f.details.deliverables
      // The product's name stands in for a title until the customer writes one,
      // and goes again when they pick a service instead.
      const named = f.title.trim() && f.title !== product?.name
      const title = named ? f.title : toProduct ? product.name : ''
      return { ...f, service: id, title, details: { ...f.details, deliverables } }
    })
    clearError('service')
    jump(1)
  }

  // Adds the link being typed. Returns the list to send, or null when the link
  // isn't a web address (the reason shows under the field).
  function addLink() {
    let href
    try {
      href = parseProjectLink(link)
    } catch (err) {
      setFieldErrors((errors) => ({ ...errors, 'details.links': err.message }))
      return null
    }
    if (!href) return links
    setLink('')
    if (links.includes(href)) return links
    const next = [...links, href]
    setDetail('links')(next)
    return next
  }
  function removeLink(href) {
    setDetail('links')(links.filter((l) => l !== href))
    requestAnimationFrame(() => linkInput.current?.focus())
  }

  // Details → Contact. Company is asked on the contact step, so it's checked there.
  function toContact(event) {
    event.preventDefault()
    setError('')
    const withLink = link.trim() ? addLink() : links
    if (!withLink) return focusInvalid()
    const { errors } = validateProject({ ...form, details: { ...form.details, links: withLink } })
    delete errors.company
    setFieldErrors(errors)
    if (errors.service) return jump(0)
    if (hasErrors(errors)) {
      setError('Check the highlighted details.')
      return focusInvalid()
    }
    jump(2)
  }

  // Flags what the server or the last check found, on the step that asks for
  // the first flagged field.
  function fail(data, fallback) {
    const errors = data.fieldErrors || {}
    const keys = Object.keys(errors)
    const step = keys.length ? Math.min(...keys.map(stepOf)) : stage
    setFieldErrors(errors)
    if (step !== stage) jump(step, 'invalid')
    else if (keys.length) focusInvalid()
    setError(data.error || fallback)
  }

  async function send(event) {
    event.preventDefault()
    if (busy) return
    setError('')
    const project = validateProject(form)
    const errors = { ...project.errors }
    for (const [k, v] of Object.entries(validateContact(contact).errors)) errors['contact.' + k] = v
    if (hasErrors(errors)) return fail({ fieldErrors: errors, error: 'Check the highlighted details.' })
    setBusy(true)
    try {
      // Upload the files straight to storage first. Files uploaded by an
      // earlier attempt keep their upload, so fixing a detail doesn't upload
      // them again.
      const attached = new Map(attachments.filter((file) => file.upload).map((file) => [file.id, file.upload]))
      const pending = attachments.filter((file) => !file.upload)
      if (pending.length) {
        setUploading(0)
        const ids = await uploadFiles(
          pending.map((file) => file.file),
          setUploading,
          { purpose: 'attachment' },
        )
        pending.forEach((file, i) => attached.set(file.id, ids[i]))
        setAttachments((list) =>
          list.map((file) => (attached.has(file.id) ? { ...file, upload: attached.get(file.id) } : file)),
        )
        setUploading(null)
      }
      const { values } = project
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: values.service,
          product: values.service === productService.id ? product?.slug : undefined,
          title: values.title,
          brief: values.brief,
          company: values.company,
          details: values.details,
          attachments: attachments.map((file) => ({ upload: attached.get(file.id), name: file.name })),
          contact,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409) router.refresh()
      // An upload is gone (it expired): upload every file again next time.
      if (res.status === 410) setAttachments((list) => list.map(({ upload, ...file }) => file))
      if (!res.ok) return fail(data, 'We couldn’t send your request. Please try again.')
      setReceipt({
        ...data.project,
        phone: formatPhone(validateContact(contact).values.phone),
        // The server answers in the order the files were sent, so the
        // previews already in the page can stand in for the stored images.
        files: (data.project.attachments || []).map((file, i) => ({
          ...file,
          preview: isViewableImage(file.contentType) ? attachments[i]?.preview : null,
        })),
      })
      writeDraft(null)
      if (viewer) router.refresh()
      jump(3)
    } catch (err) {
      setError(
        err instanceof UploadError
          ? err.message
          : 'We couldn’t reach the shop. Check your connection and try again.',
      )
    } finally {
      setBusy(false)
      setUploading(null)
    }
  }

  function startAnother() {
    setForm(blankForm())
    setAttachments([])
    setLink('')
    setFieldErrors({})
    setReceipt(null)
    setLostFiles(0)
    jump(0)
  }

  const contactField = (name, label, attributes = {}) => (
    <Field
      name={'contact.' + name}
      label={label}
      value={contact[name]}
      error={fieldErrors['contact.' + name]}
      onChange={(value) => {
        setContact({ ...contact, [name]: value })
        clearError('contact.' + name)
      }}
      required
      {...attributes}
    />
  )
  const failure = error && (
    <p className="failure" role="alert">
      {error}
    </p>
  )
  // Leaving keeps the typed draft but not the files.
  const leaving = attachments.length
    ? 'Leave this request? What you’ve typed is kept in this tab, but you’ll need to add your files again.'
    : null
  const briefLength = form.brief.length
  const linkError = fieldErrors['details.links']

  return (
    <div className="order-page project-page">
      <div className="order-heading">
        <div className="order-title">
          {at < 3 && <OrderPaths current="project" warn={leaving} />}
          <h1 ref={title} tabIndex={-1}>
            {at === 3 ? 'Request Confirmation' : forProduct ? 'Request a Product' : 'Start a Project'}
          </h1>
        </div>
        {at < 3 && (
          <Progress
            steps={forProduct ? productSteps : steps}
            stage={at}
            jump={jump}
            label="Request Steps"
          />
        )}
      </div>
      {shop.orderNotice && at < 3 && <p className="order-notice">{shop.orderNotice}</p>}
      <div className="workbench project-bench">
        <Brief
          form={form}
          service={service}
          files={at === 3 && receipt ? receipt.files : attachments}
          stage={at}
        />
        <section className="options" aria-label="Project Request">
          {at === 0 && (
            <>
              <h2>What Do You Need?</h2>
              <p>
                Pick the closest fit, then tell us about it. We’ll call you to talk it through and
                quote, and there’s nothing to pay until you approve.
              </p>
              <ul className="service-list">
                {product && (
                  <li>
                    <button
                      type="button"
                      className="service-option"
                      aria-current={form.service === productService.id ? 'true' : undefined}
                      onClick={() => choose(productService.id)}
                    >
                      <ServiceIcon id={productService.id} />
                      <span className="service-text">
                        <strong>{product.name}</strong>
                        <span>{product.tagline}</span>
                        <small>From our products</small>
                      </span>
                      <Arrow />
                    </button>
                  </li>
                )}
                {services.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="service-option"
                      aria-current={form.service === s.id ? 'true' : undefined}
                      onClick={() => choose(s.id)}
                    >
                      <ServiceIcon id={s.id} />
                      <span className="service-text">
                        <strong>{s.name}</strong>
                        <span>{s.tagline}</span>
                        {s.goodFor.length > 0 && <small>{s.goodFor.slice(0, 3).join(' · ')}</small>}
                      </span>
                      <Arrow />
                    </button>
                  </li>
                ))}
              </ul>
              {failure}
              {product && (
                <p className="has-file">
                  After a different product?{' '}
                  <NavLink href="/products" onClick={confirmLeave(leaving)}>
                    See All Products
                  </NavLink>
                </p>
              )}
              <p className="has-file">
                Already have a 3D file ready to print?{' '}
                <NavLink href="/order" onClick={confirmLeave(leaving)}>
                  Print a Model
                </NavLink>
              </p>
            </>
          )}
          {at === 1 && (
            <form onSubmit={toContact} noValidate>
              <div className="row">
                <h2>{forProduct ? 'Tell Us What You’d Like' : 'Describe Your Project'}</h2>
                <button type="button" className="minor" onClick={() => jump(0)}>
                  {forProduct ? 'Change' : 'Change Service'}
                </button>
              </div>
              <p className="chosen-service">
                <ServiceIcon id={service.id} />
                <span>
                  <strong>{service.name}</strong> · Rough is fine. We’ll go through the details
                  when we call.
                </span>
              </p>
              <Field
                name="title"
                label={forProduct ? 'Request Name' : 'Project Name'}
                autoComplete="off"
                enterKeyHint="next"
                maxLength={PROJECT_LIMITS.title}
                placeholder={forProduct ? service.name : titleExamples[service.id]}
                value={form.title}
                error={fieldErrors.title}
                onChange={set('title')}
                onKeyDown={(e) => {
                  // Enter goes on to the description instead of checking the whole step.
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    document.getElementById('field-brief')?.focus()
                  }
                }}
              />
              <div className="brief-field">
                <label htmlFor="field-brief">Description</label>
                <div className="hints" id="field-brief-hints">
                  <span>Helpful to include</span>
                  <ul>
                    {service.hints.map((hint) => (
                      <li key={hint}>
                        <Check />
                        {hint}
                      </li>
                    ))}
                  </ul>
                </div>
                <textarea
                  id="field-brief"
                  name="brief"
                  rows={7}
                  maxLength={PROJECT_LIMITS.brief}
                  placeholder={service.prompt}
                  value={form.brief}
                  aria-invalid={fieldErrors.brief ? 'true' : undefined}
                  aria-describedby={'field-brief-hints' + (fieldErrors.brief ? ' field-brief-error' : '')}
                  onChange={(e) => set('brief')(e.target.value)}
                />
                <div className="field-foot">
                  {fieldErrors.brief ? (
                    <small className="field-error" id="field-brief-error">
                      {fieldErrors.brief}
                    </small>
                  ) : (
                    <small className="field-hint">
                      {briefLength < PROJECT_LIMITS.briefMin &&
                        `At least ${PROJECT_LIMITS.briefMin} characters`}
                    </small>
                  )}
                  <small className="count" aria-hidden="true">
                    {briefLength.toLocaleString('en-IN')} / {PROJECT_LIMITS.brief.toLocaleString('en-IN')}
                  </small>
                </div>
              </div>
              <Attachments
                label={forProduct ? 'Photos, Logo or Files (Optional)' : 'Photos, Sketches or Files (Optional)'}
                hint={
                  forProduct
                    ? 'Add the photos, logo or artwork we’ll work from. You can also send them after we call.'
                    : 'A photo with a ruler for scale, a sketch, a drawing or a CAD file helps us quote accurately.'
                }
                items={attachments}
                setItems={(update) => {
                  setAttachments(update)
                  setLostFiles(0)
                  clearError('attachments')
                }}
                maxMb={shop.maxUploadMb}
                disabled={busy}
                error={fieldErrors.attachments}
                notice={
                  lostFiles > 0 &&
                  `The page reloaded, so the ${count(lostFiles, 'file', 'files')} you added before ${lostFiles === 1 ? 'needs' : 'need'} adding again.`
                }
              />
              <Choices
                name="details.quantity"
                legend="How Many Do You Need?"
                options={quantities}
                value={form.details.quantity}
                error={fieldErrors['details.quantity']}
                onChange={setDetail('quantity')}
              />
              <div className="pair">
                <Field
                  name="details.timeline"
                  label="Timeline"
                  as="select"
                  value={form.details.timeline}
                  onChange={setDetail('timeline')}
                >
                  {timelines.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Field>
                <Field
                  name="details.budget"
                  label="Budget (Optional)"
                  as="select"
                  value={form.details.budget}
                  onChange={setDetail('budget')}
                >
                  {budgets.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Field>
              </div>
              <div className="pair">
                <Field
                  name="details.material"
                  label="Material"
                  as="select"
                  value={form.details.material}
                  onChange={setDetail('material')}
                >
                  {materials.map((m) => (
                    <option key={m} value={m}>
                      {m === OTHER_MATERIAL ? 'Other (describe above)' : m}
                    </option>
                  ))}
                </Field>
                <Field
                  name="details.size"
                  label="Approx. Size (Optional)"
                  autoComplete="off"
                  maxLength={PROJECT_LIMITS.size}
                  placeholder="e.g. 80 × 40 × 20 mm"
                  value={form.details.size}
                  error={fieldErrors['details.size']}
                  onChange={setDetail('size')}
                />
              </div>
              {/* A product is always the made thing. */}
              {!forProduct && (
                <Choices
                  multiple
                  name="details.deliverables"
                  legend="What Should We Deliver?"
                  note="One or both"
                  options={deliverableOptions}
                  value={form.details.deliverables}
                  onChange={setDetail('deliverables')}
                />
              )}
              <div className="links-field">
                <label htmlFor="field-details-links">Reference Links (Optional)</label>
                <small className="field-hint" id="field-details-links-hint">
                  A product like it, a shared folder or a video. Up to {MAX_PROJECT_LINKS}.
                </small>
                {links.length > 0 && (
                  <ul className="link-list" aria-label="Reference Links">
                    {links.map((href) => (
                      <li key={href}>
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {shortLink(href)}
                        </a>
                        <button
                          type="button"
                          className="attach-remove"
                          aria-label={`Remove ${shortLink(href)}`}
                          title="Remove"
                          onClick={() => removeLink(href)}
                        >
                          <Cross />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {links.length < MAX_PROJECT_LINKS && (
                  <div className="link-field">
                    <input
                      ref={linkInput}
                      id="field-details-links"
                      type="text"
                      inputMode="url"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="done"
                      placeholder="https://…"
                      maxLength={PROJECT_LIMITS.link}
                      value={link}
                      aria-invalid={linkError ? 'true' : undefined}
                      aria-describedby={linkError ? 'field-details-links-error' : 'field-details-links-hint'}
                      onChange={(e) => {
                        setLink(e.target.value)
                        clearError('details.links')
                      }}
                      onKeyDown={(e) => {
                        // Enter adds the link rather than moving on.
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addLink()
                        }
                      }}
                    />
                    <button type="button" onClick={addLink}>
                      Add
                    </button>
                  </div>
                )}
                {linkError && (
                  <small className="field-error" id="field-details-links-error" role="alert">
                    {linkError}
                  </small>
                )}
              </div>
              <button className="primary full" type="submit">
                Continue <Arrow />
              </button>
              {failure}
            </form>
          )}
          {at === 2 && (
            <>
              <h2>Your Details</h2>
              {viewer ? (
                <p className="checkout-account">
                  Signed in as <strong>{viewer.email}</strong>. This request will appear in{' '}
                  <Link href="/account">your account</Link>.
                </p>
              ) : (
                <InlineSignIn
                  onDone={() => router.refresh()}
                  guest="Sending as a guest."
                  why="to keep this request with your orders."
                  after="Your request will still be tracked by email."
                />
              )}
              <form method="post" onSubmit={send} noValidate>
                <h3>Contact</h3>
                {contactField('name', 'Full Name', {
                  autoComplete: 'name',
                  maxLength: 80,
                  placeholder: 'Alex Kumar',
                })}
                {!viewer &&
                  contactField('email', 'Email', {
                    type: 'email',
                    autoComplete: 'email',
                    maxLength: 254,
                    placeholder: 'alex@example.com',
                  })}
                {contactField('phone', 'Mobile Number', {
                  type: 'tel',
                  autoComplete: 'tel',
                  inputMode: 'tel',
                  maxLength: 16,
                  placeholder: '98765 43210',
                  hint: 'We’ll call this number about your request.',
                })}
                <Field
                  name="company"
                  label="Company (Optional)"
                  autoComplete="organization"
                  maxLength={PROJECT_LIMITS.company}
                  value={form.company}
                  error={fieldErrors.company}
                  onChange={set('company')}
                />
                <RequestSummary
                  form={form}
                  service={service}
                  files={attachments.length}
                  edit={() => jump(1)}
                />
                <div className="call-notice">
                  <Phone />
                  <div>
                    <strong>Nothing to Pay Now</strong>
                    <p>
                      We’ll read your brief and call you
                      {contact.phone.trim() ? (
                        <>
                          {' '}
                          on <b>{contact.phone.trim()}</b>
                        </>
                      ) : null}
                      , usually within one working day. You’ll get a quote with the price and
                      timeline, and work starts only when you approve it.
                    </p>
                  </div>
                </div>
                <button className="primary full" type="submit" disabled={busy}>
                  {uploading !== null
                    ? `Uploading Files… ${Math.floor(uploading * 100)}%`
                    : busy
                      ? 'Sending Request…'
                      : 'Send Request'}{' '}
                  <Arrow />
                </button>
                {failure}
                <Agreement action="sending this request" />
              </form>
            </>
          )}
          {at === 3 && receipt && (
            <div className="receipt">
              <span className="done">
                <Check />
              </span>
              <h2>Request Received</h2>
              <p>
                Reference <strong className="reference">{receipt.reference}</strong>
              </p>
              <dl className="sent">
                <div>
                  <dt>{receipt.product ? 'Product' : 'Service'}</dt>
                  <dd>{receipt.product || serviceById(receipt.service)?.name}</dd>
                </div>
                {receipt.title !== receipt.product && (
                  <div>
                    <dt>{receipt.product ? 'Request' : 'Project'}</dt>
                    <dd>{receipt.title}</dd>
                  </div>
                )}
                <div>
                  <dt>Files</dt>
                  <dd>{receipt.files.length ? count(receipt.files.length, 'file', 'files') : 'None'}</dd>
                </div>
              </dl>
              <h3>What Happens Next</h3>
              <ol className="next-steps">
                <li>We read your brief{receipt.files.length > 0 && ' and look through your files'}.</li>
                <li>
                  We call you
                  {receipt.phone ? (
                    <>
                      {' '}
                      on <strong>{receipt.phone}</strong>
                    </>
                  ) : null}
                  , usually within one working day.
                </li>
                <li>You get a quote with the price and timeline.</li>
                <li>Work starts once you approve it. There’s no payment until then.</li>
              </ol>
              <Link
                className="primary full"
                prefetch
                href={
                  viewer
                    ? `/account/orders/${receipt.reference}`
                    : `/orders/track?ref=${receipt.reference}`
                }
              >
                {viewer ? 'View Your Request' : 'Track This Request'} <Arrow />
              </Link>
              {!viewer && receipt.email && (
                <p className="note">
                  Keep your reference: you’ll track the request with it and {receipt.email}.
                </p>
              )}
              <button className="text-link" onClick={startAnother}>
                Start Another Request
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
