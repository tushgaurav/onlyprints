// Uploads files straight to storage before an order or project request is
// sent: asks /api/uploads for one signed link per file, then PUTs each file to
// its link (S3, not this app's server). XMLHttpRequest because fetch can't
// report upload progress.
import { attachmentType } from '@/lib/attachment-types'

export class UploadError extends Error {}

const AT_ONCE = 3

// files: File[]. onProgress(fraction) reports bytes sent across all files, 0–1.
// purpose: 'model' for STLs to print, 'attachment' for reference files
// (photos, drawings, CAD). Returns the upload ids, in order. Throws UploadError
// with a message for the customer.
export async function uploadFiles(files, onProgress = () => {}, { purpose = 'model' } = {}) {
  if (!files.length) return []
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ purpose, files: files.map((file) => ({ name: file.name, size: file.size })) }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.uploads?.length !== files.length)
    throw new UploadError(data.error || 'We couldn’t start the upload. Please try again.')

  // The signed link only covers the length, so the type is a label for
  // whoever downloads the file later.
  const typeOf = (file) =>
    purpose === 'attachment' ? attachmentType(file.name)?.type || 'application/octet-stream' : 'model/stl'
  const total = files.reduce((sum, file) => sum + file.size, 0) || 1
  const sent = files.map(() => 0)
  const report = () => onProgress(sent.reduce((a, b) => a + b, 0) / total)
  const running = new Set()
  let next = 0
  async function work() {
    while (next < files.length) {
      const i = next++
      await put(data.uploads[i].url, files[i], typeOf(files[i]), running, (loaded) => {
        sent[i] = loaded
        report()
      })
      sent[i] = files[i].size
      report()
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, files.length) }, work))
  } catch (error) {
    // One file failed: stop the rest, the order can't be placed anyway.
    next = files.length
    for (const xhr of running) xhr.abort()
    throw error
  }
  return data.uploads.map((upload) => upload.id)
}

function put(url, file, type, running, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const failed = () =>
      new UploadError(`We couldn’t upload ${file.name}. Check your connection and try again.`)
    running.add(xhr)
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', type)
    xhr.upload.onprogress = (event) => onProgress(event.loaded)
    xhr.onload = () => {
      running.delete(xhr)
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(failed())
    }
    xhr.onerror = xhr.onabort = () => {
      running.delete(xhr)
      reject(failed())
    }
    xhr.send(file)
  })
}
