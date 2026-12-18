import { requireAdmin } from '@/lib/session'
import { statuses } from '@/lib/status'
import PageHeader from '../ui/PageHeader'
import Section from '../ui/Section'
import StatusTag from '../ui/StatusTag'
import Button from '../ui/Button'
import EmptyState from '../ui/EmptyState'
import Field, { FormActions } from '../ui/Field'
import { NumberInput, Select, Switch, TextInput, Textarea } from '../ui/inputs'
import ColorInput from '../ui/ColorInput'
import ToastDemo from './ToastDemo'

export const metadata = { title: 'Component kit' }

// Living reference for the admin primitives (docs/admin-design.md). Not in the nav.
export default async function Kit() {
  await requireAdmin('/admin/kit')
  return (
    <>
      <PageHeader
        title="Component kit"
        meta={<span>Every admin primitive in one place. Build new screens from these.</span>}
      />
      <Section id="buttons" title="Buttons">
        <div className="kit-row">
          <Button variant="primary" type="button">Start printing</Button>
          <Button variant="secondary" type="button">Add note</Button>
          <Button variant="ghost" type="button">Discard</Button>
          <Button variant="danger" type="button">Cancel order</Button>
          <Button variant="primary" type="button" pending>Saving</Button>
          <Button variant="secondary" type="button" disabled>Disabled</Button>
          <Button variant="secondary" size="sm" type="button">Small</Button>
        </div>
      </Section>
      <Section id="tags" title="Status tags">
        <div className="kit-row">
          {statuses.map((s) => (
            <StatusTag key={s} status={s} />
          ))}
          <span className="tag tag-outline">Default</span>
        </div>
        <div className="kit-row">
          {statuses.map((s) => (
            <StatusTag key={s} status={s} kind="project" />
          ))}
          <span className="tag tag-sm kind-tag">Project</span>
        </div>
      </Section>
      <Section id="toasts" title="Toasts">
        <ToastDemo />
      </Section>
      <Section id="forms" title="Form controls" description="Labels, hints and errors come from Field.">
        <form className="kit-form" method="post">
          <div className="form-grid">
            <Field label="Material name" hint="Shown on the order page.">
              <TextInput name="name" defaultValue="PETG" />
            </Field>
            <Field label="Rate" hint="Charged per gram of filament.">
              <NumberInput name="rate" defaultValue={6} step="0.5" min="0" prefix="₹" unit="/ g" />
            </Field>
            <Field label="Density" hint="Used to turn volume into grams." error="Density must be between 0.8 and 2.5 g/cm³.">
              <NumberInput name="density" defaultValue={12.7} step="0.01" unit="g/cm³" />
            </Field>
            <Field label="Layer height" hint="Nozzle travel per layer.">
              <NumberInput name="layer" defaultValue={0.2} step="0.04" unit="mm" />
            </Field>
            <Field label="Default layer" hint="Preselected on the order page.">
              <Select name="quality" defaultValue="standard">
                <option value="draft">Draft, 0.28 mm</option>
                <option value="standard">Standard, 0.20 mm</option>
                <option value="fine">Fine, 0.12 mm</option>
              </Select>
            </Field>
            <Field label="Color" hint="Hex value of the filament.">
              <ColorInput name="hex" defaultValue="#d62626" />
            </Field>
          </div>
          <Field label="Description" optional>
            <Textarea name="description" defaultValue="Tougher parts and outdoor use" />
          </Field>
          <Switch name="active" defaultChecked label="Offered on the order page" description="Turn off to hide it from new orders. Past orders keep it." />
          <Switch name="translucent" label="Translucent" />
          <FormActions message="Changes apply to new orders only.">
            <Button variant="ghost" type="reset">
              Reset
            </Button>
            <Button variant="primary" type="button">
              Save material
            </Button>
          </FormActions>
        </form>
      </Section>
      <Section id="empty" title="Empty state">
        <EmptyState compact title="No materials yet">
          Add the first filament customers can choose.
        </EmptyState>
      </Section>
    </>
  )
}
