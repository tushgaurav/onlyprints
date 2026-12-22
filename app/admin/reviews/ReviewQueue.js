'use client'
import { useOptimistic, useState, useTransition } from 'react'
import Link from 'next/link'
import Stars from '../../reviews/Stars'
import { REVIEW_LIMITS, highlightLabel, ratingLabels } from '@/lib/reviews'
import Button from '../ui/Button'
import Drawer from '../ui/Drawer'
import Field from '../ui/Field'
import Icon from '../ui/Icon'
import { Textarea } from '../ui/inputs'
import { toast } from '../ui/toast'
import { formatDay, formatDateTime, isoTime } from '../ui/format'
import useCatalogForm from '../catalog/useCatalogForm'
import { saveReplyAction, setReviewHiddenAction } from './actions'

const offline = 'Couldn’t reach the server. Check your connection and try again.'

// The reviews, newest first. Each can be hidden from the reviews page (or
// shown again) in place, and answered with a public reply in a side sheet.
// rows: from listReviewsForAdmin (lib/review-data.js).
export default function ReviewQueue({ rows }) {
  const [replying, setReplying] = useState(null) // { id, key }
  const [drawerOpen, setDrawerOpen] = useState(false)
  // The saved row, so the sheet shows the reply as it is now.
  const review = replying ? rows.find((r) => r.id === replying.id) : null

  function reply(id) {
    setReplying({ id, key: `${id}-${Date.now()}` })
    setDrawerOpen(true)
  }
  const close = () => setDrawerOpen(false)

  return (
    <>
      <ol className="review-queue">
        {rows.map((r) => (
          <ReviewEntry key={r.id} review={r} onReply={() => reply(r.id)} />
        ))}
      </ol>
      <Drawer
        open={drawerOpen}
        onClose={close}
        title={review ? `Reply to ${review.displayName}` : ''}
        meta={review ? 'Shown under the review on the reviews page, from OnlyPrints.' : null}
      >
        {review && <ReplyForm key={replying.key} review={review} onDone={close} />}
      </Drawer>
    </>
  )
}

