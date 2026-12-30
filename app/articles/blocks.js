// The cards an article can put between its paragraphs. How to write each one
// is in content/articles/README.md.

function Out() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

// A printer's build volume as a box, with a coffee mug in it. Every card draws
// it at the same scale, so one printer can be compared with the next.
const SCALE = 0.3
function BuildVolume({ text }) {
  const [w, d, h] = (text?.match(/\d+/g) ?? []).map((n) => n * SCALE)
  if (!h) return null
  const [dx, dy] = [d * 0.34, d * 0.26]
  const [width, height] = [w + dx, h + dy]
  const mug = { x: w / 2 + dx / 2 - 13, y: height - dy / 2 }
  return (
    <figure className="printer-volume">
      <svg width={width + 2} height={height + 2} viewBox={`-1 -1 ${width + 2} ${height + 2}`} aria-hidden="true">
        <path d={`M0 ${height}h${w}l${dx} ${-dy}h${-w}z`} className="volume-bed" />
        <path d={`M${dx} 0v${h}M${dx} ${h}h${w}M${dx} ${h}l${-dx} ${dy}`} className="volume-back" />
        <path
          d={`M${mug.x} ${mug.y - 29}h24v26a3 3 0 0 1 -3 3h-18a3 3 0 0 1 -3 -3z`}
          className="volume-mug"
        />
        <path d={`M${mug.x + 24} ${mug.y - 23}h4a5 5 0 0 1 5 5v3a5 5 0 0 1 -5 5h-4`} className="volume-handle" />
        <path
          d={`M0 ${dy}h${w}v${h}h${-w}zM0 ${dy}l${dx} ${-dy}h${w}l${-dx} ${dy}M${width} 0v${h}l${-dx} ${dy}`}
          className="volume-front"
        />
      </svg>
      <figcaption>Build volume, with a mug for scale</figcaption>
    </figure>
  )
}

const Mark = ({ d }) => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
)

function Points({ title, items, mark, kind }) {
  if (!items?.length) return null
  return (
    <div className={'printer-points ' + kind}>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <Mark d={mark} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Printer({ pick, price, priceNote, specs = {}, good, bad, links = [] }) {
  return (
    <div className="printer-card">
      <div className="printer-top">
        <div>
          <p className="printer-pick">{pick}</p>
          <p className="printer-price">{price}</p>
          {priceNote && <p className="printer-price-note">{priceNote}</p>}
        </div>
        <BuildVolume text={specs['Build volume']} />
      </div>
      <dl className="printer-specs">
        {Object.entries(specs).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="printer-verdict">
        <Points title="Good" items={good} mark="M5 12.5l4.5 4.5L19 7.5" kind="good" />
        <Points title="Not so good" items={bad} mark="M6 12h12" kind="bad" />
      </div>
      {links.length > 0 && (
        <ul className="printer-stores" aria-label="Where to buy">
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer">
                <span>{link.store}</span>
                {link.price && <strong>{link.price}</strong>}
                <Out />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Project({ name, years, by, license, links = [] }) {
  const facts = [
    ['By', by],
    ['Years', years],
    ['License', license],
  ].filter(([, value]) => value)
  return (
    <div className="project" role="group" aria-label={name}>
      <dl>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className={label === 'By' ? undefined : 'visually-hidden'}>{label} </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {links.length > 0 && (
        <ul aria-label={`${name} links`}>
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer">
                {link.label} <Out />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Note({ title, children }) {
  return (
    <aside className="article-note">
      {title && <p className="article-note-title">{title}</p>}
      {children}
    </aside>
  )
}

// One measurement compared across a few things, a bar for each. Every bar
// starts at zero and has its number beside it. context: something familiar to
// compare with, drawn in gray.
export function Bars({ title, unit = '', items, caption }) {
  const longest = Math.max(...items.map((item) => item.value))
  return (
    <figure className="bars">
      <p className="bars-title">{title}</p>
      <ul>
        {items.map(({ label, value, context }) => (
          <li key={label} data-context={context ? '' : undefined}>
            <span className="bars-label">{label}</span>
            <span className="bars-row">
              <span className="bars-bar" style={{ '--share': value / longest }} aria-hidden="true" />
              <span className="bars-value">
                {value}
                {unit}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
