'use client'
import { useEffect, useId, useRef, useState } from 'react'
import {
  deleteColorAction,
  deleteMaterialAction,
  deleteQualityAction,
  saveColorAction,
  saveMaterialAction,
  saveQualityAction,
} from './actions'
import useCatalogForm from './useCatalogForm'
import PricePreview from './PricePreview'
import { num, quote, readForm, specLine, startingPoint } from './draft'
import Button from '../ui/Button'
import Field from '../ui/Field'
import { NumberInput, Switch, TextInput } from '../ui/inputs'
import ColorInput from '../ui/ColorInput'
import { toast } from '../ui/toast'
import { titleCase } from '../ui/format'
import { inkOn } from '@/lib/swatch'

// Drawer contents for one material, color or layer height. Each form saves with
// a server action, shows field errors inline, and closes with a toast when saved.

// ── Shared pieces ───────────────────────────────────────────────────────────

// Delete in two presses: the first arms it, the second confirms. Disarms after 4s.
function DeleteButton({ noun, onConfirm, pending }) {
  const [armed, setArmed] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Button
      type="button"
      variant="danger"
      pending={pending}
      data-armed={armed || undefined}
      onClick={() => {
        if (armed) {
          clearTimeout(timer.current)
          setArmed(false)
          onConfirm()
          return
        }
        setArmed(true)
        timer.current = setTimeout(() => setArmed(false), 4000)
      }}
    >
      {armed ? 'Confirm Delete' : `Delete ${titleCase(noun)}`}
    </Button>
  )
}

// Left side of the footer: delete when nothing references the row, otherwise
// say why it can't be deleted and what to do instead.
function Removal({ row, noun, action, onDone }) {
  const remove = useCatalogForm(action, (result) => {
    toast(`${noun[0].toUpperCase() + noun.slice(1)} deleted`, { description: result.name })
    onDone()
  })
  if (!row) return null
  if (row.orders)
    return (
      <p className="drawer-note">
        Can’t be deleted while orders use it. Turn off “Offered” to hide it.
      </p>
    )
  return (
    <div className="drawer-remove">
      <DeleteButton
        noun={noun}
        pending={remove.pending}
        onConfirm={() => {
          const data = new FormData()
          data.set('id', row.id)
          remove.run(data)
        }}
      />
      {remove.message && (
        <p className="field-err" role="alert">
          {remove.message}
        </p>
      )}
    </div>
  )
}

// Also the foot of the product editor's form (app/admin/products/ProductForm.js).
export function Footer({ form, row, noun, deleteAction, onDone, onCancel, saveLabel }) {
  return (
    <div className="drawer-foot">
      {form.message && (
        <p className="field-err drawer-alert" role="alert">
          {form.message}
        </p>
      )}
      <Removal row={row} noun={noun} action={deleteAction} onDone={onDone} />
      <div className="form-buttons">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" pending={form.pending}>
          {saveLabel}
        </Button>
      </div>
    </div>
  )
}

// A group of checkboxes drawn as chips (colors for a material, materials for a color).
function Choices({ legend, hint, name, options, checked, error }) {
  const id = `choices-${name}`
  return (
    <fieldset
      className={'field choices' + (error ? ' has-error' : '')}
      aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
    >
      <legend className="field-label">{legend}</legend>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <div className="choice-grid">
        {options.map((o) => (
          <label key={o.id} className="choice">
            <input type="checkbox" name={name} value={o.id} defaultChecked={checked.includes(o.id)} />
            {o.hex && <span className="filament" style={{ '--paint': o.hex }} aria-hidden="true" />}
            <span className="choice-name">{o.name}</span>
            {!o.active && <span className="choice-note">Hidden</span>}
          </label>
        ))}
      </div>
      {error && (
        <p className="field-err" id={`${id}-error`}>
          {error}
        </p>
      )}
    </fieldset>
  )
}

// A switch that can carry a field error (Field expects a visible label).
function CheckedSwitch({ error, ...props }) {
  const id = useId()
  return (
    <div className={'field' + (error ? ' has-error' : '')}>
      <Switch {...props} aria-describedby={error ? id : undefined} aria-invalid={error ? true : undefined} />
      {error && (
        <p className="field-err" id={id}>
          {error}
        </p>
      )}
    </div>
  )
}

const saved = (noun) => (result) =>
  toast(result.created ? `${noun} added` : `${noun} saved`, { description: result.name })

// ── Material ────────────────────────────────────────────────────────────────

