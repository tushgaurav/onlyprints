'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { deleteProductAction, saveProductAction } from './actions'
import { PhotoError, shrinkPhoto } from '@/lib/photo-shrink'
import useCatalogForm from '../catalog/useCatalogForm'
import { Footer } from '../catalog/forms'
import Button from '../ui/Button'
import Field from '../ui/Field'
import { Select, Switch, Textarea, TextInput } from '../ui/inputs'
import ColorInput from '../ui/ColorInput'
import { toast } from '../ui/toast'
import { ProductVisual } from '../../products/ProductCard'
import {
  DEFAULT_ART,
  DEFAULT_PRODUCT_COLOR,
  PRODUCT_LIMITS as LIMITS,
  productArts,
  productHref,
} from '@/lib/products'

// Drawer contents for one product. Saves with a server action, shows field
// errors inline, and closes with a toast when saved.

// The picture as the products page shows it, with the buttons that change it.
// A picked photo is shrunk here and sent with the form when it's saved.
function Picture({ product, art, color, name, photo, removed, onPick, onRemove, onRestore, error }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const hintId = useId()
  const image = photo ? photo.url : removed ? null : (product?.image ?? null)
  const message = problem || error

  async function pick(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // so the same file can be picked again
    if (!file) return
    setBusy(true)
    setProblem(null)
    try {
      onPick(await shrinkPhoto(file))
    } catch (failure) {
      setProblem(failure instanceof PhotoError ? failure.message : 'We couldn’t read that photo. Try another one.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={'field product-picture' + (message ? ' has-error' : '')}>
      <ProductVisual
        product={{ image, art, color }}
        alt={image ? `Photo of ${name || 'this product'}` : ''}
        eager
      />
      <div className="product-picture-text">
        <span className="field-label">{image ? 'Photo' : 'Drawing'}</span>
        <p className="field-hint" id={hintId}>
          {image
            ? 'Shown on the card and the product’s page, cropped to 4:3.'
            : 'Shown until you upload a photo. A landscape photo (4:3) fits best.'}
        </p>
        <div className="product-picture-actions">
          {/* No name: the shrunk copy is sent, not the file that was picked. */}
          <input
            ref={input}
            className="visually-hidden"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            tabIndex={-1}
            aria-hidden="true"
            onChange={pick}
          />
          <Button
            type="button"
            size="sm"
            pending={busy}
            aria-describedby={hintId}
            onClick={() => input.current?.click()}
          >
            {image ? 'Replace Photo' : 'Upload Photo'}
          </Button>
          {image && (
            <Button type="button" size="sm" variant="ghost" onClick={onRemove}>
              Remove Photo
            </Button>
          )}
          {!image && removed && (
            <Button type="button" size="sm" variant="ghost" onClick={onRestore}>
              Keep Photo
            </Button>
          )}
        </div>
        {message && (
          <p className="field-err" role="alert">
            {message}
          </p>
        )}
      </div>
    </div>
  )
}

// categories: names already in use, offered as suggestions.
export default function ProductForm({ product, categories, onDone }) {
  const form = useCatalogForm(saveProductAction, (result) => {
    toast(result.created ? 'Product added' : 'Product saved', { description: result.name })
    onDone()
  })
  const [name, setName] = useState(product?.name ?? '')
  const [art, setArt] = useState(product?.art ?? DEFAULT_ART)
  const [color, setColor] = useState(product?.color ?? DEFAULT_PRODUCT_COLOR)
  const [photo, setPhoto] = useState(null) // { blob, url }: picked, not saved yet
  const [removed, setRemoved] = useState(false)
  const errors = form.errors
  const listId = useId()

  // The preview address of a picked photo lives as long as it's shown.
  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])

  function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (photo) data.set('photo', photo.blob, 'photo')
    form.run(data)
  }

  return (
    <form
      className="drawer-form"
      method="post"
      onSubmit={submit}
      onChange={(e) => {
        form.touch(e)
        if (e.target.name === 'name') setName(e.target.value)
        if (e.target.name === 'art') setArt(e.target.value)
      }}
      noValidate
    >
      <div className="drawer-body">
        {product && <input type="hidden" name="id" value={product.id} />}
        {/* Tells the sheet a photo change is unsaved (it compares the form's values). */}
        <input type="hidden" name="photoChange" value={photo ? photo.url : removed ? 'removed' : ''} />
        {removed && !photo && <input type="hidden" name="removePhoto" value="on" />}
        <Picture
          product={product}
          art={art}
          color={color}
          name={name}
          photo={photo}
          removed={removed}
          error={errors.photo}
          onPick={(blob) => {
            setPhoto({ blob, url: URL.createObjectURL(blob) })
            setRemoved(false)
          }}
          onRemove={() => {
            setPhoto(null)
            setRemoved(Boolean(product?.image))
          }}
          onRestore={() => setRemoved(false)}
        />
        <Field label="Name" hint="On the card and at the top of the product’s page." error={errors.name}>
          <TextInput
            name="name"
            defaultValue={product?.name ?? ''}
            maxLength={LIMITS.name}
            required
            data-autofocus={!product || undefined}
            autoComplete="off"
          />
        </Field>
        <Field
          label="Category"
          hint="Products with the same category share a filter on the products page."
          error={errors.category}
        >
          <TextInput
            name="category"
            defaultValue={product?.category ?? ''}
            maxLength={LIMITS.category}
            list={listId}
            required
            autoComplete="off"
          />
        </Field>
        <datalist id={listId}>
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <Field label="Summary" hint="One line under the name." error={errors.tagline} optional>
          <TextInput name="tagline" defaultValue={product?.tagline ?? ''} maxLength={LIMITS.tagline} autoComplete="off" />
        </Field>
        <Field
          label="Description"
          hint="A few sentences on the product’s page. Leave an empty line between paragraphs."
          error={errors.description}
          optional
        >
          <Textarea name="description" rows={6} defaultValue={product?.text.description ?? ''} maxLength={LIMITS.description} />
        </Field>
        <Field
          label="What the customer sends"
          hint="One per line, like “Two or three clear photos of the face”. Also shown on the request form."
          error={errors.sends}
          optional
        >
          <Textarea name="sends" rows={4} defaultValue={product?.text.sends ?? ''} />
        </Field>
        <Field
          label="What they can choose"
          hint="One per line: sizes, colors, finishes, quantities."
          error={errors.options}
          optional
        >
          <Textarea name="options" rows={4} defaultValue={product?.text.options ?? ''} />
        </Field>
        <div className="form-grid form-grid-2">
          <Field label="Material" hint="Like “PLA, in two colors”." error={errors.material} optional>
            <TextInput name="material" defaultValue={product?.material ?? ''} maxLength={LIMITS.material} autoComplete="off" />
          </Field>
          <Field label="Ready in" hint="Finishes “Ready in …”, like “5 to 7 days”." error={errors.leadTime} optional>
            <TextInput name="leadTime" defaultValue={product?.leadTime ?? ''} maxLength={LIMITS.leadTime} autoComplete="off" />
          </Field>
          <Field label="Drawing" hint="Stands in until there’s a photo." error={errors.art}>
            <Select name="art" defaultValue={art}>
              {productArts.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Color" hint="Tints the drawing and its tile." error={errors.color}>
            <ColorInput name="color" defaultValue={color} onChange={setColor} />
          </Field>
        </div>
        <Switch
          name="featured"
          defaultChecked={product?.featured ?? false}
          label="Featured"
          description="The first two featured products get the large cards at the top of the products page."
        />
        <Switch
          name="active"
          defaultChecked={product ? product.active : true}
          label="Offered on the products page"
          description="Turn off to hide it. Requests already placed keep its name."
        />
        {product && (
          <p className="product-address">
            <span>Page address</span>
            {product.active ? (
              <a href={productHref(product.slug)} target="_blank" rel="noreferrer">
                {productHref(product.slug)}
              </a>
            ) : (
              <code>{productHref(product.slug)}</code>
            )}
            <small>Stays the same when you rename the product, so links keep working.</small>
          </p>
        )}
      </div>
      <Footer
        form={form}
        row={product}
        noun="product"
        deleteAction={deleteProductAction}
        onDone={onDone}
        onCancel={onDone}
        saveLabel={product ? 'Save Product' : 'Add Product'}
      />
    </form>
  )
}
