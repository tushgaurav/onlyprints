'use client'

// Reference files for a print order or a project request: photos, sketches,
// drawings and CAD (lib/attachment-types.js). They're picked or dropped here,
// held in the page's state and only uploaded when the customer sends the form.
import { useEffect, useId, useRef, useState } from 'react'
import {
  MAX_ATTACHMENTS,
  attachmentAccept,
  attachmentFormats,
  attachmentType,
  extensionOf,
  formatBytes,
} from '@/lib/attachment-types'
import { Cross, Plus } from './shared'

let lastId = 0

// The attachments a form holds, as [items, setItems]. An item is { id, file,
// name, size, kind, type, preview, upload }: preview is an object URL for an
// image the browser can show, upload its upload id once it's uploaded.
// Previews that leave the list are revoked, and the rest when the form goes.
export function useAttachments() {
  const [items, setItems] = useState([])
  const owned = useRef(new Set())
  useEffect(() => {
    const live = new Set(items.map((item) => item.preview).filter(Boolean))
    for (const url of owned.current) if (!live.has(url)) URL.revokeObjectURL(url)
    owned.current = live
  }, [items])
  useEffect(() => {
    const urls = owned
    return () => urls.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])
  return [items, setItems]
}

function KindIcon({ kind }) {
  const paths = {
    document: 'M7 3.5h7l4.5 4.5v12.5H7zM14 3.5V8h4.5M9.5 12.5h6M9.5 16h6',
    cad: 'm12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
    archive: 'M5 3.5h14v17H5zM12 3.5v2m0 2v2m0 2v2M10.5 13h3v3.5h-3z',
  }
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[kind] ? (
        <path d={paths[kind]} />
      ) : (
        // A photo the browser can't show (HEIC), or anything unrecognised.
        <path d="M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM4 17l5-5 4 4 2.5-2.5L20 18M9 7.8a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Z" />
      )}
    </svg>
  )
}

function Camera() {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 8.5a2 2 0 0 1 2-2h2l1.6-2h5.8l1.6 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
    </svg>
  )
}

// A square thumbnail: the picture itself when there's a preview, otherwise an
// icon for the kind of file.
export function FileThumb({ name, preview }) {
  if (preview) return <img className="file-thumb" src={preview} alt="" width="44" height="44" decoding="async" />
  const kind = attachmentType(name)?.kind
  return (
    <span className="file-thumb" data-kind={kind}>
      <KindIcon kind={kind} />
    </span>
  )
}

// "STEP · 2.4 MB"
export const fileFacts = (file) =>
  [extensionOf(file.name).toUpperCase(), formatBytes(file.size)].filter(Boolean).join(' · ')