export function MaterialForm({ material, colors, live, model, onDone }) {
  const form = useCatalogForm(saveMaterialAction, (result) => {
    saved('Material')(result)
    onDone()
  })
  const initial = {
    name: material?.name ?? '',
    rate: material?.rate ?? '',
    compareAtRate: material?.compareAtRate ?? '',
    density: material?.density ?? '',
    active: material ? (material.active ? 'on' : undefined) : 'on',
  }
  const [draft, setDraft] = useState(initial)
  const errors = form.errors

  function compute(quantity) {
    const { quality, infill } = startingPoint(live)
    const now = material && live.materials.find((m) => m.id === material.id)
    const rate = num(draft.rate, { above: 0 })
    const density = num(draft.density, { above: 0 })
    const offered = draft.active === 'on'
    const choice = { quality, infill, quantity }
    return {
      spec: specLine({ quantity, infill, quality }),
      rows: [
        {
          id: 'material',
          name: draft.name || material?.name || 'New material',
          now: now ? quote(model, { ...choice, material: now }, live.settings) : null,
          nowNote: 'Not offered',
          after:
            offered && rate != null && density != null
              ? quote(model, { ...choice, material: { rate, density } }, live.settings)
              : null,
          afterNote: offered ? '—' : 'Hidden',
        },
      ],
    }
  }

  return (
    <form
      className="drawer-form"
      method="post"
      onSubmit={form.onSubmit}
      onChange={(e) => {
        form.touch(e)
        setDraft(readForm(e.currentTarget))
      }}
      noValidate
    >
      <div className="drawer-body">
        {material && <input type="hidden" name="id" value={material.id} />}
        <Field label="Name" hint="On the material button." error={errors.name}>
          <TextInput name="name" defaultValue={initial.name} maxLength={40} required data-autofocus={!material || undefined} autoComplete="off" />
        </Field>
        <Field label="Short description" hint="One line under the buttons, like “Tougher parts and outdoor use”." error={errors.description} optional>
          <TextInput name="description" defaultValue={material?.description ?? ''} maxLength={90} autoComplete="off" />
        </Field>
        <div className="form-grid form-grid-2">
          <Field label="Price" hint="Per gram of filament." error={errors.rate}>
            <NumberInput name="rate" defaultValue={initial.rate} min="0" step="0.01" prefix="₹" unit="/ g" required />
          </Field>
          <Field label="Compare-at price" hint="Struck through next to the price." error={errors.compareAtRate} optional>
            <NumberInput name="compareAtRate" defaultValue={initial.compareAtRate} min="0" step="0.01" prefix="₹" unit="/ g" />
          </Field>
          <Field label="Density" hint="Turns volume into grams. PLA is 1.24." error={errors.density}>
            <NumberInput name="density" defaultValue={initial.density} min="0" step="0.01" unit="g/cm³" required />
          </Field>
        </div>
        <PricePreview compute={compute} />
        <Choices
          legend="Colors"
          hint="Swatches follow the order on the Colors tab. The first one is preselected."
          name="colorIds"
          options={colors}
          checked={material?.colorIds ?? []}
          error={errors.colorIds}
        />
        <Switch
          name="active"
          defaultChecked={initial.active === 'on'}
          label="Offered on the order page"
          description="Turn off to hide it from new orders. Past orders keep it."
        />
      </div>
      <Footer
        form={form}
        row={material}
        noun="material"
        deleteAction={deleteMaterialAction}
        onDone={onDone}
        onCancel={onDone}
        saveLabel={material ? 'Save Material' : 'Add Material'}
      />
    </form>
  )
}

// ── Color ───────────────────────────────────────────────────────────────────

// The swatch as customers see it on /order, picked and not picked.
function SwatchSample({ hex, translucent, name }) {
  const style = { '--paint': hex, color: inkOn(hex) }
  return (
    <div className="swatch-sample" aria-label={`Preview of ${name || 'this color'} on the order page`} role="img">
      <span className="swatch-dot" data-translucent={translucent || undefined} style={style} />
      <span className="swatch-dot" data-translucent={translucent || undefined} data-picked style={style}>
        <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m3 9 4 4 8-8" />
        </svg>
      </span>
      <span className="swatch-caption">
        <strong>{name || 'New color'}</strong>
        <span>
          {hex.toUpperCase()}
          {translucent ? ', translucent' : ''}
        </span>
      </span>
    </div>
  )
}

