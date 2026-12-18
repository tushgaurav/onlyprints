'use client'
import { useState } from 'react'
import { sendMessageAction } from './actions'
import useCatalogForm from './catalog/useCatalogForm'
import Drawer from './ui/Drawer'
import Button from './ui/Button'
import Field from './ui/Field'
import Icon from './ui/Icon'
import { Switch, TextInput, Textarea } from './ui/inputs'
import { toast } from './ui/toast'
import { emailNote } from './emailToast'

// The admin's first name, to sign with. A role account ("OnlyPrints Admin")
// starts empty, which signs as the team.
const signatureOf = (name = '') => (/admin|onlyprints/i.test(name) ? '' : name.trim().split(/\s+/)[0] || '')

// "Email Customer": a drawer to write to one customer with the Message
// template (emails/message.js), about an order (reference, kind) or to an
// account (customerId). The server looks up the address; `to` is only shown.
// subject: the subject to start from. sender: the signed-in admin's name.
// replyTo: where the customer's reply goes, so the shop knows where to look.
export default function EmailCustomer({
  to,
  name,
  reference,
  kind,
  customerId,
  subject,
  sender,
  replyTo,
  label = 'Email Customer',
}) {
  const [open, setOpen] = useState(false)
  // A fresh form each time it opens, so a sent or discarded draft doesn't come back.
  const [round, setRound] = useState(0)
  return (
    <>
      <Button
        type="button"
        size="sm"
        onClick={() => {
          setRound((n) => n + 1)
          setOpen(true)
        }}
      >
        <Icon name="mail" size={14} />
        {label}
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={`Email ${name}`}
        meta={replyTo ? `To ${to}. Replies go to ${replyTo}.` : `To ${to}`}
      >
        <MessageForm
          key={round}
          name={name}
          reference={reference}
          kind={kind}
          customerId={customerId}
          subject={subject}
          signature={signatureOf(sender)}
          onDone={() => setOpen(false)}
        />
      </Drawer>
    </>
  )
}

function MessageForm({ name, reference, kind, customerId, subject, signature, onDone }) {
  const form = useCatalogForm(sendMessageAction, (result) => {
    toast(result.email?.sent ? 'Email sent' : 'Email not sent', { description: emailNote(result.email) })
    onDone()
  })
  const errors = form.errors
  const first = name?.trim().split(/\s+/)[0]
  const noun = kind === 'project' ? 'Request' : 'Order'
  return (
    <form className="drawer-form" method="post" onSubmit={form.onSubmit} onChange={form.touch} noValidate>
      <div className="drawer-body">
        {reference && <input type="hidden" name="reference" value={reference} />}
        {customerId && <input type="hidden" name="customerId" value={customerId} />}
        <Field label="Subject" error={errors.subject}>
          <TextInput name="subject" defaultValue={subject} maxLength={150} required autoComplete="off" />
        </Field>
        <Field
          label="Heading"
          optional
          hint="A title above the message, like “A Quick Question About Your Order”."
          error={errors.heading}
        >
          <TextInput name="heading" maxLength={100} autoComplete="off" />
        </Field>
        <Field
          label="Message"
          hint={`Plain text. A blank line starts a new paragraph. The email opens with “Hi ${first || 'there'},” and ends with your sign-off.`}
          error={errors.body}
        >
          <Textarea name="body" rows={10} maxLength={5000} required data-autofocus />
        </Field>
        <Field
          label="Signed by"
          optional
          hint="Shown above “OnlyPrints” in the sign-off. Leave it empty to sign as The OnlyPrints Team."
          error={errors.sender}
        >
          <TextInput name="sender" defaultValue={signature} maxLength={60} autoComplete="off" />
        </Field>
        {reference && (
          <Switch
            name="button"
            defaultChecked
            label={`Add a “View Your ${noun}” button`}
            description="Links to it in their account, or on the tracking page for a guest."
          />
        )}
      </div>
      <div className="drawer-foot">
        {form.message && (
          <p className="field-err drawer-alert" role="alert">
            {form.message}
          </p>
        )}
        <div className="form-buttons">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button variant="primary" pending={form.pending}>
            Send Email
          </Button>
        </div>
      </div>
    </form>
  )
}
