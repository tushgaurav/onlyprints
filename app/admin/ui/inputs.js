// Form controls. Plain elements with admin styling; pair them with <Field>.
const cx = (...names) => names.filter(Boolean).join(' ')

export function TextInput({ className, type = 'text', ...props }) {
  return <input type={type} className={cx('input', className)} {...props} />
}

export function Textarea({ className, rows = 3, ...props }) {
  return <textarea rows={rows} className={cx('input', 'textarea', className)} {...props} />
}

export function Select({ className, children, ...props }) {
  return (
    <span className={cx('select', className)}>
      <select {...props}>{children}</select>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4.5 6.5 8 10l3.5-3.5" />
      </svg>
    </span>
  )
}

// Number with a fixed unit inside the box: <NumberInput prefix="₹" unit="/ g" />.
// id and aria-* go to the <input>, so <Field> labels it correctly.
export function NumberInput({ prefix, unit, className, inputMode = 'decimal', ...props }) {
  return (
    <span className={cx('input', 'affix', className)}>
      {prefix && (
        <span className="affix-text" aria-hidden="true">
          {prefix}
        </span>
      )}
      <input type="number" inputMode={inputMode} {...props} />
      {unit && (
        <span className="affix-text" aria-hidden="true">
          {unit}
        </span>
      )}
    </span>
  )
}

// Toggle switch: a real checkbox, so it posts with the form and works without JS.
// Sends value ("on" by default) when checked and nothing when off.
export function Switch({ label, description, className, id, ...props }) {
  return (
    <label className={cx('switch', className)} htmlFor={id}>
      <input type="checkbox" role="switch" id={id} {...props} />
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      {(label || description) && (
        <span className="switch-text">
          {label && <span className="switch-label">{label}</span>}
          {description && <span className="switch-desc">{description}</span>}
        </span>
      )}
    </label>
  )
}
