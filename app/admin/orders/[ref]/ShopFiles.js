'use client'
import { useActionState, useEffect, useId, useRef, useState } from 'react'
import { addOrderFilesAction, deleteOrderFileAction, shareOrderFileAction } from '../../actions'
import { uploadFiles, UploadError } from '@/app/order/upload'
import {
  MAX_ATTACHMENTS,
  attachmentAccept,
  attachmentType,
  extensionOf,
  formatBytes,
  isViewableImage,
} from '@/lib/attachment-types'
import Button, { buttonClass } from '../../ui/Button'
import Icon from '../../ui/Icon'
import { Switch } from '../../ui/inputs'
import { toast } from '../../ui/toast'
import { formatDateTime, isoTime } from '../../ui/format'

// Files the shop keeps with a job: design files, photos of the print, and so
// on (lib/attachments.js). Each row can be shared with the customer, made
// internal again, downloaded or deleted; the uploader below adds more. Every
// change re-renders the order page from the server, so the list is always
// what's stored.

const offline = 'Couldn’t reach the server. Check your connection and try again.'
const kinds = { image: 'Image', photo: 'Photo', document: 'Document', cad: 'CAD file', archive: 'Archive' }

// Same admin route the customer's files use: it checks the session on every
// request, so the links outlive the page's signed S3 links.
const fileHref = (file, inline) => `/api/admin/files/${encodeURIComponent(file.fileId)}${inline ? '?inline=1' : ''}`

// A server action wrapped for useActionState: a network failure comes back
// as an error instead of throwing, and onDone runs once the server has saved.
function useFileAction(action, onDone) {
  return useActionState(async (previous, formData) => {
    let result
    try {
      result = await action(previous, formData)
    } catch {
      result = { ok: false, error: offline }
    }
    if (result.ok) onDone(result)
    else toast.error('Couldn’t change the file', { description: result.error })
    return result
  }, {})
}

function ShareButton({ reference, file }) {
  const [, action, pending] = useFileAction(shareOrderFileAction, (result) =>
    toast(result.shared ? 'File shared' : 'File made internal', {
      description: result.shared
        ? `${result.name} is on the customer’s order page.`
        : `${result.name} is hidden from the customer.`,
    }),
  )
  return (
    <form action={action}>
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="id" value={file.id} />
      <input type="hidden" name="shared" value={file.sharedWithCustomer ? '0' : '1'} />
      <Button variant="ghost" size="sm" pending={pending}>
        {file.sharedWithCustomer ? 'Stop Sharing' : 'Share'}
        <span className="visually-hidden"> {file.name}</span>
      </Button>
    </form>
  )
}

// Two presses: the first arms it, the second deletes. Disarms after 4 s.
function DeleteButton({ reference, file }) {
  const [armed, setArmed] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const [, action, pending] = useFileAction(deleteOrderFileAction, (result) =>
    toast('File deleted', { description: result.name }),
  )
  function arm() {
    setArmed(true)
    timer.current = setTimeout(() => setArmed(false), 4000)
  }
  return (
    <form action={action} onSubmit={() => clearTimeout(timer.current)}>
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="id" value={file.id} />
      {armed || pending ? (
        <Button variant="danger" size="sm" pending={pending}>
          Confirm Delete<span className="visually-hidden"> {file.name}</span>
        </Button>
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={arm}>
          Delete<span className="visually-hidden"> {file.name}</span>
        </Button>
      )}
    </form>
  )
}

function ShopFile({ reference, file }) {
  const image = isViewableImage(file.contentType) && file.fileId
  const shared = file.sharedWithCustomer
  return (
    <li className="ref-file shop-file">
      {image ? (
        <a className="ref-ext shop-file-thumb" href={fileHref(file, true)} target="_blank" rel="noopener noreferrer">
          <img src={file.url ?? fileHref(file, true)} alt="" loading="lazy" decoding="async" />
          <span className="visually-hidden">Open {file.name} full size</span>
        </a>
      ) : (
        <span className="ref-ext" aria-hidden="true">
          {extensionOf(file.name).slice(0, 4).toUpperCase() || 'FILE'}
        </span>
      )}
      <div className="ref-file-text">
        <span className="shop-file-head">
          <span className="ref-name">{file.name}</span>
          <span className={'tag ' + (shared ? 'tag-sage' : 'tag-outline')}>{shared ? 'Shared' : 'Internal'}</span>
        </span>
        <span className="muted">
          {kinds[attachmentType(file.name)?.kind] || 'File'}, <span className="figure">{formatBytes(file.size)}</span>
          {' · '}
          {file.addedByName ? `Added by ${file.addedByName}, ` : 'Added '}
          <time dateTime={isoTime(file.createdAt)}>{formatDateTime(file.createdAt)}</time>
        </span>
      </div>
      {file.fileId ? (
        <div className="ref-file-actions">
          <ShareButton reference={reference} file={file} />
          <a className={buttonClass({ size: 'sm' })} href={fileHref(file)} download>
            <Icon name="download" size={14} />
            Download<span className="visually-hidden"> {file.name}</span>
          </a>
          <DeleteButton reference={reference} file={file} />
        </div>
      ) : (
        <span className="ref-gone">No longer stored</span>
      )}
    </li>
  )
}