// Files already sent, on a confirmation: [{ name, size, preview? }].
export function AttachedFiles({ files, label = 'Attached Files' }) {
  return (
    <ul className="attach-list" aria-label={label}>
      {files.map((file, i) => (
        <li key={i}>
          <FileThumb name={file.name} preview={file.preview} />
          <span className="attach-text">
            <strong>{file.name}</strong>
            <small>{fileFacts(file)}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}

// The picker, drop target and list. items/setItems come from useAttachments.
// compact: a one-line add button, for an optional extra at the end of a form.
// notice: shown while the list is empty, e.g. files a reload didn't keep.
// error: what the server said about one of the files (a type or size it
// refused), shown with the list so the customer can remove that file.
export default function Attachments({ items, setItems, maxMb, disabled, label, hint, compact, notice, error }) {
  const id = useId()
  const picker = useRef(null),
    camera = useRef(null),
    chooser = useRef(null),
    list = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [problems, setProblems] = useState([])
  const room = MAX_ATTACHMENTS - items.length

  // Checks each file the way the server will, and adds the ones that pass.
  function add(picked) {
    if (disabled || !picked.length) return
    const added = [],
      rejected = []
    let skipped = 0
    for (const file of picked) {
      const type = attachmentType(file.name)
      const same = (item) =>
        item.name === file.name && item.size === file.size && item.file.lastModified === file.lastModified
      if (!type) rejected.push(`${file.name}: We can’t accept this type of file.`)
      else if (!file.size) rejected.push(`${file.name}: This file is empty.`)
      else if (file.size > maxMb * 1024 * 1024)
        rejected.push(`${file.name}: This file is ${formatBytes(file.size)}. Each file can be up to ${maxMb} MB.`)
      else if (items.some(same) || added.some(same)) rejected.push(`${file.name}: This file is already attached.`)
      else if (added.length >= room) skipped++
      else
        added.push({
          id: ++lastId,
          file,
          name: file.name,
          size: file.size,
          kind: type.kind,
          type: type.type,
          preview: type.kind === 'image' ? URL.createObjectURL(file) : null,
        })
    }
    if (skipped)
      rejected.push(
        `You can attach up to ${MAX_ATTACHMENTS} files, so ${skipped} ${skipped === 1 ? 'file wasn’t' : 'files weren’t'} added.`,
      )
    setProblems(rejected)
    if (added.length) setItems((current) => [...current, ...added])
  }

  function remove(item) {
    const index = items.indexOf(item)
    const next = items[index + 1] || items[index - 1]
    setItems((current) => current.filter((other) => other.id !== item.id))
    setProblems([])
    // The row is gone, so keep keyboard focus nearby: the next file's remove
    // button, or the picker once the list is empty.
    requestAnimationFrame(() =>
      (next ? list.current?.querySelector(`[data-attachment="${next.id}"]`) : chooser.current)?.focus(),
    )
  }

  // Copies the FileList before clearing the input, so the same file can be
  // picked again after it's removed.
  const take = (event) => {
    add([...event.target.files])
    event.target.value = ''
  }

  return (
    <div
      className={'attachments' + (compact ? ' compact' : '') + (dragging ? ' over' : '')}
      role="group"
      aria-labelledby={id + '-label'}
      onDragOver={(e) => {
        if (disabled || room <= 0) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        add([...e.dataTransfer.files])
      }}
    >
      <div className="attach-head">
        <span className="attach-label" id={id + '-label'}>
          {label}
        </span>
        {items.length > 0 && (
          <span className="attach-count">
            {items.length} of {MAX_ATTACHMENTS}
          </span>
        )}
      </div>
      {hint && <p className="attach-hint">{hint}</p>}
      <input ref={picker} type="file" hidden multiple accept={attachmentAccept} aria-label={label} onChange={take} />
      {/* image/* lets phones offer the camera next to the photo library. */}
      <input ref={camera} type="file" hidden multiple accept="image/*" aria-label="Add Photos" onChange={take} />
      {items.length > 0 && (
        <ul className="attach-list" ref={list} aria-label="Attached Files">
          {items.map((item) => (
            <li key={item.id}>
              <FileThumb name={item.name} preview={item.preview} />
              <span className="attach-text">
                <strong>{item.name}</strong>
                <small>{fileFacts(item)}</small>
              </span>
              <button
                type="button"
                className="attach-remove"
                data-attachment={item.id}
                aria-label={`Remove ${item.name}`}
                title="Remove"
                disabled={disabled}
                onClick={() => remove(item)}
              >
                <Cross />
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <div className="attach-add">
          <button
            type="button"
            ref={chooser}
            className="attach-zone"
            disabled={disabled}
            aria-describedby={id + '-formats'}
            onClick={() => picker.current.click()}
          >
            {compact ? (
              <Plus />
            ) : (
              <svg
                aria-hidden="true"
                width="30"
                height="30"
                viewBox="0 0 40 40"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              >
                <path d="M20 26V5m-8 8 8-8 8 8M5 23v7q0 5 5 5h20q5 0 5-5v-7" />
              </svg>
            )}
            <strong>{items.length ? 'Add More' : 'Add Photos or Files'}</strong>
            <small className="when-fine">or drop them here</small>
          </button>
          <button
            type="button"
            className="attach-photos"
            disabled={disabled}
            onClick={() => camera.current.click()}
          >
            <Camera />
            Photos
          </button>
        </div>
      )}
      <p className="attach-formats" id={id + '-formats'}>
        {attachmentFormats}. Up to {MAX_ATTACHMENTS} files, {maxMb} MB each.
      </p>
      {notice && !items.length && <p className="attach-notice">{notice}</p>}
      {(problems.length > 0 || error) && (
        <div className="attach-problems" role="alert">
          {error && <p>{error}</p>}
          {problems.map((problem, i) => (
            <p key={i}>{problem}</p>
          ))}
        </div>
      )}
    </div>
  )
}
