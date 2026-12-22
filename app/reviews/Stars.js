import './stars.css'

// A row of five stars filled to `value` (a rating, or an average like 4.8),
// shared by the reviews page, product pages, order pages and the admin. Two
// rows on top of each other: the grey one, and the orange one clipped to the
// value. Styled in ./stars.css (.stars), sized by `size` in px.
// The label reads the value out; pass label={null} where the text beside it
// already says it.

const STAR = 'M12 2.4l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.42l-5.88 3.09 1.12-6.55L2.48 9.32l6.58-.96z'

function Row({ className, size }) {
  return (
    <span className={className} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" focusable="false">
          <path d={STAR} />
        </svg>
      ))}
    </span>
  )
}

export default function Stars({ value, size = 16, label, className }) {
  const filled = Math.max(0, Math.min(5, Number(value) || 0))
  const text = label === undefined ? `${Number(filled.toFixed(1))} out of 5 stars` : label
  return (
    <span
      className={'stars' + (className ? ' ' + className : '')}
      style={{ '--star': `${size}px` }}
      role={text ? 'img' : undefined}
      aria-label={text || undefined}
    >
      <Row className="stars-off" size={size} />
      <span className="stars-on" style={{ width: `${(filled / 5) * 100}%` }}>
        <Row className="stars-row" size={size} />
      </span>
    </span>
  )
}
