'use client'
import Button from '../ui/Button'
import { toast } from '../ui/toast'

export default function ToastDemo() {
  return (
    <div className="kit-row">
      <Button type="button" onClick={() => toast('Material saved', { description: 'PETG is live on the order page.' })}>
        Show Success Toast
      </Button>
      <Button type="button" onClick={() => toast.error('Couldn’t save', { description: 'Rate must be a positive number.' })}>
        Show Error Toast
      </Button>
    </div>
  )
}
