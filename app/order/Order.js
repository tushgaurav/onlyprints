'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Arrow } from '../Interior'
import { Tentative } from '../OrderView'
import { readModel } from './mesh'
import Preview from './Preview'
import {
  MAX_FILES,
  defaultInfill,
  defaultQuality,
  infillOptions,
  money,
  priceLine,
  totals,
} from '@/lib/pricing'
import { inkOn } from '@/lib/swatch'
import {
  PIN_PATTERN,
  formatPhone,
  hasErrors,
  indianStates,
  validateAddress,
  validateContact,
} from '@/lib/validate'
import { authClient } from '@/lib/auth-client'

function Check() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3 9 4 4 8-8" />
    </svg>
  )
}

function Plus() {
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
    >
      <path d="M9 3.5v11M3.5 9h11" />
    </svg>
  )
}

function Cross() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="m4.5 4.5 9 9m0-9-9 9" />
    </svg>
  )
}

function Phone() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 4.2 2 2 0 0 1 3.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L7.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
    </svg>
  )
}

// Every order gets a call from the shop to settle shipping and the final price,
// so the prices on this page are only estimates (the asterisks point here).
function CallNotice({ phone }) {
  return (
    <div className="call-notice">
      <Phone />
      <div>
        <strong>Expect a call from our team</strong>
        <p>
          Soon after you place your order, we’ll call you
          {phone ? (
            <>
              {' '}
              on <b>{phone}</b>
            </>
          ) : null}{' '}
          to go over shipping charges and confirm the final price.
        </p>
        <p className="footnote">* Prices shown are tentative until we confirm them with you.</p>
      </div>
    </div>
  )
}

const steps = ['Upload', 'Configure', 'Review']
function Progress({ stage, jump }) {
  return (
    <ol className="progress" aria-label="Order Steps">
      {steps.map((name, i) => (
        <li key={name}>
          <button
            aria-current={stage === i ? 'step' : undefined}
            disabled={stage <= i}
            onClick={() => jump(i)}
          >
            <span>{stage > i ? <Check /> : i + 1}</span>
            {name}
          </button>
        </li>
      ))}
    </ol>
  )
}

