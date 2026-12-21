'use client'

import { useState, useEffect, useRef, useMemo, useId } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { Arrow } from '../Interior'
import NavLink from '../NavLink'
import { readModel } from './mesh'
import { uploadFiles, UploadError } from './upload'
import { loadAgain } from './again'
import {
  Agreement,
  Check,
  Cross,
  Field,
  InlineSignIn,
  OrderPaths,
  Phone,
  Plus,
  Progress,
  confirmLeave,
} from './shared'
import Attachments, { AttachedFiles, useAttachments } from './Attachments'
import sampleUrl from './twist-vase.stl.gz'
import { MAX_MODELS, defaultInfill, defaultQuality, infillOptions } from '@/lib/pricing'
import { inkOn } from '@/lib/swatch'
import { ModelLinkError, modelSiteList, parseModelLink } from '@/lib/model-links'
import {
  PIN_PATTERN,
  formatPhone,
  hasErrors,
  indianStates,
  validateAddress,
  validateContact,
} from '@/lib/validate'
import { isViewableImage } from '@/lib/attachment-types'

// Keep Three.js out of the form bundle and out of other pages' prefetches.
const Preview = dynamic(() => import('./Preview'), {
  ssr: false,
  loading: () => <div className="preview" aria-busy="true" />,
})

async function sampleBlob(signal) {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const res = await fetch(sampleUrl, { signal })
      if (res.ok) return await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).blob()
    } catch {
      signal.throwIfAborted()
    }
  }
  const res = await fetch('/twist-vase.stl', { signal })
  if (!res.ok) throw new Error('Sample unavailable')
  return res.blob()
}

function LinkIcon({ size = 16 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7.5 10.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-.7.7M10.5 7.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l.7-.7" />
    </svg>
  )
}

// Marks a link that opens another site in a new tab.
function External() {
  return (
    <svg
      aria-hidden="true"
      width="12"
      height="12"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10 3.5h4.5V8M14.5 3.5 8 10M12.5 11v3.5h-9v-9H7" />
    </svg>
  )
}

// Every order gets a call from the shop to go over the price and shipping.
function CallNotice({ phone }) {
  return (
    <div className="call-notice">
      <Phone />
      <div>
        <strong>Expect a Call from Our Team</strong>
        <p>
          Soon after you place your order, we’ll call you
          {phone ? (
            <>
              {' '}
              on <b>{phone}</b>
            </>
          ) : null}{' '}
          to go over the price and shipping charges before anything is printed.
        </p>
      </div>
    </div>
  )
}

function Tag() {
  return (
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
      <path d="M3 12.6V4a1 1 0 0 1 1-1h8.6a1 1 0 0 1 .7.3l7.4 7.4a1 1 0 0 1 0 1.4l-8.6 8.6a1 1 0 0 1-1.4 0l-7.4-7.4a1 1 0 0 1-.3-.7Z" />
      <circle cx="8" cy="8" r="1.4" />
    </svg>
  )
}

