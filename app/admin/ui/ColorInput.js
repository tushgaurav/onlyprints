'use client'
import { useState } from 'react'

const HEX = /^#[0-9a-f]{6}$/i

// Swatch (opens the native picker) plus a hex field kept in sync. Posts the hex as `name`.
export default function ColorInput({ name, defaultValue = '#191a1c', id, onChange, ...aria }) {
  const [hex, setHex] = useState(defaultValue)
  const [text, setText] = useState(defaultValue)
  const update = (value) => {
    setText(value)
    const normal = value.startsWith('#') ? value : '#' + value
    if (HEX.test(normal)) {
      setHex(normal.toLowerCase())
      onChange?.(normal.toLowerCase())
    }
  }
  const invalid = !HEX.test(text.startsWith('#') ? text : '#' + text)
  return (
    <span className="color-input input" data-invalid={invalid || undefined}>
      <span className="color-swatch" style={{ '--paint': hex }}>
        <input
          type="color"
          value={hex}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => update(e.target.value)}
        />
      </span>
      <input
        id={id}
        type="text"
        value={text}
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        pattern="#?[0-9a-fA-F]{6}"
        onChange={(e) => update(e.target.value.trim())}
        onBlur={() => setText(hex)}
        {...aria}
      />
      <input type="hidden" name={name} value={hex} />
    </span>
  )
}
