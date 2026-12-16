'use client'
import { useState } from 'react'
import { saveSettingsAction } from './actions'
import useCatalogForm from './useCatalogForm'
import PricePreview from './PricePreview'
import { num, quote, readForm, specLine, startingPoint } from './draft'
import Button from '../ui/Button'
import Field, { FormActions } from '../ui/Field'
import { NumberInput, Textarea } from '../ui/inputs'
import { toast } from '../ui/toast'
import { defaultInfill, infillOptions, money } from '@/lib/pricing'

const fields = [
  'setupFee',
  'shippingFee',
  'freeShippingThreshold',
  'minInfill',
  'maxInfill',
  'infillStep',
  'defaultInfill',
  'maxQuantity',
  'maxUploadMb',
  'orderNotice',
  'checkoutNote',
]
const asForm = (settings) => Object.fromEntries(fields.map((k) => [k, settings[k] == null ? '' : String(settings[k])]))

// Draft settings for the preview, or null while a pricing field is incomplete.
function draftSettings(draft, saved) {
  const setupFee = num(draft.setupFee)
  const shippingFee = num(draft.shippingFee)
  const threshold = draft.freeShippingThreshold === '' ? null : num(draft.freeShippingThreshold)
  if (setupFee == null || shippingFee == null || (draft.freeShippingThreshold !== '' && threshold == null)) return null
  const infill = {
    minInfill: num(draft.minInfill),
    maxInfill: num(draft.maxInfill),
    infillStep: num(draft.infillStep, { above: 0 }),
    defaultInfill: num(draft.defaultInfill),
  }
  const infillOk = Object.values(infill).every((v) => v != null && v <= 100) && infill.maxInfill > infill.minInfill
  return {
    ...saved,
    setupFee,
    shippingFee,
    freeShippingThreshold: threshold,
    ...(infillOk ? infill : null),
  }
}

function InfillSummary({ settings }) {
  if (!settings) return null
  const options = infillOptions(settings)
  const shown = options.length > 6 ? [...options.slice(0, 3), '…', ...options.slice(-2)] : options
  return (
    <p className="form-aside">
      Customers choose from {options.length} {options.length === 1 ? 'value' : 'values'}:{' '}
      {shown.map((v) => (v === '…' ? '…' : `${v}%`)).join(', ')}. Preselected:{' '}
      {defaultInfill(settings)}%.
    </p>
  )
}