// Shown once models are added: the page has no prices. Our team checks every
// model, uploaded or linked, and sets the order's price.
function PriceNotice({ count }) {
  return (
    <div className="call-notice price-notice" role="note">
      <Tag />
      <div>
        <strong>Prices Will Be Updated by Our Team</strong>
        <p>
          We’ll check your {count === 1 ? 'model' : 'models'} and share the price, with shipping,
          before anything is printed. Nothing is charged now.
        </p>
      </div>
    </div>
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

// Takes a link to a model page on a site like Printables or Thingiverse, for a
// model the customer found online. We don't download it here: the shop fetches
// the files and our team prices it.
function LinkForm({ onAdd, disabled, label, onCancel, autoFocus }) {
  const id = useId()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    if (disabled) return
    let link
    try {
      link = parseModelLink(value)
    } catch (err) {
      if (!(err instanceof ModelLinkError)) throw err
      setError(err.message)
      return
    }
    setValue('')
    setError('')
    onAdd(link)
  }
  return (
    <form className="link-form" onSubmit={submit} noValidate>
      <div className="row">
        <label htmlFor={id}>{label}</label>
        {onCancel && (
          <button type="button" className="minor" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
      <div className="link-field">
        <input
          id={id}
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="printables.com/model/…"
          autoFocus={autoFocus}
          value={value}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={id + '-hint'}
          onChange={(e) => {
            setValue(e.target.value)
            if (error) setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && onCancel) onCancel()
          }}
        />
        <button type="submit" disabled={disabled}>
          Add
        </button>
      </div>
      {error ? (
        <small className="field-error" id={id + '-hint'} role="alert">
          {error}
        </small>
      ) : (
        <small className="link-hint" id={id + '-hint'}>
          From {modelSiteList}. Our team will check the model and update the price.
        </small>
      )}
    </form>
  )
}

// The way in for customers without a printable file: design, prototyping and
// engineering samples start from a brief instead of a model.
function ProjectLink({ onClick }) {
  return (
    <NavLink href="/order/project" className="project-link" onClick={onClick}>
      <span className="project-link-icon">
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
          <path d="m4 20 4.2-1L19 8.2a2.1 2.1 0 0 0-3-3L5.1 15.9zM14.5 6.7l3 3" />
        </svg>
      </span>
      <span className="project-link-text">
        <strong>No 3D File?</strong>
        <small>
          We also do design &amp; CAD, prototyping and engineering samples. Tell us what you need
          and we’ll call you with a quote.
        </small>
      </span>
      <Arrow />
    </NavLink>
  )
}

function Upload({ add, addLink, addSample, next, busy, sample, error, count, maxMb, leave }) {
  return (
    <>
      <h2>Add Your Models</h2>
      <p>
        Upload STLs or paste a link to a model you found online. Our team will check your models
        and update the price.
      </p>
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
          Up to {MAX_MODELS} files, {maxMb} MB each · Units in mm
        </span>
        <span className="choose">Choose Files</span>
      </FileDrop>
      <LinkForm label="Or Paste a Model Link" onAdd={addLink} disabled={busy} />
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
      <ProjectLink onClick={leave} />
    </>
  )
}

function Repeat() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 11V9a4 4 0 0 1 4-4h11m-3-3 3 3-3 3M20 13v2a4 4 0 0 1-4 4H5m3 3-3-3 3-3" />
    </svg>
  )
}

// Print again: stands in for the upload step while a past order's models load.
function Restoring({ reference }) {
  return (
    <div className="restoring">
      <h2>Print Again</h2>
      <p role="status">
        Loading the models and settings from <strong className="reference">{reference}</strong>…
      </p>
      <div className="restoring-bar" aria-hidden="true" />
    </div>
  )
}