// A button that opens a multi-file STL picker and also takes dropped files.
// The FileList is copied before the input is cleared, so the same file can be
// picked again.
function FileDrop({ onFiles, disabled, className, label, children }) {
  const input = useRef(null)
  const [dragging, setDragging] = useState(false)
  function take(files) {
    if (!disabled && files.length) onFiles([...files])
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        aria-label={label}
        hidden
        multiple
        accept=".stl"
        onChange={(e) => {
          take(e.target.files)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        className={className + (dragging ? ' over' : '')}
        disabled={disabled}
        onClick={() => input.current.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          take(e.dataTransfer.files)
        }}
      >
        {children}
      </button>
    </>
  )
}

function Upload({ add, addSample, next, busy, sample, error, count, maxMb }) {
  return (
    <>
      <h2>Upload Your STLs</h2>
      <p>Start with one or more 3D models to get a print estimate.</p>
      <FileDrop className="dropzone" label="Upload STL Files" onFiles={add} disabled={busy}>
        <svg
          width="40"
          height="40"
          viewBox="0 0 40 40"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
        >
          <path d="M20 26V5m-8 8 8-8 8 8M5 23v7q0 5 5 5h20q5 0 5-5v-7" />
        </svg>
        <strong>{busy ? 'Reading Models…' : 'Drop STL Files Here'}</strong>
        <span>
          Up to {MAX_FILES} files, {maxMb} MB each · Units in mm
        </span>
        <span className="choose">Choose Files</span>
      </FileDrop>
      {error && (
        <p className="failure" role="alert">
          {error}
        </p>
      )}
      {count > 0 ? (
        <button className="primary full" disabled={busy} onClick={next}>
          Continue with {count} {count === 1 ? 'Model' : 'Models'} <Arrow />
        </button>
      ) : (
        sample !== false && (
          <button className="sample-link" disabled={busy || !sample} onClick={addSample}>
            Try the Sample Vase <Arrow />
          </button>
        )
      )}
      <p className="private">
        <svg
          width="15"
          height="15"
          viewBox="0 0 20 20"
          stroke="currentColor"
          fill="none"
          strokeWidth="1.5"
        >
          <rect x="4" y="8" width="12" height="10" rx="2" />
          <path d="M6 8V6a4 4 0 1 1 8 0v2" />
        </svg>
        Your files are only uploaded when you place an order.
      </p>
    </>
  )
}

// The files in the order. Picking one shows its settings and its preview.
function Parts({ parts, active, select, remove, add, busy }) {
  return (
    <div className="parts">
      <ul aria-label="Files in This Order">
        {parts.map((part) => (
          <li key={part.id}>
            <button
              className="part"
              data-part={part.id}
              aria-current={part === active ? 'true' : undefined}
              onClick={() => select(part.id)}
            >
              <span
                className={'dot' + (part.color.translucent ? ' translucent' : '')}
                style={{ '--paint': part.color.hex }}
                aria-hidden="true"
              />
              <span className="part-text">
                <strong>{part.model.name}</strong>
                <small>
                  {part.material.name} · {part.color.name} · {part.quantity}{' '}
                  {part.quantity === 1 ? 'print' : 'prints'}
                </small>
              </span>
              <span className="part-price">{money(part.price.lineTotal)}</span>
            </button>
            <button
              className="part-remove"
              aria-label={`Remove ${part.model.name}`}
              title="Remove"
              disabled={busy}
              onClick={() => remove(part.id)}
            >
              <Cross />
            </button>
          </li>
        ))}
      </ul>
      {parts.length < MAX_FILES && (
        <FileDrop className="add-files" label="Add STL Files" onFiles={add} disabled={busy}>
          <Plus />
          {busy ? 'Reading Models…' : 'Add More Files'}
          <small>or drop them here</small>
        </FileDrop>
      )}
    </div>
  )
}

// How one file's price is worked out, e.g. "~42 g × ₹6/g × 2 prints".
function Formula({ line }) {
  return (
    <>
      ~{line.grams} g × {money(line.rate)}/g
      {line.multiplier !== 1 && <> × {line.multiplier}</>} × {line.quantity}{' '}
      {line.quantity === 1 ? 'print' : 'prints'}
    </>
  )
}

// Order-wide charges and the combined total. sums: totals() from lib/pricing.
function Charges({ sums, count, label = 'Estimated Total', freeFrom }) {
  return (
    <>
      {sums.setupFee > 0 && (
        <p className="row">
          <span>
            Setup &amp; Printer Time
            {count > 1 && <small> · {count} models</small>}
          </span>
          <span>{money(sums.setupFee)}</span>
        </p>
      )}
      <p className="row">
        <span>
          Shipping
          {sums.shipping > 0 && freeFrom != null && <small> · Free over {money(freeFrom)}</small>}
        </span>
        <span>{sums.shipping ? money(sums.shipping) : 'Free'}</span>
      </p>
      <div className="row">
        <strong>{label}</strong>
        <b>
          {money(sums.total)}
          <Tentative />
        </b>
      </div>
    </>
  )
}

// Every file with its settings and price, then the order's charges and total.
function Summary({ lines, sums, label, freeFrom }) {
  return (
    <div className="summary">
      <ul className="summary-lines">
        {lines.map((line) => (
          <li key={line.key}>
            <div className="row">
              <strong className="line-name">{line.name}</strong>
              <span className="line-price">{money(line.lineTotal)}</span>
            </div>
            <p>
              {line.material} · {line.color} · {line.quality} {line.layerHeight.toFixed(2)} mm ·{' '}
              {line.infill}% infill
            </p>
            <p>
              <Formula line={line} />
            </p>
          </li>
        ))}
      </ul>
      <Charges sums={sums} count={lines.length} label={label} freeFrom={freeFrom} />
    </div>
  )
}

function Field({ name, label, value, onChange, error, as = 'input', children, ...attributes }) {
  const Tag = as
  const id = 'field-' + name.replace('.', '-')
  return (
    <label htmlFor={id}>
      {label}
      <Tag
        id={id}
        name={name}
        value={value ?? ''}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? id + '-error' : undefined}
        onChange={(e) => onChange(e.target.value)}
        {...attributes}
      >
        {children}
      </Tag>
      {error && (
        <small className="field-error" id={id + '-error'}>
          {error}
        </small>
      )}
    </label>
  )
}

