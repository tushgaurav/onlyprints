import { Children, cloneElement, isValidElement, useId } from 'react'

// Label, optional hint, the control, optional error. Works in server and client components.
// The single child control receives id, aria-describedby and aria-invalid.
export default function Field({ label, hint, error, children, className, optional }) {
  const base = useId()
  const id = `${base}-control`
  const hintId = hint ? `${base}-hint` : undefined
  const errorId = error ? `${base}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  const child = Children.only(children)
  const control = isValidElement(child)
    ? cloneElement(child, {
        id: child.props.id ?? id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
      })
    : child
  return (
    <div className={'field' + (error ? ' has-error' : '') + (className ? ' ' + className : '')}>
      <label className="field-label" htmlFor={isValidElement(child) ? (child.props.id ?? id) : undefined}>
        {label}
        {optional && <span className="field-optional">Optional</span>}
      </label>
      {hint && (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      )}
      {control}
      {error && (
        <p className="field-err" id={errorId}>
          {error}
        </p>
      )}
    </div>
  )
}

// Right-aligned row of form buttons with a message slot on the left.
export function FormActions({ children, message }) {
  return (
    <div className="form-footer">
      <div className="form-message" aria-live="polite">
        {message}
      </div>
      <div className="form-buttons">{children}</div>
    </div>
  )
}