// Picks or takes dropped files, uploads them straight to storage, then adds
// them to the order. They're checked here the way the server will check them,
// so a wrong type or size is caught before anything uploads.
function Uploader({ reference, maxMb }) {
  const id = useId()
  const input = useRef(null)
  const [shared, setShared] = useState(false)
  // null when idle; 0–1 while uploading; 'saving' while the server checks them.
  const [progress, setProgress] = useState(null)
  const [count, setCount] = useState(0)
  const [problems, setProblems] = useState([])
  const [dragging, setDragging] = useState(false)
  const busy = progress !== null

  async function add(picked) {
    if (busy || !picked.length) return
    const accepted = []
    const rejected = []
    for (const file of picked) {
      if (!attachmentType(file.name)) rejected.push(`${file.name}: This type of file can’t be added.`)
      else if (!file.size) rejected.push(`${file.name}: This file is empty.`)
      else if (file.size > maxMb * 1024 * 1024)
        rejected.push(`${file.name}: This file is ${formatBytes(file.size)}. Each file can be up to ${maxMb} MB.`)
      else accepted.push(file)
    }
    if (accepted.length > MAX_ATTACHMENTS) {
      rejected.push(`Add up to ${MAX_ATTACHMENTS} files at a time.`)
      accepted.length = 0
    }
    setProblems(rejected)
    if (!accepted.length) return

    setCount(accepted.length)
    setProgress(0)
    try {
      const uploads = await uploadFiles(accepted, setProgress, { purpose: 'attachment' })
      setProgress('saving')
      const result = await addOrderFilesAction({
        reference,
        shared,
        files: accepted.map((file, i) => ({ upload: uploads[i], name: file.name })),
      })
      if (!result.ok) setProblems([result.error])
      else
        toast(result.count === 1 ? 'File added' : `${result.count} files added`, {
          description: shared ? 'Shared with the customer.' : 'Internal: only the shop sees them.',
        })
    } catch (error) {
      setProblems([error instanceof UploadError ? error.message : offline])
    } finally {
      setProgress(null)
    }
  }

  // Announced once per step; the bar shows how far the upload has got.
  const status =
    progress === 'saving'
      ? 'Checking and saving…'
      : progress !== null
        ? `Uploading ${count === 1 ? 'a file' : `${count} files`}…`
        : ''

  return (
    <div
      className={'shop-upload' + (dragging ? ' is-over' : '')}
      onDragOver={(event) => {
        if (busy) return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        add([...event.dataTransfer.files])
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={attachmentAccept}
        aria-label="Add Files"
        onChange={(event) => {
          // Copied before clearing, so the same file can be picked again.
          const picked = [...event.target.files]
          event.target.value = ''
          add(picked)
        }}
      />
      <div className="shop-upload-row">
        <Button type="button" size="sm" pending={busy} onClick={() => input.current.click()} aria-describedby={id + '-formats'}>
          <Icon name="upload" size={14} />
          Add Files
        </Button>
        <span className="muted shop-upload-hint">or drop them here</span>
        <Switch
          className="shop-upload-share"
          label="Share with the customer"
          checked={shared}
          disabled={busy}
          onChange={(event) => setShared(event.target.checked)}
        />
      </div>
      {busy && (
        <div className="shop-upload-progress">
          <progress
            max="1"
            value={typeof progress === 'number' ? progress : undefined}
            aria-label="Upload progress"
          />
        </div>
      )}
      <p className="muted shop-upload-formats" id={id + '-formats'} role="status">
        {status || `Photos, PDFs, CAD files or ZIP. Up to ${MAX_ATTACHMENTS} at a time, ${maxMb} MB each.`}
      </p>
      {problems.length > 0 && (
        <div className="field-err" role="alert">
          {problems.map((problem, i) => (
            <p key={i}>{problem}</p>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ShopFiles({ reference, files, maxMb }) {
  return (
    <>
      {files.length > 0 && (
        <ul className="ref-files shop-files">
          {files.map((file) => (
            <ShopFile key={file.id} reference={reference} file={file} />
          ))}
        </ul>
      )}
      <Uploader reference={reference} maxMb={maxMb} />
    </>
  )
}