function InlineSignIn({ onDone }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  if (!open)
    return (
      <p className="checkout-account">
        Checking out as a guest.{' '}
        <button type="button" className="minor" onClick={() => setOpen(true)}>
          Sign in
        </button>{' '}
        to use saved addresses and keep your order history.
      </p>
    )
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await authClient.signIn.email({ email, password })
    setBusy(false)
    if (error) setError(error.message || 'Check your email and password.')
    else onDone()
  }
  return (
    <form className="inline-signin" method="post" onSubmit={submit}>
      <div className="row">
        <h3>Sign In</h3>
        <button type="button" className="minor" onClick={() => setOpen(false)}>
          Continue as Guest
        </button>
      </div>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p className="failure" role="alert">
          {error}
        </p>
      )}
      <button className="primary full" disabled={busy}>
        {busy ? 'Signing In…' : 'Sign In'}
      </button>
      <p className="note">
        New here? <Link href="/signup?next=/account">Create an account</Link> any time. Your
        guest order will still be tracked by email.
      </p>
    </form>
  )
}

// Everything comes from the catalog the shop edits in /admin/catalog: the first
// offered material and its first color, the preselected layer height, and the
// default infill snapped onto the infill list.
function initialSettings(catalog) {
  const material = catalog.materials[0]
  return {
    materialId: material?.id,
    colorId: material?.colorIds[0],
    qualityId: defaultQuality(catalog.qualities)?.id,
    quantity: 1,
    infill: defaultInfill(catalog.settings),
  }
}

// Keep a selection valid against the current catalog (it can change under an
// open page after a refresh): fall back to the defaults for anything withdrawn.
function resolve(catalog, settings, initial) {
  const material =
    catalog.materials.find((m) => m.id === settings.materialId) ||
    catalog.materials.find((m) => m.id === initial.materialId)
  const colorId = material?.colorIds.includes(settings.colorId) ? settings.colorId : material?.colorIds[0]
  const quality =
    catalog.qualities.find((q) => q.id === settings.qualityId) ||
    catalog.qualities.find((q) => q.id === initial.qualityId)
  const options = infillOptions(catalog.settings)
  const infill = options.includes(settings.infill) ? settings.infill : initial.infill
  const quantity = Math.min(Math.max(1, settings.quantity), catalog.settings.maxQuantity)
  return { material, colorId, quality, infill, quantity }
}

// A file's price line in the shape Summary shows, for the live estimate and the receipt alike.
const lineOf = (part) => ({
  key: part.id,
  name: part.model.name,
  material: part.material.name,
  color: part.color.name,
  quality: part.quality.name,
  layerHeight: part.quality.layerHeight,
  infill: part.infill,
  quantity: part.quantity,
  rate: part.material.rate,
  ...part.price, // grams, multiplier, lineTotal
})

const readError = (err) =>
  err instanceof RangeError
    ? 'This STL file appears to be damaged.'
    : err.message || 'Unable to open this STL.'