// Print again: where the models came from, and anything that couldn't come
// back as it was (a file that's gone, an option the shop no longer offers).
function AgainNote({ reference, notes }) {
  return (
    <div className="again-note" role="status">
      <Repeat />
      <div>
        <strong>
          Printing Again from <span className="reference">{reference}</span>
        </strong>
        <p>
          Same files and settings as last time. Change anything you like or add more models. Our
          team will update the price.
        </p>
        {notes.length > 0 && (
          <ul>
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

// The models in the order, uploaded or linked. Picking one shows its settings
// and its preview.
function Parts({ parts, active, select, remove, add, addLink, busy }) {
  const [linking, setLinking] = useState(false)
  return (
    <div className="parts">
      <ul aria-label="Models in This Order">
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
                <strong>{part.name}</strong>
                <small>
                  {part.link && <>{part.link.site} · </>}
                  {part.material.name} · {part.color.name} · {part.quantity}{' '}
                  {part.quantity === 1 ? 'print' : 'prints'}
                </small>
              </span>
            </button>
            <button
              className="part-remove"
              aria-label={`Remove ${part.name}`}
              title="Remove"
              disabled={busy}
              onClick={() => remove(part.id)}
            >
              <Cross />
            </button>
          </li>
        ))}
      </ul>
      {parts.length < MAX_MODELS &&
        (linking ? (
          // Opened on request, so the field takes focus for the paste.
          <LinkForm
            label="Model Link"
            autoFocus
            disabled={busy}
            onAdd={(link) => {
              setLinking(false)
              addLink(link)
            }}
            onCancel={() => setLinking(false)}
          />
        ) : (
          <div className="add-row">
            <FileDrop className="add-files" label="Add STL Files" onFiles={add} disabled={busy}>
              <Plus />
              {busy ? 'Reading Models…' : 'Add Files'}
              <small>or drop them here</small>
            </FileDrop>
            <button
              type="button"
              className="add-link"
              disabled={busy}
              onClick={() => setLinking(true)}
            >
              <LinkIcon />
              Paste a Link
            </button>
          </div>
        ))}
    </div>
  )
}

// Stands in for the 3D preview when the selected model is a link: nothing has
// been downloaded, so there's nothing to render. The disc shows the chosen color.
function LinkPreview({ link, color, label }) {
  const paint = color?.hex || '#d9d9d5'
  return (
    <div className="preview link-preview">
      <span className="preview-label">{label}</span>
      <div className="link-card">
        <span
          className={'link-disc' + (color?.translucent ? ' translucent' : '')}
          style={{ '--paint': paint, color: inkOn(paint) }}
        >
          <LinkIcon size={28} />
        </span>
        <strong>{link.name}</strong>
        <p>
          Linked from {link.site}. We’ll download the files and check the model. Our team will
          update the price.
        </p>
        <a className="text-link" href={link.url} target="_blank" rel="noopener noreferrer">
          Open on {link.site} <External />
        </a>
      </div>
    </div>
  )
}

// Every model with its settings. No prices: our team sets the order's price.
function Summary({ lines }) {
  return (
    <div className="summary">
      <ul className="summary-lines">
        {lines.map((line) => (
          <li key={line.key}>
            <div className="row">
              <strong className="line-name">{line.name}</strong>
            </div>
            <p>
              {line.material} · {line.color} · {line.quality} {line.layerHeight.toFixed(2)} mm ·{' '}
              {line.infill}% infill
            </p>
            <p>
              {line.quantity} {line.quantity === 1 ? 'print' : 'prints'}
              {line.link && (
                <>
                  {' · '}
                  <a className="line-link" href={line.link} target="_blank" rel="noopener noreferrer">
                    Linked from {line.site} <External />
                  </a>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
      <div className="row on-call-total">
        <strong>Price</strong>
        <span className="on-call">Updated by our team</span>
      </div>
    </div>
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

const listed = (words) =>
  words.length < 2 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

// Print again: what a model can't have as last time because the shop no longer
// offers it (or not in the material it falls back to), as a line for the
// customer, or null when nothing changed. entry: { name, settings, was } from
// loadAgain.
function withdrawn(catalog, entry, initial) {
  const { settings, was } = entry
  const now = resolve(catalog, settings, initial)
  const layers = (name, height) => `${name} (${height.toFixed(2)} mm)`
  const swaps = []
  if (now.material?.id !== settings.materialId) swaps.push([was.material, now.material?.name])
  if (now.colorId !== settings.colorId)
    swaps.push([was.color, catalog.colors.find((c) => c.id === now.colorId)?.name])
  if (now.quality?.id !== settings.qualityId)
    swaps.push([layers(was.quality, was.layerHeight), layers(now.quality.name, now.quality.layerHeight)])
  if (now.infill !== settings.infill) swaps.push([`${settings.infill}% infill`, `${now.infill}%`])
  if (!swaps.length) return null
  const then = listed(swaps.map(([before]) => before))
  const picked = listed(swaps.map(([, after]) => after))
  return `${entry.name}: ${then} ${swaps.length === 1 ? 'isn’t' : 'aren’t'} available now, so we’ve picked ${picked}.`
}

// A model's line in the shape Summary shows, for the review and the receipt alike.
const lineOf = (part) => ({
  key: part.id,
  name: part.name,
  link: part.link?.url,
  site: part.link?.site,
  material: part.material.name,
  color: part.color.name,
  quality: part.quality.name,
  layerHeight: part.quality.layerHeight,
  infill: part.infill,
  quantity: part.quantity,
})

const readError = (err) =>
  err instanceof RangeError
    ? 'This STL file appears to be damaged.'
    : err.message || 'Unable to open this STL.'

const steps = ['Upload', 'Configure', 'Review']
const NOTES_MAX = 1000
const sizeOf = (files) => files.reduce((sum, file) => sum + file.size, 0)

// again: a past print order to fill the page in from ({ reference, items }
// from getReorder in lib/reorder.js), or null.
export default function Order({ catalog, viewer, savedAddresses = [], again = null }) {
  const router = useRouter()
  const { settings: shop } = catalog
  const initial = useMemo(() => initialSettings(catalog), [catalog])
  const [stage, setStage] = useState(0),
    [sample, setSample] = useState(null)
  // The models in this order, each with its own print settings:
  // [{ id, name, model, link, settings, upload, stored }]. An STL has `model`
  // (from readModel), and `upload` (its upload id) once it's uploaded, or
  // `stored` (its file id) when it comes from a past order and is already
  // stored; a linked model has `link` (from parseModelLink) instead.
  const [items, setItems] = useState([]),
    [activeId, setActiveId] = useState(null)
  const nextId = useRef(0)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  // While placing the order: the share of the files uploaded so far, 0–1.
  const [uploading, setUploading] = useState(null)
  const [contact, setContact] = useState({ name: viewer?.name || '', email: '', phone: '' })
  const [address, setAddress] = useState({})
  const [addressId, setAddressId] = useState(null)
  const [saveAddress, setSaveAddress] = useState(true)
  const [notes, setNotes] = useState('')
  // Reference files for the shop (photos of where the part fits, drawings),
  // each with `upload` once it's uploaded, like models.
  const [attachments, setAttachments] = useAttachments()
  const [fieldErrors, setFieldErrors] = useState({})
  const [receipt, setReceipt] = useState(null)
  const title = useRef(null)
  // Leaving drops the models picked on this page, so ask first.
  const leaving = items.length ? 'Leave this order? The models you’ve added won’t be kept.' : null

  const colorsById = useMemo(
    () => Object.fromEntries(catalog.colors.map((c) => [c.id, c])),
    [catalog.colors],
  )
  const ordering = catalog.materials.length > 0 && catalog.qualities.length > 0
  // Print again: true while the past order's models load, then where they
  // came from and what changed ({ reference, notes }) until the order is reset.
  const [restoring, setRestoring] = useState(Boolean(again) && ordering)
  const [againNote, setAgainNote] = useState(null)
  // Each model's choices, kept valid against the current catalog.
  const parts = ordering
    ? items.map((item) => {
        const choice = resolve(catalog, item.settings, initial)
        return {
          ...item,
          ...choice,
          color: colorsById[choice.colorId],
        }
      })
    : []
  // The file being edited and previewed.
  const active = parts.find((part) => part.id === activeId) || parts[0] || null
  const { material, quality, colorId, color, quantity, infill } = active || {}
  const lines = parts.map(lineOf)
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
    if (!ordering) return
    const abort = new AbortController()
    sampleBlob(abort.signal)
      .then((blob) => readModel(new File([blob], 'Twist vase.stl'), shop.maxUploadMb))
      .then((model) => {
        if (!abort.signal.aborted) setSample(model)
      })
      .catch(() => {
        if (!abort.signal.aborted) setSample(false)
      })
    return () => abort.abort()
  }, [ordering, shop.maxUploadMb])

  // Print again: fill the order in from the past order's models, each with the
  // settings chosen then. Keyed on the reference, so refreshing the page's
  // data after the order is placed doesn't add them a second time.
  const againRef = again?.reference
  useEffect(() => {
    if (!againRef || !ordering) return
    const abort = new AbortController()
    loadAgain(again, abort.signal).then(
      ({ entries, problems }) => {
        setRestoring(false)
        if (!entries.length) {
          setError(problems.join('\n'))
          return
        }
        const added = entries.map(({ was, ...entry }) => ({ id: ++nextId.current, ...entry }))
        const changed = entries.map((entry) => withdrawn(catalog, entry, initial)).filter(Boolean)
        setItems(added)
        setActiveId(added[0].id)
        setAgainNote({ reference: againRef, notes: [...problems, ...changed] })
        jump(1)
      },
      () => {}, // aborted: the page moved on
    )
    return () => abort.abort()
  }, [againRef, ordering]) // only a different order to print again loads again

  function jump(i) {
    setStage(i)
    setError('')
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }

  // Adds models ({ name, model } or { name, link }) to the order and selects the
  // first new one. Models added to an order start from the selected model's
  // settings (quantity 1), so a batch in one material and color only needs
  // choosing once.
  function append(entries, problems = []) {
    const base = active
      ? {
          materialId: material.id,
          colorId,
          qualityId: quality.id,
          infill,
          quantity: 1,
        }
      : initial
    const added = entries.map((entry) => ({ id: ++nextId.current, ...entry, settings: base }))
    if (added.length) {
      setItems((list) => [...list, ...added])
      setActiveId(added[0].id)
      if (stage === 0) jump(1)
    }
    setError(problems.join('\n'))
  }
  async function addFiles(files) {
    const room = Math.max(0, MAX_MODELS - items.length)
    const models = [],
      problems = []
    setError('')
    setBusy(true)
    try {
      for (const file of files.slice(0, room)) {
        try {
          const model = await readModel(file, shop.maxUploadMb)
          models.push({ name: model.name, model })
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
        `An order can include up to ${MAX_MODELS} models, so ${skipped} ${skipped === 1 ? 'file wasn’t' : 'files weren’t'} added.`,
      )
    append(models, problems)
  }
  // link: a checked model link from parseModelLink.
  function addLink(link) {
    if (items.length >= MAX_MODELS) {
      setError(`An order can include up to ${MAX_MODELS} models.`)
      return
    }
    append([{ name: link.name, link }])
  }
  function remove(id) {
    const index = items.findIndex((item) => item.id === id)
    const rest = items.filter((item) => item.id !== id)
    setItems(rest)
    setError('')
    if (!rest.length) {
      setActiveId(null)
      setAgainNote(null)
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
    setAttachments([])
    setAgainNote(null)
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
      // Upload the STLs, then the reference files, straight to storage first.
      // Files uploaded by an earlier attempt keep their upload, so fixing a
      // detail doesn't upload them again. One progress figure covers both.
      const uploads = new Map(parts.filter((part) => part.upload).map((part) => [part.id, part.upload]))
      const attached = new Map(attachments.filter((file) => file.upload).map((file) => [file.id, file.upload]))
      // Models from a past order are already stored, so they aren't uploaded.
      const pending = parts.filter((part) => part.model && !part.upload && !part.stored)
      const pendingFiles = attachments.filter((file) => !file.upload)
      const models = pending.map((part) => part.model.file)
      const total = sizeOf(models) + sizeOf(pendingFiles)
      let done = 0
      const progress = (bytes) => (fraction) => setUploading((done + fraction * bytes) / total)
      if (total) setUploading(0)
      if (pending.length) {
        const ids = await uploadFiles(models, progress(sizeOf(models)))
        done += sizeOf(models)
        pending.forEach((part, i) => uploads.set(part.id, ids[i]))
        setItems((list) =>
          list.map((item) => (uploads.has(item.id) ? { ...item, upload: uploads.get(item.id) } : item)),
        )
      }
      if (pendingFiles.length) {
        const ids = await uploadFiles(
          pendingFiles.map((file) => file.file),
          progress(sizeOf(pendingFiles)),
          { purpose: 'attachment' },
        )
        pendingFiles.forEach((file, i) => attached.set(file.id, ids[i]))
        setAttachments((list) =>
          list.map((file) => (attached.has(file.id) ? { ...file, upload: attached.get(file.id) } : file)),
        )
      }
      setUploading(null)
      // items[i] holds the settings for the i-th model, plus its upload id and
      // file name, its stored file id if it comes from a past order, or its
      // link if it's a linked model.
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: parts.map((part) => ({
            ...(part.link
              ? { link: part.link.url }
              : part.stored
                ? { file: part.stored, name: part.name }
                : { upload: uploads.get(part.id), name: part.name }),
            materialId: part.material.id,
            colorId: part.colorId,
            qualityId: part.quality.id,
            infill: part.infill,
            quantity: part.quantity,
          })),
          attachments: attachments.map((file) => ({ upload: attached.get(file.id), name: file.name })),
          contact,
          address: usingSaved ? undefined : newAddress,
          addressId: usingSaved ? addressId : undefined,
          saveAddress: Boolean(viewer && !usingSaved && saveAddress),
          addressLabel: address.label,
          notes,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409) router.refresh() // the catalog changed: pick up what's offered now
      // An upload is gone (it expired): upload every file again next time.
      if (res.status === 410) {
        setItems((list) => list.map(({ upload, ...item }) => item))
        setAttachments((list) => list.map(({ upload, ...file }) => file))
      }
      if (!res.ok) {
        setFieldErrors(data.fieldErrors || {})
        setError(data.error || 'We couldn’t place your order. Please try again.')
        return
      }
      setReceipt({
        ...data.order,
        phone: contact.phone.trim(),
        lines: data.order.items.map((item, i) => ({ ...item, key: i, name: item.fileName })),
        // The server answers in the order the files were sent, so the
        // previews already in the page can stand in for the stored images.
        attachments: (data.order.attachments || []).map((file, i) => ({
          ...file,
          preview: isViewableImage(file.contentType) ? attachments[i]?.preview : null,
        })),
      })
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
          <div className="order-title">
            <OrderPaths current="print" />
            <h1>Order a Print</h1>
          </div>
        </div>
        {shop.orderNotice && <p className="order-notice">{shop.orderNotice}</p>}
        <p>Print orders are paused while we update our materials. Please check back soon.</p>
        {/* Design and project requests don't depend on the catalog. */}
        <div className="paused-project">
          <ProjectLink />
        </div>
      </div>
    )

  // Before any model is added, the preview shows the sample in the default
  // color, except while a past order's models load.
  const shown = active || {
    model: restoring ? null : sample || null,
    color: colorsById[initial.colorId],
  }
  const previewLabel = restoring
    ? 'Your Models'
    : parts.length > 1
      ? `Model ${parts.indexOf(active) + 1} of ${parts.length}`
      : active?.link
        ? 'Linked Model'
        : active && active.model !== sample
          ? 'Your Model'
          : 'Sample Model'

  return (
    <div className="order-page">
      <div className="order-heading">
        <div className="order-title">
          {stage < 3 && <OrderPaths current="print" warn={leaving} />}
          <h1 ref={title} tabIndex={-1}>
            {stage === 3 ? 'Order Confirmation' : 'Order a Print'}
          </h1>
        </div>
        {stage < 3 && <Progress steps={steps} stage={stage} jump={jump} />}
      </div>
      {shop.orderNotice && stage < 3 && <p className="order-notice">{shop.orderNotice}</p>}
      <div className="workbench">
        {shown.link ? (
          <LinkPreview link={shown.link} color={shown.color} label={previewLabel} />
        ) : (
          <Preview
            model={shown.model}
            color={shown.color?.hex}
            transparent={Boolean(shown.color?.translucent)}
            label={previewLabel}
          />
        )}
        <section className="options" aria-label="Print Order">
          {stage === 0 && restoring && <Restoring reference={again.reference} />}
          {stage === 0 && !restoring && (
            <Upload
              sample={sample}
              add={addFiles}
              addLink={addLink}
              addSample={() => append([{ name: sample.name, model: sample }])}
              next={() => jump(1)}
              busy={busy}
              error={error}
              count={parts.length}
              maxMb={shop.maxUploadMb}
              leave={confirmLeave(leaving)}
            />
          )}
          {stage === 1 && active && (
            <>
              <h2>Print Settings</h2>
              {againNote && <AgainNote {...againNote} />}
              <Parts
                parts={parts}
                active={active}
                select={setActiveId}
                remove={remove}
                add={addFiles}
                addLink={addLink}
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
                    Settings for <strong>{active.name}</strong>
                  </p>
                  <button
                    className="minor"
                    aria-disabled={allMatch || undefined}
                    title="Use this material, color, layer height and infill for every model"
                    onClick={applyToAll}
                  >
                    {allMatch ? 'All Models Match' : 'Apply to All Models'}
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
              <PriceNotice count={parts.length} />
              <button className="primary full" disabled={busy} onClick={() => jump(2)}>
                Review Order <Arrow />
              </button>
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
              <Summary lines={lines} />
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
                    <legend className="visually-hidden">Saved Addresses</legend>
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
                  rows={3}
                  maxLength={NOTES_MAX}
                  placeholder="How it’ll be used, the finish you’re after, a date you need it by…"
                  value={notes}
                  error={fieldErrors.notes}
                  hint={
                    notes.length > NOTES_MAX * 0.8 &&
                    `${(NOTES_MAX - notes.length).toLocaleString('en-IN')} characters left`
                  }
                  onChange={setNotes}
                />
                <Attachments
                  compact
                  label="Reference Files (Optional)"
                  hint="Photos of where the part fits, a sketch or a drawing."
                  items={attachments}
                  setItems={(update) => {
                    setAttachments(update)
                    setFieldErrors(({ attachments, ...rest }) => rest)
                  }}
                  maxMb={shop.maxUploadMb}
                  disabled={busy}
                  error={fieldErrors.attachments}
                />
                <CallNotice phone={contact.phone.trim()} />
                {shop.checkoutNote && <p className="notice">{shop.checkoutNote}</p>}
                {error && (
                  <p className="failure" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary full" type="submit" disabled={busy}>
                  {uploading !== null ? (
                    `Uploading Files… ${Math.floor(uploading * 100)}%`
                  ) : busy ? (
                    'Placing Order…'
                  ) : (
                    'Place Order'
                  )}{' '}
                  <Arrow />
                </button>
                <Agreement action="placing this order" />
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
              <Summary lines={receipt.lines} />
              {receipt.attachments.length > 0 && (
                <div className="receipt-files">
                  <h3>Reference Files</h3>
                  <AttachedFiles files={receipt.attachments} label="Reference Files" />
                </div>
              )}
              <p>
                We’ve saved your order. Our team will call you
                {receipt.phone ? (
                  <>
                    {' '}
                    on <strong>{receipt.phone}</strong>
                  </>
                ) : null}{' '}
                soon. Prices will be updated by our team once we’ve checked your models, and we’ll
                confirm the price and shipping with you before printing. No payment has been taken.
              </p>
              <Link
                className="primary full"
                prefetch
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
