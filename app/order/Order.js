'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Arrow } from '../Interior'
import { Tentative } from '../OrderView'
import { readModel } from './mesh'
import Preview from './Preview'
import { defaultInfill, defaultQuality, estimate, infillOptions, money } from '@/lib/pricing'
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

function Upload({ load, busy, sample, error, model, maxMb }) {
  const input = useRef(null)
  const [dragging, setDragging] = useState(false)
  function take(files) {
    if (!busy && files.length) load(files[0], files.length)
  }
  return (
    <>
      <h2>Upload Your STL</h2>
      <p>Start with a 3D model to get a print estimate.</p>
      <input
        ref={input}
        type="file"
        aria-label="Upload STL File"
        hidden
        accept=".stl"
        onChange={(e) => {
          take(e.target.files)
          e.target.value = ''
        }}
      />
      <button
        className={'dropzone' + (dragging ? ' over' : '')}
        disabled={busy}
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
        <strong>{busy ? 'Reading Model…' : 'Drop an STL File Here'}</strong>
        <span>One file up to {maxMb} MB · Units in mm</span>
        <span className="choose">Choose File</span>
      </button>
      {error && (
        <p className="failure" role="alert">
          {error}
        </p>
      )}
      {model ? (
        <button className="primary full" disabled={busy} onClick={() => load(model)}>
          Continue with This Model <Arrow />
        </button>
      ) : (
        sample !== false && (
          <button className="sample-link" disabled={busy || !sample} onClick={() => load(sample)}>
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
        Your file is only uploaded when you place an order.
      </p>
    </>
  )
}

function PriceBreakdown({ line, price, label = 'Estimated Total', freeFrom }) {
  return (
    <>
      <p className="row">
        <span>
          ~{price.grams} g × {money(line.rate)}/g
          {price.multiplier !== 1 && <> × {price.multiplier}</>} × {line.quantity}{' '}
          {line.quantity === 1 ? 'print' : 'prints'}
        </span>
        <span>{money(price.lineTotal)}</span>
      </p>
      {price.setupFee > 0 && (
        <p className="row">
          <span>Setup &amp; Printer Time</span>
          <span>{money(price.setupFee)}</span>
        </p>
      )}
      <p className="row">
        <span>
          Shipping
          {price.shipping > 0 && freeFrom != null && <small> · Free over {money(freeFrom)}</small>}
        </span>
        <span>{price.shipping ? money(price.shipping) : 'Free'}</span>
      </p>
      <div className="row">
        <strong>{label}</strong>
        <b>
          {money(price.total)}
          <Tentative />
        </b>
      </div>
    </>
  )
}

function Summary({ line, price, label, freeFrom }) {
  return (
    <div className="summary">
      <div className="row">
        <strong>
          {line.material} · {line.color}
        </strong>
        <span>{line.infill}% Infill</span>
      </div>
      <div className="row">
        <span>Layer Height</span>
        <span>
          {line.quality} · {line.layerHeight.toFixed(2)} mm
        </span>
      </div>
      <PriceBreakdown line={line} price={price} label={label} freeFrom={freeFrom} />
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

export default function Order({ catalog, viewer, savedAddresses = [] }) {
  const router = useRouter()
  const { settings: shop } = catalog
  const initial = useMemo(() => initialSettings(catalog), [catalog])
  const [stage, setStage] = useState(0),
    [sample, setSample] = useState(null),
    [model, setModel] = useState(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [settings, setSettings] = useState(initial)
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
  const { material, quality, colorId, quantity, infill } = resolve(catalog, settings, initial)
  const color = colorsById[colorId]
  const selection = material && quality && { material, quality, quantity, infill }
  const price = model && selection && estimate(model, selection, shop)
  const line = selection && {
    material: material.name,
    color: color?.name,
    quality: quality.name,
    layerHeight: quality.layerHeight,
    infill,
    quantity,
    rate: material.rate,
  }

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

  function change(patch) {
    setSettings((s) => ({ ...s, ...patch }))
  }
  function jump(i) {
    setStage(i)
    setError('')
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }
  async function load(file, count) {
    setError('')
    if (count > 1) {
      setError('Please choose just one STL file.')
      return
    }
    setBusy(true)
    try {
      const next =
        file === sample || file === model ? file : await readModel(file, shop.maxUploadMb)
      if (next !== model) setSettings(initial)
      setModel(next)
      jump(1)
    } catch (err) {
      setError(
        err instanceof RangeError
          ? 'This STL file appears to be damaged.'
          : err.message || 'Unable to open this STL.',
      )
    } finally {
      setBusy(false)
    }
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
      const body = new FormData()
      body.append('file', model.file, model.name)
      body.append(
        'order',
        JSON.stringify({
          materialId: material.id,
          colorId: color.id,
          qualityId: quality.id,
          infill,
          quantity,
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
      const { item } = data.order
      setReceipt({
        ...data.order,
        phone: contact.phone.trim(),
        line: {
          material: item.material,
          color: item.color,
          quality: item.quality,
          layerHeight: item.layerHeight,
          infill: item.infill,
          quantity: item.quantity,
          rate: item.rate,
        },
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

  if (!catalog.materials.length || !catalog.qualities.length)
    return (
      <div className="order-page">
        <div className="order-heading">
          <h1>Order a Print</h1>
        </div>
        {shop.orderNotice && <p className="order-notice">{shop.orderNotice}</p>}
        <p>Ordering is paused while we update our materials. Please check back soon.</p>
      </div>
    )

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
          model={model || sample || null}
          color={color?.hex}
          transparent={Boolean(color?.translucent)}
          sample={!model || model === sample}
        />
        <section className="options" aria-label="Print Order">
          {stage === 0 && (
            <Upload
              sample={sample}
              load={load}
              busy={busy}
              error={error}
              model={model}
              maxMb={shop.maxUploadMb}
            />
          )}
          {stage === 1 && (
            <>
              <div className="row">
                <h2>Print Settings</h2>
                <button
                  className="minor"
                  onClick={() => {
                    setModel(null)
                    setSettings(initial)
                    jump(0)
                  }}
                >
                  Change File
                </button>
              </div>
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
                <PriceBreakdown line={line} price={price} freeFrom={shop.freeShippingThreshold} />
              </div>
              <button className="primary full" onClick={() => jump(2)}>
                Review Order <Arrow />
              </button>
              <p className="note">
                * Tentative, estimated at {infill}% infill. Our team will call you to confirm
                shipping and the final price.
              </p>
            </>
          )}
          {stage === 2 && (
            <>
              <div className="row">
                <h2>Review Your Order</h2>
                <button className="minor" onClick={() => jump(1)}>
                  Edit Settings
                </button>
              </div>
              <Summary line={line} price={price} freeFrom={shop.freeShippingThreshold} />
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
                      Place Order · {money(price.total)}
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
              <Summary
                line={receipt.line}
                price={{ ...receipt.item, ...receipt }}
                label="Order Total"
              />
              <p>
                We’ve saved your order and file. Our team will call you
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
              <button
                className="text-link"
                onClick={() => {
                  setModel(null)
                  setSettings(initial)
                  setReceipt(null)
                  setNotes('')
                  jump(0)
                }}
              >
                Start Another Print
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
