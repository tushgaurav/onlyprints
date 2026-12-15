'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Arrow } from '../Interior'
import { readModel } from './mesh'
import Preview from './Preview'
import { materials, qualities, colors, estimate, money } from './estimate'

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

function Upload({ load, busy, sample, error, model }) {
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
        <span>One file up to 25 MB · Units in mm</span>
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
        Your file stays on this device.
      </p>
    </>
  )
}
function PriceBreakdown({ settings, price }) {
  const { material, quantity } = settings
  return (
    <>
      <p className="row">
        <span>
          ~{price.grams} g × {money(material.rate)}/g × {quantity}{' '}
          {quantity === 1 ? 'print' : 'prints'}
        </span>
        <span>{money(price.subtotal)}</span>
      </p>
      <p className="row">
        <span>Setup &amp; Printer Time</span>
        <span>{money(price.setupFee)}</span>
      </p>
      <div className="row">
        <strong>Estimated Total</strong>
        <b>{money(price.total)}</b>
      </div>
    </>
  )
}

function Summary({ settings, price }) {
  const { material, color, quality, infill } = settings
  return (
    <div className="summary">
      <div className="row">
        <strong>
          {material.name} · {color}
        </strong>
        <span>{infill}% Infill</span>
      </div>
      <div className="row">
        <span>Layer Height</span>
        <span>
          {quality.name} · {quality.layer.toFixed(2)} mm
        </span>
      </div>
      <PriceBreakdown settings={settings} price={price} />
    </div>
  )
}

const infillOptions = Array.from({ length: 21 }, (_, i) => i * 5)
const initial = {
  material: materials[0],
  color: 'White',
  quality: qualities[1],
  quantity: 1,
  infill: 20,
}
export default function Order() {
  const [stage, setStage] = useState(0),
    [sample, setSample] = useState(null),
    [model, setModel] = useState(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [settings, setSettings] = useState(initial)
  const [details, setDetails] = useState({})
  const [receipt, setReceipt] = useState('')
  const title = useRef(null)
  const { material, quality, color, quantity, infill } = settings
  const price = model && estimate(model, material, quantity, infill)
  useEffect(() => {
    const abort = new AbortController()
    fetch('/twist-vase.stl', { signal: abort.signal })
      .then((res) => {
        if (!res.ok) throw new Error()
        return res.blob()
      })
      .then((blob) => readModel(new File([blob], 'Twist vase.stl')))
      .then(setSample)
      .catch(() => {
        if (!abort.signal.aborted) setSample(false)
      })
    return () => abort.abort()
  }, [])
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
      const next = file === sample || file === model ? file : await readModel(file)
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
  function place(event) {
    event.preventDefault()
    setReceipt(
      'OP-' +
        crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0').toUpperCase(),
    )
    setDetails({})
    jump(3)
  }
  function field(name, label, attributes = {}) {
    return (
      <label>
        {label}
        <input
          name={name}
          value={details[name] || ''}
          required
          autoComplete="off"
          maxLength={120}
          pattern=".*\S.*"
          {...attributes}
          onChange={(e) => setDetails({ ...details, [name]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <div className="order-page">
      <div className="order-heading">
        <h1 ref={title} tabIndex={-1}>
          {stage === 3 ? 'Order Confirmation' : 'Order a Print'}
        </h1>
        {stage < 3 && <Progress stage={stage} jump={jump} />}
      </div>
      <div className="workbench">
        <Preview
          model={model || sample || null}
          color={colors[color]}
          transparent={color === 'Milky White'}
          sample={!model || model === sample}
        />
        <section className="options" aria-label="Print Order">
          {stage === 0 && (
            <Upload sample={sample} load={load} busy={busy} error={error} model={model} />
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
                <div className="materials">
                  {materials.map((m) => (
                    <button
                      key={m.name}
                      aria-pressed={material === m}
                      onClick={() =>
                        change({
                          material: m,
                          color: m.colors.includes(color) ? color : m.colors[0],
                        })
                      }
                    >
                      <strong>{m.name}</strong>
                      <span>
                        {m.originalRate && <s>{money(m.originalRate)}</s>}
                        {money(m.rate)}/g
                      </span>
                    </button>
                  ))}
                </div>
                <p>{material.usage}</p>
              </fieldset>
              <div className="print-row finish-row">
                <fieldset>
                  <legend>
                    Color <span>{color}</span>
                  </legend>
                  <div className="swatches">
                    {material.colors.map((name) => (
                      <button
                        key={name}
                        aria-label={name}
                        title={name}
                        className={name === 'Milky White' ? 'milky' : undefined}
                        aria-pressed={color === name}
                        style={{
                          '--paint': colors[name],
                          color: ['White', 'Milky White'].includes(name) ? '#111' : 'white',
                        }}
                        onClick={() => change({ color: name })}
                      >
                        {color === name && <Check />}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label>
                  Infill
                  <select
                    value={infill}
                    onChange={(e) => change({ infill: Number(e.target.value) })}
                  >
                    {infillOptions.map((percent) => (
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
                    value={quality.name}
                    onChange={(e) =>
                      change({ quality: qualities.find((q) => q.name === e.target.value) })
                    }
                  >
                    {qualities.map((q) => (
                      <option key={q.name} value={q.name}>
                        {q.name} · {q.layer.toFixed(2)} mm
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
                      disabled={quantity >= 99}
                      onClick={() => change({ quantity: quantity + 1 })}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div className="estimate" aria-live="polite">
                <PriceBreakdown settings={settings} price={price} />
              </div>
              <button className="primary full" onClick={() => jump(2)}>
                Review Order <Arrow />
              </button>
              <p className="note">Estimated at {infill}% infill. Shipping excluded.</p>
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
              <Summary price={price} settings={settings} />
              <form onSubmit={place}>
                <h3>Delivery Details</h3>
                <p className="notice">
                  Demo checkout. Use sample details. Nothing is saved, charged or shipped.
                </p>
                {field('name', 'Full Name', { placeholder: 'Alex Kumar' })}
                {field('email', 'Email', { type: 'email', placeholder: 'alex@example.com' })}
                {field('address', 'Street Address', { placeholder: 'Building, street and area' })}
                <div className="two">
                  {field('city', 'City')}
                  {field('pin', 'PIN Code', {
                    pattern: '[1-9][0-9]{5}',
                    inputMode: 'numeric',
                    maxLength: 6,
                    title: 'Enter a six-digit Indian PIN code',
                  })}
                </div>
                <button className="primary full" type="submit">
                  Place Demo Order · {money(price.total)} <Arrow />
                </button>
              </form>
            </>
          )}
          {stage === 3 && (
            <div className="receipt">
              <span className="done">
                <Check />
              </span>
              <h2>Demo Order Placed</h2>
              <p>Reference {receipt}</p>
              <Summary price={price} settings={settings} />
              <p>
                This was a practice checkout. No payment was taken and your file hasn’t been sent to
                a printer.
              </p>
              <button
                className="primary full"
                onClick={() => {
                  setModel(null)
                  setSettings(initial)
                  jump(0)
                }}
              >
                Start Another Print <Arrow />
              </button>
              <Link href="/" className="text-link">
                Back to the Studio
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