export default function Order({ catalog, viewer, savedAddresses = [] }) {
  const router = useRouter()
  const { settings: shop } = catalog
  const initial = useMemo(() => initialSettings(catalog), [catalog])
  const [stage, setStage] = useState(0),
    [sample, setSample] = useState(null)
  // The files in this order, each with its own print settings: [{ id, model, settings }].
  const [items, setItems] = useState([]),
    [activeId, setActiveId] = useState(null)
  const nextId = useRef(0)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [contact, setContact] = useState({ name: viewer?.name || '', email: '', phone: '' })
  const [address, setAddress] = useState({})
  const [addressId, setAddressId] = useState(null)
  const [saveAddress, setSaveAddress] = useState(true)
  const [notes, setNotes] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [receipt, setReceipt] = useState(null)
  const title = useRef(null)

  const colorsById = useMemo(
    () => Object.fromEntries(catalog.colors.map((c) => [c.id, c])),
    [catalog.colors],
  )
  const ordering = catalog.materials.length > 0 && catalog.qualities.length > 0
  // Each file's choices, kept valid against the current catalog, and its price.
  const parts = ordering
    ? items.map((item) => {
        const choice = resolve(catalog, item.settings, initial)
        return {
          ...item,
          ...choice,
          color: colorsById[choice.colorId],
          price: priceLine(item.model, choice),
        }
      })
    : []
  // The file being edited and previewed.
  const active = parts.find((part) => part.id === activeId) || parts[0] || null
  const { material, quality, colorId, color, quantity, infill } = active || {}
  const lines = parts.map(lineOf)
  const sums = totals(lines, shop)
  const allMatch = parts.every(
    (part) =>
      part.material === material &&
      part.colorId === colorId &&
      part.quality === quality &&
      part.infill === infill,
  )

  // Default to the saved default address once the account loads.
  const defaultAddressId = savedAddresses.find((a) => a.isDefault)?.id ?? savedAddresses[0]?.id
  useEffect(() => {
    setAddressId((current) =>
      current && savedAddresses.some((a) => a.id === current) ? current : (defaultAddressId ?? null),
    )
  }, [defaultAddressId, savedAddresses])
  useEffect(() => {
    if (!viewer) return
    const saved = savedAddresses.find((a) => a.id === defaultAddressId)
    setContact((c) => ({
      name: c.name || viewer.name,
      email: viewer.email,
      phone: c.phone || (saved ? formatPhone(saved.phone) : ''),
    }))
  }, [viewer, savedAddresses, defaultAddressId])

  useEffect(() => {
    const abort = new AbortController()
    fetch('/twist-vase.stl', { signal: abort.signal })
      .then((res) => {
        if (!res.ok) throw new Error()
        return res.blob()
      })
      .then((blob) => readModel(new File([blob], 'Twist vase.stl'), shop.maxUploadMb))
      .then(setSample)
      .catch(() => {
        if (!abort.signal.aborted) setSample(false)
      })
    return () => abort.abort()
  }, [shop.maxUploadMb])

  function jump(i) {
    setStage(i)
    setError('')
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }

  // Adds models to the order and selects the first new one. Files added to an
  // order start from the selected file's settings (quantity 1), so a batch in
  // one material and color only needs choosing once.
  function append(models, problems = []) {
    const base = active
      ? {
          materialId: material.id,
          colorId,
          qualityId: quality.id,
          infill,
          quantity: 1,
        }
      : initial
    const added = models.map((model) => ({ id: ++nextId.current, model, settings: base }))
    if (added.length) {
      setItems((list) => [...list, ...added])
      setActiveId(added[0].id)
      if (stage === 0) jump(1)
    }
    setError(problems.join('\n'))
  }
  async function addFiles(files) {
    const room = Math.max(0, MAX_FILES - items.length)
    const models = [],
      problems = []
    setError('')
    setBusy(true)
    try {
      for (const file of files.slice(0, room)) {
        try {
          models.push(await readModel(file, shop.maxUploadMb))
        } catch (err) {
          problems.push(`${file.name}: ${readError(err)}`)
        }
      }
    } finally {
      setBusy(false)
    }
    const skipped = files.length - room
    if (skipped > 0)
      problems.push(
        `An order can include up to ${MAX_FILES} files, so ${skipped} ${skipped === 1 ? 'file wasn’t' : 'files weren’t'} added.`,
      )
    append(models, problems)
  }
  function remove(id) {
    const index = items.findIndex((item) => item.id === id)
    const rest = items.filter((item) => item.id !== id)
    setItems(rest)
    setError('')
    if (!rest.length) {
      setActiveId(null)
      jump(0)
      return
    }
    const next = id === active.id ? rest[Math.min(index, rest.length - 1)] : active
    setActiveId(next.id)
    // The removed row is gone, so keep keyboard focus in the list.
    requestAnimationFrame(() => document.querySelector(`[data-part="${next.id}"]`)?.focus())
  }
  // Changes the selected file's settings.
  function change(patch) {
    setItems((list) =>
      list.map((item) =>
        item.id === active.id ? { ...item, settings: { ...item.settings, ...patch } } : item,
      ),
    )
  }
  // Gives every file the selected file's material, color, layer height and
  // infill. Quantities stay as they are.
  function applyToAll() {
    if (allMatch) return
    setItems((list) =>
      list.map((item) => ({
        ...item,
        settings: { ...item.settings, materialId: material.id, colorId, qualityId: quality.id, infill },
      })),
    )
  }
  function startOver() {
    setItems([])
    setActiveId(null)
    setReceipt(null)
    setNotes('')
    jump(0)
  }

  const usingSaved = Boolean(viewer && addressId)
  async function place(event) {
    event.preventDefault()
    setError('')
    const newAddress = { ...address, fullName: contact.name, phone: contact.phone }
    const errors = {}
    for (const [k, v] of Object.entries(validateContact(contact).errors)) errors['contact.' + k] = v
    if (!usingSaved)
      for (const [k, v] of Object.entries(validateAddress(newAddress).errors))
        if (k !== 'fullName' && k !== 'phone') errors['address.' + k] = v
    setFieldErrors(errors)
    if (hasErrors(errors)) {
      setError('Check the highlighted details.')
      return
    }
    setBusy(true)
    try {
      // One `file` field per model; items[i] holds the settings for the i-th file.
      const body = new FormData()
      for (const part of parts) body.append('file', part.model.file, part.model.name)
      body.append(
        'order',
        JSON.stringify({
          items: parts.map((part) => ({
            materialId: part.material.id,
            colorId: part.colorId,
            qualityId: part.quality.id,
            infill: part.infill,
            quantity: part.quantity,
          })),
          contact,
          address: usingSaved ? undefined : newAddress,
          addressId: usingSaved ? addressId : undefined,
          saveAddress: Boolean(viewer && !usingSaved && saveAddress),
          addressLabel: address.label,
          notes,
        }),
      )
      const res = await fetch('/api/orders', { method: 'POST', body })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409) router.refresh() // the catalog changed: pick up what's offered now
      if (!res.ok) {
        setFieldErrors(data.fieldErrors || {})
        setError(data.error || 'We couldn’t place your order. Please try again.')
        return
      }
      setReceipt({
        ...data.order,
        phone: contact.phone.trim(),
        lines: data.order.items.map((item, i) => ({ ...item, key: i, name: item.fileName })),
      })
      if (viewer) router.refresh()
      jump(3)
    } catch {
      setError('We couldn’t reach the shop. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const contactField = (name, label, attributes = {}) => (
    <Field
      name={'contact.' + name}
      label={label}
      value={contact[name]}
      error={fieldErrors['contact.' + name]}
      onChange={(value) => setContact({ ...contact, [name]: value })}
      required
      {...attributes}
    />
  )
  const addressField = (name, label, attributes = {}) => (
    <Field
      name={'address.' + name}
      label={label}
      value={address[name]}
      error={fieldErrors['address.' + name]}
      onChange={(value) => setAddress({ ...address, [name]: value })}
      {...attributes}
    />
  )

  if (!ordering)
    return (
      <div className="order-page">
        <div className="order-heading">
          <h1>Order a Print</h1>
        </div>
        {shop.orderNotice && <p className="order-notice">{shop.orderNotice}</p>}
        <p>Ordering is paused while we update our materials. Please check back soon.</p>
      </div>
    )

  // Before any file is added, the preview shows the sample in the default color.
  const shown = active || { model: sample || null, color: colorsById[initial.colorId] }
  const previewLabel =
    parts.length > 1
      ? `Model ${parts.indexOf(active) + 1} of ${parts.length}`
      : active && active.model !== sample
        ? 'Your Model'
        : 'Sample Model'

  return (
    <div className="order-page">
      <div className="order-heading">
        <h1 ref={title} tabIndex={-1}>
          {stage === 3 ? 'Order Confirmation' : 'Order a Print'}
        </h1>
        {stage < 3 && <Progress stage={stage} jump={jump} />}
      </div>
      {shop.orderNotice && stage < 3 && <p className="order-notice">{shop.orderNotice}</p>}
      <div className="workbench">
        <Preview
          model={shown.model}
          color={shown.color?.hex}
          transparent={Boolean(shown.color?.translucent)}
          label={previewLabel}
        />
        <section className="options" aria-label="Print Order">
          {stage === 0 && (
            <Upload
              sample={sample}
              add={addFiles}
              addSample={() => append([sample])}
              next={() => jump(1)}
              busy={busy}
              error={error}
              count={parts.length}
              maxMb={shop.maxUploadMb}
            />
          )}
          {stage === 1 && active && (
            <>
              <h2>Print Settings</h2>
              <Parts
                parts={parts}
                active={active}
                select={setActiveId}
                remove={remove}
                add={addFiles}
                busy={busy}
              />
              {error && (
                <p className="failure" role="alert">
                  {error}
                </p>
              )}
              {parts.length > 1 && (
                <div className="row part-heading">
                  <p>
                    Settings for <strong>{active.model.name}</strong>
                  </p>
                  <button
                    className="minor"
                    aria-disabled={allMatch || undefined}
                    title="Use this material, color, layer height and infill for every file"
                    onClick={applyToAll}
                  >
                    {allMatch ? 'All Files Match' : 'Apply to All Files'}
                  </button>
                </div>
              )}
              <fieldset>
                <legend>Material</legend>
                <div
                  className="materials"
                  style={{ '--columns': Math.min(catalog.materials.length === 4 ? 2 : 3, catalog.materials.length) }}
                >
                  {catalog.materials.map((m) => (
                    <button
                      key={m.id}
                      aria-pressed={material === m}
                      onClick={() =>
                        change({
                          materialId: m.id,
                          colorId: m.colorIds.includes(colorId) ? colorId : m.colorIds[0],
                        })
                      }
                    >
                      <strong>{m.name}</strong>
                      <span>
                        {m.compareAtRate > m.rate && <s>{money(m.compareAtRate)}</s>}
                        {money(m.rate)}/g
                      </span>
                    </button>
                  ))}
                </div>
                {material.description && <p>{material.description}</p>}
              </fieldset>
              <div className="print-row finish-row">
                <fieldset>
                  <legend>
                    Color <span>{color?.name}</span>
                  </legend>
                  <div className="swatches">
                    {material.colorIds.map((id) => {
                      const c = colorsById[id]
                      return (
                        <button
                          key={id}
                          aria-label={c.name}
                          title={c.name}
                          className={c.translucent ? 'translucent' : undefined}
                          aria-pressed={colorId === id}
                          style={{ '--paint': c.hex, color: inkOn(c.hex) }}
                          onClick={() => change({ colorId: id })}
                        >
                          {colorId === id && <Check />}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
                <label>
                  Infill
                  <select
                    value={infill}
                    onChange={(e) => change({ infill: Number(e.target.value) })}
                  >
                    {infillOptions(shop).map((percent) => (
                      <option key={percent} value={percent}>
                        {percent}%
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="print-row">
                <label>
                  Layer Height
                  <select
                    value={quality.id}
                    onChange={(e) => change({ qualityId: Number(e.target.value) })}
                  >
                    {catalog.qualities.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.name} · {q.layerHeight.toFixed(2)} mm
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <strong>Quantity</strong>
                  <div className="counter">
                    <button
                      aria-label="Decrease Quantity"
                      disabled={quantity === 1}
                      onClick={() => change({ quantity: quantity - 1 })}
                    >
                      −
                    </button>
                    <output>{quantity}</output>
                    <button
                      aria-label="Increase Quantity"
                      disabled={quantity >= shop.maxQuantity}
                      onClick={() => change({ quantity: quantity + 1 })}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div className="estimate" aria-live="polite">
                {lines.length === 1 ? (
                  <p className="row">
                    <span>
                      <Formula line={lines[0]} />
                    </span>
                    <span>{money(lines[0].lineTotal)}</span>
                  </p>
                ) : (
                  <p className="row">
                    <span>
                      Prints<small> · {lines.length} files</small>
                    </span>
                    <span>{money(sums.subtotal)}</span>
                  </p>
                )}
                <Charges sums={sums} count={lines.length} freeFrom={shop.freeShippingThreshold} />
              </div>
              <button className="primary full" disabled={busy} onClick={() => jump(2)}>
                Review Order <Arrow />
              </button>
              <p className="note">
                * Tentative,{' '}
                {lines.length === 1
                  ? `estimated at ${infill}% infill`
                  : 'estimated from each file’s settings'}
                . Our team will call you to confirm shipping and the final price.
              </p>
            </>
          )}
          {stage === 2 && active && (
            <>
              <div className="row">
                <h2>Review Your Order</h2>
                <button className="minor" onClick={() => jump(1)}>
                  Edit Settings
                </button>
              </div>
              <Summary lines={lines} sums={sums} freeFrom={shop.freeShippingThreshold} />
              {viewer ? (
                <p className="checkout-account">
                  Signed in as <strong>{viewer.email}</strong>. This order will appear in{' '}
                  <Link href="/account">your account</Link>.
                </p>
              ) : (
                <InlineSignIn onDone={() => router.refresh()} />
              )}
              <form method="post" onSubmit={place} noValidate>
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
                })}
                <h3 className="spaced">Delivery Address</h3>
                {viewer && savedAddresses.length > 0 && (
                  <fieldset className="saved-addresses">
                    <legend className="visually-hidden">Saved addresses</legend>
                    {savedAddresses.map((a) => (
                      <label key={a.id} className="address-option">
                        <input
                          type="radio"
                          name="addressId"
                          checked={addressId === a.id}
                          onChange={() => setAddressId(a.id)}
                        />
                        <span>
                          <strong>
                            {a.label || a.fullName}
                            {a.isDefault && <em> · Default</em>}
                          </strong>
                          {a.fullName}, {a.line1}
                          {a.line2 && ', ' + a.line2}, {a.city}, {a.state} {a.pin}
                        </span>
                      </label>
                    ))}
                    <label className="address-option">
                      <input
                        type="radio"
                        name="addressId"
                        checked={!addressId}
                        onChange={() => setAddressId(null)}
                      />
                      <span>
                        <strong>Use a new address</strong>
                      </span>
                    </label>
                  </fieldset>
                )}
                {!usingSaved && (
                  <>
                    {addressField('line1', 'Street Address', {
                      autoComplete: 'address-line1',
                      maxLength: 120,
                      placeholder: 'Building, street and area',
                      required: true,
                    })}
                    {addressField('line2', 'Landmark (Optional)', {
                      autoComplete: 'address-line2',
                      maxLength: 120,
                    })}
                    <div className="two">
                      {addressField('city', 'City', {
                        autoComplete: 'address-level2',
                        maxLength: 60,
                        required: true,
                      })}
                      {addressField('pin', 'PIN Code', {
                        pattern: PIN_PATTERN,
                        inputMode: 'numeric',
                        autoComplete: 'postal-code',
                        maxLength: 6,
                        required: true,
                        title: 'Enter a six-digit Indian PIN code',
                      })}
                    </div>
                    {addressField('state', 'State', {
                      as: 'select',
                      autoComplete: 'address-level1',
                      required: true,
                      children: (
                        <>
                          <option value="">Choose a state</option>
                          {indianStates.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </>
                      ),
                    })}
                    {viewer && (
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={saveAddress}
                          onChange={(e) => setSaveAddress(e.target.checked)}
                        />
                        Save this address to my account
                      </label>
                    )}
                  </>
                )}
                <Field
                  name="notes"
                  label="Notes for the Shop (Optional)"
                  as="textarea"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={setNotes}
                />
                <CallNotice phone={contact.phone.trim()} />
                {shop.checkoutNote && <p className="notice">{shop.checkoutNote}</p>}
                {error && (
                  <p className="failure" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary full" type="submit" disabled={busy}>
                  {busy ? (
                    'Placing Order…'
                  ) : (
                    <span>
                      Place Order · {money(sums.total)}
                      <Tentative />
                    </span>
                  )}{' '}
                  <Arrow />
                </button>
              </form>
            </>
          )}
          {stage === 3 && receipt && (
            <div className="receipt">
              <span className="done">
                <Check />
              </span>
              <h2>Order Placed</h2>
              <p>
                Reference <strong className="reference">{receipt.reference}</strong>
              </p>
              <Summary lines={receipt.lines} sums={receipt} label="Order Total" />
              <p>
                We’ve saved your order and {receipt.lines.length === 1 ? 'file' : 'files'}. Our
                team will call you
                {receipt.phone ? (
                  <>
                    {' '}
                    on <strong>{receipt.phone}</strong>
                  </>
                ) : null}{' '}
                soon to go over shipping charges and confirm the final price before printing. No
                payment has been taken.
              </p>
              <p className="footnote">* Prices are tentative until we confirm them on that call.</p>
              <Link
                className="primary full"
                href={
                  viewer
                    ? `/account/orders/${receipt.reference}`
                    : `/orders/track?ref=${receipt.reference}`
                }
              >
                {viewer ? 'View Your Order' : 'Track This Order'} <Arrow />
              </Link>
              <button className="text-link" onClick={startOver}>
                Start Another Print
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