export default function SettingsForm({ settings, live, model }) {
  const form = useCatalogForm(saveSettingsAction, () => toast('Pricing saved', { description: 'The order page uses the new values now.' }))
  const saved = asForm(settings)
  const [draft, setDraft] = useState(saved)
  const dirty = fields.some((k) => (draft[k] ?? '') !== saved[k])
  const errors = form.errors
  const preview = draftSettings(draft, live.settings)

  // One line for the save bar, so the effect is visible next to the button on small screens.
  const first = live.materials[0]
  const start = startingPoint(live)
  const sampleNow = first && quote(model, { material: first, ...start, quantity: 1 }, live.settings)
  const sampleAfter =
    first && preview && quote(model, { material: first, quality: start.quality, infill: defaultInfill(preview), quantity: 1 }, preview)
  const sample = sampleNow && sampleAfter && sampleNow.total !== sampleAfter.total ? { name: first.name, now: sampleNow, after: sampleAfter } : null

  function compute(quantity) {
    const { quality, infill } = startingPoint(live)
    const afterInfill = preview ? defaultInfill(preview) : infill
    return {
      spec: specLine({ quantity, infill: afterInfill, quality }),
      empty: live.materials.length ? null : 'No materials are offered, so there’s nothing to price yet.',
      rows: live.materials.map((m) => ({
        id: m.id,
        name: m.name,
        now: quote(model, { material: m, quality, infill, quantity }, live.settings),
        after: preview && quote(model, { material: m, quality, infill: afterInfill, quantity }, preview),
      })),
    }
  }

  return (
    <form
      className="settings-form"
      method="post"
      onSubmit={form.onSubmit}
      onChange={(e) => {
        form.touch(e)
        setDraft(readForm(e.currentTarget))
      }}
      onReset={() => setDraft(saved)}
      noValidate
    >
      <div className="settings-main">
        <fieldset className="settings-group">
          <legend>Fees</legend>
          <p className="section-desc">Whole rupees. Shown on the estimate and charged at checkout.</p>
          <div className="form-grid">
            <Field label="Setup fee" hint="Once per model. 0 hides the line." error={errors.setupFee}>
              <NumberInput name="setupFee" defaultValue={saved.setupFee} min="0" step="1" inputMode="numeric" prefix="₹" unit="per model" />
            </Field>
            <Field label="Shipping" hint="Flat, per order. 0 shows “Free”." error={errors.shippingFee}>
              <NumberInput name="shippingFee" defaultValue={saved.shippingFee} min="0" step="1" inputMode="numeric" prefix="₹" unit="per order" />
            </Field>
            <Field label="Free shipping from" hint="Order subtotal. Empty means never." error={errors.freeShippingThreshold} optional>
              <NumberInput name="freeShippingThreshold" defaultValue={saved.freeShippingThreshold} min="0" step="1" inputMode="numeric" prefix="₹" />
            </Field>
          </div>
        </fieldset>

        <fieldset className="settings-group">
          <legend>Infill</legend>
          <p className="section-desc">The infill list on the order page runs from the minimum to the maximum in steps.</p>
          <div className="form-grid form-grid-4">
            <Field label="Minimum" error={errors.minInfill}>
              <NumberInput name="minInfill" defaultValue={saved.minInfill} min="0" max="100" step="1" inputMode="numeric" unit="%" />
            </Field>
            <Field label="Maximum" error={errors.maxInfill}>
              <NumberInput name="maxInfill" defaultValue={saved.maxInfill} min="0" max="100" step="1" inputMode="numeric" unit="%" />
            </Field>
            <Field label="Step" error={errors.infillStep}>
              <NumberInput name="infillStep" defaultValue={saved.infillStep} min="1" max="100" step="1" inputMode="numeric" unit="%" />
            </Field>
            <Field label="Preselected" error={errors.defaultInfill}>
              <NumberInput name="defaultInfill" defaultValue={saved.defaultInfill} min="0" max="100" step="1" inputMode="numeric" unit="%" />
            </Field>
          </div>
          <InfillSummary settings={preview && preview.maxInfill > preview.minInfill ? preview : null} />
        </fieldset>

        <fieldset className="settings-group">
          <legend>Order limits</legend>
          <div className="form-grid">
            <Field label="Most prints per order" hint="Caps the quantity counter." error={errors.maxQuantity}>
              <NumberInput name="maxQuantity" defaultValue={saved.maxQuantity} min="1" max="999" step="1" inputMode="numeric" unit="prints" />
            </Field>
            <Field label="Largest STL upload" hint="Checked in the browser and again on the server." error={errors.maxUploadMb}>
              <NumberInput name="maxUploadMb" defaultValue={saved.maxUploadMb} min="1" max="100" step="1" inputMode="numeric" unit="MB" />
            </Field>
          </div>
        </fieldset>

        <fieldset className="settings-group">
          <legend>Order page text</legend>
          <div className="form-stack">
            <Field
              label="Notice"
              hint="A banner above the order form, for holidays or delays. Leave empty to hide it."
              error={errors.orderNotice}
              optional
            >
              <Textarea name="orderNotice" defaultValue={saved.orderNotice} rows={2} maxLength={200} placeholder="Diwali week: orders placed now ship from 3 November." />
            </Field>
            <Field label="Checkout note" hint="Above the Place order button. Leave empty to hide it." error={errors.checkoutNote} optional>
              <Textarea name="checkoutNote" defaultValue={saved.checkoutNote} rows={3} maxLength={300} />
            </Field>
          </div>
        </fieldset>
      </div>

      <aside className="settings-side">
        <PricePreview compute={compute} />
      </aside>

      <div className="settings-bar">
        <FormActions
          message={
            form.message ? (
              <span className="field-err" role="alert">
                {form.message}
              </span>
            ) : Object.keys(errors).length ? (
              <span className="field-err">Check the highlighted fields.</span>
            ) : dirty ? (
              <span className="unsaved">
                Unsaved changes
                {sample && (
                  <span className="unsaved-quote">
                    Sample vase in {sample.name}: {money(sample.now.total)} → {money(sample.after.total)}
                  </span>
                )}
              </span>
            ) : (
              'Prices are in Indian rupees. Changes apply to new orders only.'
            )
          }
        >
          <Button type="reset" variant="ghost" disabled={!dirty || form.pending}>
            Discard changes
          </Button>
          <Button variant="primary" pending={form.pending}>
            Save pricing
          </Button>
        </FormActions>
      </div>
    </form>
  )
}