export function ColorForm({ color, materials, onDone }) {
  const form = useCatalogForm(saveColorAction, (result) => {
    saved('Color')(result)
    onDone()
  })
  const [name, setName] = useState(color?.name ?? '')
  const [hex, setHex] = useState(color?.hex ?? '#d62626')
  const [translucent, setTranslucent] = useState(color?.translucent ?? false)
  const errors = form.errors
  return (
    <form
      className="drawer-form"
      method="post"
      onSubmit={form.onSubmit}
      onChange={(e) => {
        form.touch(e)
        if (e.target.name === 'name') setName(e.target.value)
        if (e.target.name === 'translucent') setTranslucent(e.target.checked)
      }}
      noValidate
    >
      <div className="drawer-body">
        {color && <input type="hidden" name="id" value={color.id} />}
        <SwatchSample hex={hex} translucent={translucent} name={name} />
        <Field label="Name" hint="Shown when a customer picks this swatch." error={errors.name}>
          <TextInput name="name" defaultValue={color?.name ?? ''} maxLength={30} required data-autofocus={!color || undefined} autoComplete="off" />
        </Field>
        <Field label="Color" hint="Pick it, or paste a hex value. Also tints the 3D preview." error={errors.hex}>
          <ColorInput name="hex" defaultValue={hex} onChange={setHex} />
        </Field>
        <Switch
          name="translucent"
          defaultChecked={translucent}
          label="Translucent"
          description="Drawn see-through on the swatch and in the 3D preview."
        />
        <Choices
          legend="Stocked for"
          hint="The materials customers can order in this color."
          name="materialIds"
          options={materials}
          checked={color?.materialIds ?? []}
          error={errors.materialIds}
        />
        <CheckedSwitch
          error={errors.active}
          name="active"
          defaultChecked={color ? color.active : true}
          label="Offered on the order page"
          description="Turn off when the spool runs out. Past orders keep it."
        />
      </div>
      <Footer
        form={form}
        row={color}
        noun="color"
        deleteAction={deleteColorAction}
        onDone={onDone}
        onCancel={onDone}
        saveLabel={color ? 'Save Color' : 'Add Color'}
      />
    </form>
  )
}

// ── Layer height ────────────────────────────────────────────────────────────

export function QualityForm({ quality, live, model, onDone }) {
  const form = useCatalogForm(saveQualityAction, (result) => {
    saved('Layer height')(result)
    onDone()
  })
  const initial = {
    name: quality?.name ?? '',
    layerHeight: quality?.layerHeight ?? '',
    priceMultiplier: quality?.priceMultiplier ?? 1,
    active: quality ? (quality.active ? 'on' : undefined) : 'on',
  }
  const [draft, setDraft] = useState(initial)
  const errors = form.errors

  function compute(quantity) {
    const { infill } = startingPoint(live)
    const now = quality && live.qualities.find((q) => q.id === quality.id)
    const layer = num(draft.layerHeight, { above: 0 })
    const multiplier = num(draft.priceMultiplier, { above: 0 })
    const offered = draft.active === 'on'
    const next = offered && multiplier != null ? { name: draft.name || 'New', layerHeight: layer ?? 0, priceMultiplier: multiplier } : null
    return {
      spec: specLine({ quantity, infill, quality: next && layer != null ? next : null }),
      empty: live.materials.length ? null : 'No materials are offered, so there’s nothing to price yet.',
      rows: live.materials.map((m) => ({
        id: m.id,
        name: m.name,
        now: now ? quote(model, { material: m, quality: now, infill, quantity }, live.settings) : null,
        nowNote: 'Not offered',
        after: next ? quote(model, { material: m, quality: next, infill, quantity }, live.settings) : null,
        afterNote: offered ? '—' : 'Hidden',
      })),
    }
  }

  return (
    <form
      className="drawer-form"
      method="post"
      onSubmit={form.onSubmit}
      onChange={(e) => {
        form.touch(e)
        setDraft(readForm(e.currentTarget))
      }}
      noValidate
    >
      <div className="drawer-body">
        {quality && <input type="hidden" name="id" value={quality.id} />}
        <Field label="Name" hint="In the layer height list, like “Fine”." error={errors.name}>
          <TextInput name="name" defaultValue={initial.name} maxLength={30} required data-autofocus={!quality || undefined} autoComplete="off" />
        </Field>
        <div className="form-grid form-grid-2">
          <Field label="Layer height" hint="Shown next to the name." error={errors.layerHeight}>
            <NumberInput name="layerHeight" defaultValue={initial.layerHeight} min="0" step="0.01" unit="mm" required />
          </Field>
          <Field label="Price multiplier" hint="1 charges the base price. 1.25 adds 25%." error={errors.priceMultiplier}>
            <NumberInput name="priceMultiplier" defaultValue={initial.priceMultiplier} min="0" step="0.05" unit="×" required />
          </Field>
        </div>
        <CheckedSwitch
          error={errors.isDefault}
          name="isDefault"
          defaultChecked={quality?.isDefault ?? false}
          label="Preselected on the order page"
          description="Only one layer height can be preselected."
        />
        <Switch
          name="active"
          defaultChecked={initial.active === 'on'}
          label="Offered on the order page"
          description="Turn off to hide it from new orders. Past orders keep it."
        />
        <PricePreview compute={compute} />
      </div>
      <Footer
        form={form}
        row={quality}
        noun="layer height"
        deleteAction={deleteQualityAction}
        onDone={onDone}
        onCancel={onDone}
        saveLabel={quality ? 'Save Layer Height' : 'Add Layer Height'}
      />
    </form>
  )
}
