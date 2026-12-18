'use client'
import { useEffect, useRef, useState } from 'react'
import { setQuoteAction } from '../../actions'
import useCatalogForm from '../../catalog/useCatalogForm'
import Button from '../../ui/Button'
import Field from '../../ui/Field'
import { NumberInput, Textarea } from '../../ui/inputs'
import { toast } from '../../ui/toast'
import { money } from '../../ui/format'

// Sets, changes or clears the price agreed with the customer on the call.
// Open from the start while a job has no price at all (a project, or linked
// models); otherwise behind a button, so a priced order's pane stays quiet.
// useCatalogForm submits without resetting the form, so a typo survives an error.
export default function QuoteForm({ reference, quotedTotal, needsQuote }) {
  const quoted = quotedTotal != null
  const [editing, setEditing] = useState(false)
  const [clearing, setClearing] = useState(false)
  const open = editing || (!quoted && needsQuote)
  const formRef = useRef(null)
  const toggleRef = useRef(null)
  const amountRef = useRef(null)
  // Where focus goes once the form opens or closes, so it never drops to the page.
  const focusNext = useRef(null)
  useEffect(() => {
    if (!focusNext.current) return
    const target = open ? amountRef.current : toggleRef.current
    target?.focus()
    focusNext.current = null
  })

  const form = useCatalogForm(setQuoteAction, (result) => {
    const cleared = result.quotedTotal == null
    toast(cleared ? 'Quote cleared' : 'Quote saved', {
      description: cleared ? reference : `${money(result.quotedTotal)} for ${reference}`,
    })
    focusNext.current = true
    setEditing(false)
  })

  function start() {
    focusNext.current = true
    setEditing(true)
  }
  function cancel() {
    focusNext.current = true
    setEditing(false)
  }
  function clear() {
    const data = new FormData(formRef.current)
    data.set('intent', 'clear')
    setClearing(true)
    form.run(data)
  }

  if (!open)
    return (
      <Button ref={toggleRef} type="button" size="sm" className="quote-toggle" onClick={start}>
        {quoted ? 'Change quote' : 'Set a quote'}
      </Button>
    )

  return (
    <form
      ref={formRef}
      className="quote-form"
      aria-label="Quote"
      onSubmit={(event) => {
        setClearing(false)
        form.onSubmit(event)
      }}
      onChange={form.touch}
      noValidate
    >
      <input type="hidden" name="reference" value={reference} />
      <Field
        label={quoted ? 'New price' : 'Quoted price'}
        hint="Whole rupees: the total you agreed with the customer."
        error={form.errors.amount}
      >
        <NumberInput
          ref={amountRef}
          name="amount"
          defaultValue={quotedTotal ?? ''}
          min="0"
          step="1"
          inputMode="numeric"
          prefix="₹"
        />
      </Field>
      <Field
        label="Note to the customer"
        optional
        hint="They see it on their order page. Left blank, they get a short line with the price."
      >
        <Textarea name="note" rows={2} maxLength={500} placeholder="What the price covers" />
      </Field>
      <div className="quote-actions">
        <Button variant="primary" size="sm" pending={form.pending && !clearing}>
          Save quote
        </Button>
        {editing && (
          <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={form.pending}>
            Cancel
          </Button>
        )}
        {quoted && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="quote-clear"
            onClick={clear}
            pending={form.pending && clearing}
          >
            Clear quote
          </Button>
        )}
      </div>
      {form.message && (
        <p className="field-err" role="alert">
          {form.message}
        </p>
      )}
    </form>
  )
}