function ReviewEntry({ review, onReply }) {
  const [hidden, setHidden] = useOptimistic(review.hidden)
  const [pending, startTransition] = useTransition()
  const { order, subject } = review

  // The tag and the row change at once; the server's answer confirms it, or
  // the row goes back as it was with an error toast.
  function toggle() {
    const next = !hidden
    startTransition(async () => {
      setHidden(next)
      let result
      try {
        result = await setReviewHiddenAction(review.id, next)
      } catch {
        result = { ok: false, error: offline }
      }
      if (!result.ok) return void toast.error(next ? 'Couldn’t hide the review' : 'Couldn’t show the review', { description: result.error })
      toast(next ? 'Review hidden' : 'Review shown', {
        description: next ? 'It’s off the reviews page and the product pages.' : 'It’s back on the reviews page.',
      })
    })
  }

  return (
    <li className="review-entry" data-hidden={hidden || undefined}>
      <div className="review-entry-main">
        <div className="review-entry-head">
          <Stars value={review.rating} size={15} label={null} />
          <strong>
            {ratingLabels[review.rating]}
            <span className="visually-hidden">, {review.rating} of 5 stars</span>
          </strong>
          {hidden && <span className="tag tag-outline">Hidden</span>}
          <time dateTime={isoTime(review.createdAt)} title={formatDateTime(review.createdAt)}>
            {formatDay(review.createdAt)}
          </time>
        </div>
        {review.body ? (
          <p className="review-entry-body">{review.body}</p>
        ) : (
          <p className="review-entry-body muted">Stars only, no words.</p>
        )}
        {review.highlights.length > 0 && (
          <ul className="review-entry-tags" aria-label="What stood out">
            {review.highlights.map((id) => (
              <li key={id}>
                <span className="tag">{highlightLabel(id)}</span>
              </li>
            ))}
          </ul>
        )}
        {review.photos.length > 0 && (
          <ul className="review-entry-photos" aria-label="Photos">
            {review.photos.map((photo, i) => (
              <li key={photo.id}>
                <a href={photo.url} target="_blank" rel="noreferrer" aria-label={`Photo ${i + 1}, full size`}>
                  <img src={photo.thumb} alt="" width="64" height="64" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        )}
        {review.reply && (
          <div className="review-entry-reply">
            <p className="review-entry-reply-by">
              Your reply{review.replyBy && `, by ${review.replyBy}`}
              {review.repliedAt && ` on ${formatDay(review.repliedAt)}`}
            </p>
            <p>{review.reply}</p>
          </div>
        )}
        <div className="review-entry-actions">
          <Button size="sm" variant={hidden ? 'primary' : 'secondary'} onClick={toggle} type="button" disabled={pending}>
            {hidden ? 'Show on Site' : 'Hide'}
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={onReply}>
            {review.reply ? 'Edit Reply' : 'Reply'}
          </Button>
          {!hidden && (
            <a className="link review-entry-site" href={`/reviews#review-${review.id}`} target="_blank" rel="noreferrer">
              View on Site
              <Icon name="external" size={13} />
            </a>
          )}
        </div>
      </div>

      <dl className="review-entry-meta">
        <div>
          <dt>Shown as</dt>
          <dd>
            {review.displayName}
            {review.location && <span className="cell-sub">{review.location}</span>}
          </dd>
        </div>
        <div>
          <dt>Order</dt>
          <dd>
            <Link className="link ref" href={`/admin/orders/${order.reference}`}>
              {order.reference}
            </Link>
            <span className="cell-sub">
              {subject.name}
              {subject.detail && `, ${subject.detail}`}
            </span>
          </dd>
        </div>
        <div>
          <dt>Customer</dt>
          <dd>
            {order.userId ? (
              <Link className="link" href={`/admin/customers/${order.userId}`}>
                {order.name}
              </Link>
            ) : (
              order.name
            )}
            <span className="cell-sub">{order.email}</span>
          </dd>
        </div>
      </dl>
    </li>
  )
}

function ReplyForm({ review, onDone }) {
  const form = useCatalogForm(saveReplyAction, (result) => {
    toast(result.reply ? 'Reply saved' : 'Reply removed', {
      description: result.reply ? 'It’s on the reviews page under the review.' : undefined,
    })
    onDone()
  })
  const [length, setLength] = useState(review.reply.length)

  function remove() {
    const data = new FormData()
    data.set('id', review.id)
    data.set('reply', '')
    form.run(data)
  }

  return (
    <form className="drawer-form" method="post" onSubmit={form.onSubmit} onChange={form.touch}>
      <div className="drawer-body">
        <input type="hidden" name="id" value={review.id} />
        <figure className="reply-to">
          <Stars value={review.rating} size={14} label={`${review.rating} of 5 stars`} />
          {review.body ? <blockquote>{review.body}</blockquote> : <p className="muted">Stars only, no words.</p>}
          <figcaption>
            {review.displayName}, {formatDay(review.createdAt)}
          </figcaption>
        </figure>
        <Field
          label="Your reply"
          hint="Thank them, or answer what went wrong. Everyone reading the review sees it."
          error={form.errors.reply}
        >
          <Textarea
            name="reply"
            rows={7}
            maxLength={REVIEW_LIMITS.reply}
            defaultValue={review.reply}
            onChange={(event) => setLength(event.target.value.length)}
            data-autofocus
          />
        </Field>
        <p className="reply-count" aria-live="polite">
          {length} of {REVIEW_LIMITS.reply} characters
        </p>
      </div>
      <div className="drawer-foot">
        {form.message && (
          <p className="field-err drawer-alert" role="alert">
            {form.message}
          </p>
        )}
        {review.reply && (
          <div className="drawer-remove">
            <Button type="button" variant="ghost" onClick={remove} disabled={form.pending}>
              Remove Reply
            </Button>
          </div>
        )}
        <div className="form-buttons">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button variant="primary" pending={form.pending}>
            {review.reply ? 'Save Reply' : 'Post Reply'}
          </Button>
        </div>
      </div>
    </form>
  )
}
