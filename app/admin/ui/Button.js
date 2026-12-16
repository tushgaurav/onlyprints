// Buttons: variant primary | secondary | ghost | danger, size md | sm.
// pending keeps the label (no layout shift), shows a spinner and disables the button.
export function buttonClass({ variant = 'secondary', size, className } = {}) {
  return ['btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className].filter(Boolean).join(' ')
}

export default function Button({ variant, size, pending = false, className, children, disabled, type = 'submit', ...props }) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, className })}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      {...props}
    >
      <span className="btn-label">{children}</span>
      <span className="spinner" aria-hidden="true" />
    </button>
  )
}
