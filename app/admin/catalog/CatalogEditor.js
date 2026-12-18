'use client'
import { startTransition, useOptimistic, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { moveRowAction } from './actions'
import { ColorForm, MaterialForm, QualityForm } from './forms'
import SettingsForm from './SettingsForm'
import { tabIds, tabs } from './tabs'
import Drawer from '../ui/Drawer'
import Button from '../ui/Button'
import Icon from '../ui/Icon'
import EmptyState from '../ui/EmptyState'
import { toast } from '../ui/toast'
import { money } from '@/lib/pricing'


// ── Reordering ──────────────────────────────────────────────────────────────

// Rows move the moment the arrow is pressed (useOptimistic); the server's order
// replaces it when the action returns. Focus stays on the arrow that was pressed.
function useReorder(kind, rows) {
  const [shown, move] = useOptimistic(rows, (list, { id, direction }) => {
    const from = list.findIndex((r) => r.id === id)
    const to = from + (direction === 'up' ? -1 : 1)
    if (from < 0 || to < 0 || to >= list.length) return list
    const next = [...list]
    ;[next[from], next[to]] = [next[to], next[from]]
    return next
  })
  function reorder(id, direction) {
    startTransition(async () => {
      move({ id, direction })
      const data = new FormData()
      data.set('kind', kind)
      data.set('id', id)
      data.set('direction', direction)
      let result
      try {
        result = await moveRowAction({}, data)
      } catch {
        result = { ok: false, error: 'Couldn’t reach the server. Check your connection and try again.' }
      }
      if (!result.ok) toast.error('Couldn’t change the order', { description: result.error })
    })
    requestAnimationFrame(() => {
      const button =
        document.querySelector(`[data-move="${kind}-${id}-${direction}"]:not(:disabled)`) ||
        document.querySelector(`[data-move^="${kind}-${id}-"]:not(:disabled)`)
      button?.focus()
    })
  }
  return [shown, reorder]
}

function MoveButtons({ kind, row, index, total, reorder, label }) {
  return (
    <span className="move above-row">
      <button
        type="button"
        className="move-btn"
        data-move={`${kind}-${row.id}-up`}
        disabled={index === 0}
        aria-label={`Move ${label} up`}
        onClick={() => reorder(row.id, 'up')}
      >
        <Icon name="up" />
      </button>
      <button
        type="button"
        className="move-btn"
        data-move={`${kind}-${row.id}-down`}
        disabled={index === total - 1}
        aria-label={`Move ${label} down`}
        onClick={() => reorder(row.id, 'down')}
      >
        <Icon name="down" />
      </button>
    </span>
  )
}

const Hidden = () => <span className="tag tag-outline">Hidden</span>

function Intro({ children, action }) {
  return (
    <div className="catalog-intro">
      <p>{children}</p>
      {action}
    </div>
  )
}

// ── Tabs ────────────────────────────────────────────────────────────────────

function MaterialsTab({ data, open }) {
  const [rows, reorder] = useReorder('material', data.materials)
  const colorById = Object.fromEntries(data.colors.map((c) => [c.id, c]))
  const offered = rows.filter((m) => m.active).length
  return (
    <>
      <Intro
        action={
          <Button type="button" variant="primary" onClick={() => open('material', null)}>
            Add material
          </Button>
        }
      >
        Buttons on the order page, in this order. The first offered material is preselected.
      </Intro>
      {!offered && (
        <p className="catalog-warning" role="status">
          <Icon name="alert" /> No material is offered, so the order page says ordering is paused.
        </p>
      )}
      {rows.length ? (
        <div className="table-wrap">
          <table className="table catalog-table">
            <thead>
              <tr>
                <th>Material</th>
                <th className="num">Price</th>
                <th className="num col-opt">Density</th>
                <th className="col-opt">Colors</th>
                <th className="move-col">
                  <span className="visually-hidden">Order</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => (
                <tr key={m.id} data-hidden={!m.active || undefined}>
                  <td>
                    <span className="row-title">
                      <button type="button" className="row-link" onClick={() => open('material', m.id)}>
                        {m.name}
                      </button>
                      {!m.active && <Hidden />}
                    </span>
                    {m.description && <span className="cell-sub">{m.description}</span>}
                  </td>
                  <td className="num">
                    {m.compareAtRate > m.rate && <s className="was">{money(m.compareAtRate)}</s>}
                    <span className="figure">{money(m.rate)}</span>
                    <span className="unit"> / g</span>
                  </td>
                  <td className="num col-opt">{m.density} g/cm³</td>
                  <td className="col-opt">
                    <span className="dots" aria-label={m.colorIds.map((id) => colorById[id]?.name).join(', ')}>
                      {m.colorIds.map((id) => (
                        <span
                          key={id}
                          className="filament"
                          data-off={!colorById[id]?.active || undefined}
                          style={{ '--paint': colorById[id]?.hex }}
                          title={colorById[id]?.name}
                        />
                      ))}
                      <span className="dots-count">{m.colorIds.length}</span>
                    </span>
                  </td>
                  <td className="move-col">
                    <MoveButtons kind="material" row={m} index={i} total={rows.length} reorder={reorder} label={m.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No materials yet"
          action={
            <Button type="button" variant="primary" onClick={() => open('material', null)}>
              Add material
            </Button>
          }
        >
          Add the first filament customers can choose.
        </EmptyState>
      )}
    </>
  )
}

function ColorsTab({ data, open }) {
  const [rows, reorder] = useReorder('color', data.colors)
  const materialById = Object.fromEntries(data.materials.map((m) => [m.id, m]))
  return (
    <>
      <Intro
        action={
          <Button type="button" variant="primary" onClick={() => open('color', null)}>
            Add color
          </Button>
        }
      >
        The palette. Each material shows its colors as swatches in this order.
      </Intro>
      {rows.length ? (
        <div className="table-wrap">
          <table className="table catalog-table">
            <thead>
              <tr>
                <th>Color</th>
                <th className="col-opt">Hex</th>
                <th>Stocked for</th>
                <th className="move-col">
                  <span className="visually-hidden">Order</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c, i) => (
                <tr key={c.id} data-hidden={!c.active || undefined}>
                  <td>
                    <span className="row-title">
                      <span
                        className="filament filament-lg"
                        data-translucent={c.translucent || undefined}
                        style={{ '--paint': c.hex }}
                        aria-hidden="true"
                      />
                      <button type="button" className="row-link" onClick={() => open('color', c.id)}>
                        {c.name}
                      </button>
                      {!c.active && <Hidden />}
                    </span>
                    {c.translucent && <span className="cell-sub cell-indent">Translucent</span>}
                  </td>
                  <td className="col-opt">
                    <span className="hex">{c.hex.toUpperCase()}</span>
                  </td>
                  <td>
                    {c.materialIds.length ? (
                      c.materialIds.map((id) => materialById[id]?.name).join(', ')
                    ) : (
                      <span className="muted">No materials</span>
                    )}
                  </td>
                  <td className="move-col">
                    <MoveButtons kind="color" row={c} index={i} total={rows.length} reorder={reorder} label={c.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No colors yet"
          action={
            <Button type="button" variant="primary" onClick={() => open('color', null)}>
              Add color
            </Button>
          }
        >
          Add a color, then pick it for a material.
        </EmptyState>
      )}
    </>
  )
}

function LayersTab({ data, open }) {
  const [rows, reorder] = useReorder('quality', data.qualities)
  return (
    <>
      <Intro
        action={
          <Button type="button" variant="primary" onClick={() => open('quality', null)}>
            Add layer height
          </Button>
        }
      >
        The layer height list on the order page. The multiplier scales the filament price.
      </Intro>
      {!rows.some((q) => q.active) && (
        <p className="catalog-warning" role="status">
          <Icon name="alert" /> No layer height is offered, so the order page says ordering is paused.
        </p>
      )}
      {rows.length ? (
        <div className="table-wrap">
          <table className="table catalog-table">
            <thead>
              <tr>
                <th>Name</th>
                <th className="num">Layer</th>
                <th className="num">Price</th>
                <th className="move-col">
                  <span className="visually-hidden">Order</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q, i) => (
                <tr key={q.id} data-hidden={!q.active || undefined}>
                  <td>
                    <span className="row-title">
                      <button type="button" className="row-link" onClick={() => open('quality', q.id)}>
                        {q.name}
                      </button>
                      {q.isDefault && <span className="tag tag-ink">Preselected</span>}
                      {!q.active && <Hidden />}
                    </span>
                  </td>
                  <td className="num">{q.layerHeight.toFixed(2)} mm</td>
                  <td className="num">
                    {q.priceMultiplier === 1 ? (
                      <span className="muted">Base price</span>
                    ) : (
                      <>
                        × {q.priceMultiplier}
                        <span className="cell-sub">
                          {q.priceMultiplier > 1 ? '+' : '−'}
                          {Math.round(Math.abs(q.priceMultiplier - 1) * 100)}%
                        </span>
                      </>
                    )}
                  </td>
                  <td className="move-col">
                    <MoveButtons kind="quality" row={q} index={i} total={rows.length} reorder={reorder} label={q.name} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No layer heights yet"
          action={
            <Button type="button" variant="primary" onClick={() => open('quality', null)}>
              Add layer height
            </Button>
          }
        >
          Customers need at least one layer height to order.
        </EmptyState>
      )}
    </>
  )
}

// ── Editor ──────────────────────────────────────────────────────────────────

const nouns = { material: 'material', color: 'color', quality: 'layer height' }

export default function CatalogEditor({ data, live, model }) {
  // The URL (?tab=) picks the tab, so the sidebar's catalog links switch it too.
  // Local state answers a click straight away; the URL catches up in a transition.
  const params = useSearchParams()
  const urlTab = tabIds.includes(params.get('tab')) ? params.get('tab') : tabIds[0]
  const [tab, setTab] = useState(urlTab)
  const [seenTab, setSeenTab] = useState(urlTab)
  if (urlTab !== seenTab) {
    setSeenTab(urlTab)
    setTab(urlTab)
  }
  const [editor, setEditor] = useState(null) // { kind, id, key }
  const [drawerOpen, setDrawerOpen] = useState(false)
  const tabRefs = useRef({})

  function select(id, focus) {
    setTab(id)
    const url = new URL(window.location.href)
    if (id === tabIds[0]) url.searchParams.delete('tab')
    else url.searchParams.set('tab', id)
    window.history.replaceState(null, '', url)
    if (focus) tabRefs.current[id]?.focus()
  }

  function onTabKey(event) {
    const i = tabIds.indexOf(tab)
    const next = {
      ArrowRight: tabIds[(i + 1) % tabIds.length],
      ArrowLeft: tabIds[(i - 1 + tabIds.length) % tabIds.length],
      Home: tabIds[0],
      End: tabIds.at(-1),
    }[event.key]
    if (!next) return
    event.preventDefault()
    select(next, true)
  }

  const list = { material: data.materials, color: data.colors, quality: data.qualities }

  function open(kind, id) {
    const snapshot = id == null ? null : list[kind].find((r) => r.id === id)
    setEditor({ kind, id, snapshot, key: `${kind}-${id ?? 'new'}-${Date.now()}` })
    setDrawerOpen(true)
  }
  const close = () => setDrawerOpen(false)

  // The saved row, or the copy taken when the drawer opened (if it was just deleted).
  const row =
    editor && editor.id != null ? (list[editor.kind].find((r) => r.id === editor.id) ?? editor.snapshot) : null
  const title = editor
    ? row
      ? `Edit ${row.name}`
      : `New ${nouns[editor.kind]}`
    : ''
  const counts = {
    materials: data.materials.length,
    colors: data.colors.length,
    layers: data.qualities.length,
  }

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Catalog" onKeyDown={onTabKey}>
        {tabs.map((t) => (
          <button
            key={t.id}
            ref={(el) => (tabRefs.current[t.id] = el)}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => select(t.id)}
          >
            {t.label}
            {counts[t.id] != null && <span className="tab-count">{counts[t.id]}</span>}
          </button>
        ))}
      </div>
      <div className="catalog-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'materials' && <MaterialsTab data={data} open={open} />}
        {tab === 'colors' && <ColorsTab data={data} open={open} />}
        {tab === 'layers' && <LayersTab data={data} open={open} />}
        {tab === 'pricing' && <SettingsForm settings={data.settings} live={live} model={model} />}
      </div>
      <Drawer
        open={drawerOpen}
        onClose={close}
        title={title}
        meta={
          row?.orders
            ? `On ${row.orders} order ${row.orders === 1 ? 'line' : 'lines'}. Changes apply to new orders; past orders keep theirs.`
            : null
        }
      >
        {editor?.kind === 'material' && (
          <MaterialForm key={editor.key} material={row} colors={data.colors} live={live} model={model} onDone={close} />
        )}
        {editor?.kind === 'color' && (
          <ColorForm key={editor.key} color={row} materials={data.materials} onDone={close} />
        )}
        {editor?.kind === 'quality' && (
          <QualityForm key={editor.key} quality={row} live={live} model={model} onDone={close} />
        )}
      </Drawer>
    </>
  )
}
