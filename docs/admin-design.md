# OnlyPrints Workshop: admin design system

The admin is the back office of a small print shop: a queue of jobs moving from
"placed" to "delivered", filament on spools, machines running, parcels going out.
It should feel like the same company as the storefront (paper, ink, orange,
Inter) with its own denser workshop-console character. The operator opens it at
the start of a shift and needs to know what's waiting, what's on the printer and
what goes out today.

This file is the plan the redesign was built from, plus the reference for the
primitives. New pages should build with what's listed under "Primitives".
The catalog editor (section 5) added a drawer and a few form patterns; they're
listed there and are the ones to reuse for future record editors.

## 1. Design plan

### Subject, audience, job

- **Subject:** a print shop's production queue.
- **Audience:** one or two operators (the owner) on a laptop at the bench, sometimes on a phone.
- **Primary job:** see what needs doing next, and move each job one step along the line.

### Palette

| Name     | Light     | Dark      | Role |
| -------- | --------- | --------- | ---- |
| Paper    | `#f7f7f4` | `#111214` | Canvas and sidebar. The light one is shared with the storefront. |
| Sheet    | `#ffffff` | `#18191c` | The work surface every page sits on. |
| Ink      | `#191a1c` | `#eeeeea` | Text, primary buttons, the "on the printer" tag. |
| Graphite | `#62635f` | `#a1a29c` | Secondary text (light: 6.0:1 on Sheet, 5.6:1 on Paper; dark: 6.8:1 and 7.3:1). |
| Rule     | `#e4e3dd` | `#2a2b2f` | Hairlines and control borders. |
| Signal   | `#f45b22` | `#f45b22` | Brand orange. Means "needs you": waiting orders, focus rings, the active station. Text uses the darker `#b8400c` (5.6:1), or the lighter `#ff8a57` in the dark (7.5:1). |

The dark theme is the same system turned over: the sheet is one step lighter
than the paper in both, ink stays the strongest neutral (so a primary button
is a light button with dark text), and a hovered row moves a step toward the
text color. See "Themes" under Primitives for how it is built.

Status tags derive from these plus two subject colors, each tinted for a
background with dark text on top (all at least 5.8:1; in the dark the tint is
deep and the text light, all at least 8:1):

| Status    | Treatment | Why |
| --------- | --------- | --- |
| Placed    | Signal tint `#fdece2`, text `#a23a0e` | Waiting for review. The only orange row. |
| Confirmed | Outline in Rule, Ink text | Ready for a machine; nothing to see yet. |
| Printing  | Solid Ink, white text, orange dot | On a machine right now; the strongest neutral. |
| Shipped   | Kraft `#f2e9da`, text `#6b4a1c` | Parcel brown: it's in a box with the courier. |
| Delivered | Sage `#e4efe2`, text `#2d5b33` | Done. Quiet green. |
| Cancelled | Dashed Rule outline, Graphite text | Off the line. |

### Type

- **Inter Variable** (already self-hosted for the storefront) for everything you read: body,
  tables, forms. 14px base, 12px for secondary. Figures are tabular wherever money or
  quantities line up, and references (`OP-5EED0003`) use slashed zero so 0 and O differ.
- **Archivo Variable, condensed (`font-stretch: 78%`), semibold** for page titles, section
  headings and the counts on the production line. Condensed grotesques are what equipment
  plates, spool labels and courier labels are set in; it gives the console its voice without
  leaving the sans family the brand uses. Installed from `@fontsource-variable/archivo`
  (width axis, `wdth.css`), loaded only by the admin layout.
- Scale (Bringhurst's classic steps): 12, 14, 16, 21, 28, 36. Sentence case everywhere.
  No all-caps labels, no eyebrows above headings.

### Layout

Paper canvas, a quiet sidebar on the paper, and one white **sheet** that holds the page,
inset 8px with a 14px corner. Inside the sheet, sections are separated by space and
hairlines; boxed panels are reserved for the few places that genuinely group things
(the job sheet's blocks, forms).

```
desktop > 900px, expanded (240px)            collapsed to icons (52px), ⌘B
┌─────────────┬──────────────────────────┐   ┌───┬───────────────────────────┐
│[◆]OnlyPrints│┌────────────────────────┐│   │[◆]│┌─────────────────────────┐│
│   Workshop ⇕││ ▯ │ Workshop › Orders   ││   │   ││ ▯ │ Workshop › Orders    ││
│ Production  ││ Orders                 ││   │ ◎ ││ Orders                  ││
│ ◎ Overview  ││ …                      ││   │ ▤•││ …                       ││
│ ▤ Orders 2 ⌄││                        ││   │   ││                         ││
│  │ Placed   ││                        ││   │ ◯ ││                         ││
│  │ Printing ││                        ││   │ ◍ ││                         ││
│ Shop        ││                        ││   │   ││                         ││
│ ◯ Customers ││                        ││   │   ││                         ││
│ ◍ Catalog  ›││                        ││   │   ││                         ││
│[PA] Admin  ⇕││                        ││   │PA ││                         ││
└─────────────┘└────────────────────────┘│   └───┘└─────────────────────────┘│
mobile ≤ 900px
┌──────────────────────────┐   ┌─────────────────┬────────┐
│ ▯ │ Orders › OP-…0003    │   │[◆]OnlyPrints ⇕ ✕│░░░░░░░░│  the sidebar as an
├──────────────────────────┤   │ Production      │░░░░░░░░│  off-canvas sheet,
│ sheet, full width        │   │ ◎ Overview      │░░░░░░░░│  page inert behind
```

The shell follows shadcn's "sidebar that collapses to icons" (sidebar-07), built in this
system's tokens rather than its Tailwind classes:

- **Header:** the switcher (brand tile, OnlyPrints / Workshop) opens a menu to cross over
  to the storefront.
- **Navigation** in two labelled groups, Production (Overview, Orders) and Shop (Customers,
  Products, Reviews, Emails, Catalog, Notifications). Each section is a link; sections with views (order filters by status, catalog
  tabs) get a chevron that folds them open under the link, and the section you're in
  opens by itself. The waiting count sits on Orders.
- **Footer:** the signed-in admin, with a menu for the theme (Light, Dark or
  System), their account and signing out.
- **Collapse to icons** with the trigger in the top bar, the rail on the sidebar's edge,
  or ⌘B / Ctrl+B. Labels clip away rather than slide (every icon stays on one axis),
  each item names itself in a tooltip, and the waiting count becomes an orange dot. The
  choice is kept in the `admin_sidebar` cookie and read by the layout, so a reload
  paints at the right width.
- **Top bar** in the sheet: the trigger and a breadcrumb trail. It replaces the back links
  detail pages used to carry. On phones the root crumb drops off.
- **Mobile:** the same sidebar slides in as a sheet over the page, which goes inert. The
  breadcrumb keeps the way back one tap away, so the extra tap for the menu is the trade
  for a nav that has room for views.

Why a sidebar: the admin will grow (catalog, pricing, later machines), the sidebar holds a
live count of waiting orders next to "Orders", and the bench laptop has width to spare.
Tables still get ~1000px, more with the sidebar collapsed.

Alignment: everything left-aligned to the sheet's 32px gutter; numbers right-aligned in
tables; money always tabular.

### The memorable element: the production line

The status pipeline drawn as a line with five stations: Placed, Confirmed, Printing,
Shipped, Delivered. On the overview it's the queue board: each station shows its count in
condensed numerals, how long the oldest job has waited there, and is a link to that slice
of the orders list. On an order it shrinks to a progress line showing where this job is, and
the next-step button sits right under it. The same five words, the same tag colors, appear
in every table and filter, so the line teaches the vocabulary.

Everything else stays quiet so this carries the personality.

### Principles

1. **Next step first.** Every job surface answers "what do I do with this now" with one
   primary button named for the step: Confirm order, Start printing, Mark shipped, Mark
   delivered. The toast echoes it in the past tense: Order confirmed, Printing started,
   Marked shipped, Marked delivered.
2. **Honest numbers.** No payment is taken online, so it's "order value", not revenue.
   Cancelled orders are excluded and the label says so. The chart is 14 bars, one per day,
   on a zero baseline, with a per-bar tooltip and a table fallback.
3. **Density with air.** 14px text, 44px table rows, 32px gutters. Hairlines instead of boxes.
4. **Motion only answers an action.** No load animations, no hover lifts.
5. **Words from the shop floor.** Job, spec, layer, filament, courier, parcel. Sentence case,
   active verbs, no middle-dot meta strings.

## 2. Review against the generic defaults (and what changed)

| First draft | Problem | Revised to |
| ----------- | ------- | ---------- |
| Ink-black sidebar, paper content | Reads as every admin template, and leans on the near-black-plus-one-accent default. | Sidebar sits on the paper; the page is a white inset sheet. Ink is saved for primary buttons and the "printing" tag. |
| Four KPI cards: Revenue, Orders, Needs review, Customers | The big-number-tile cliché, and "revenue" is untrue (no payment taken). | A written one-line status summary, the production line, and a small "order value" strip with a 14-day bar chart. |
| Monospace for order references | Listed tell (mono for small data labels). | Inter with tabular figures and slashed zero. |
| Rounded rainbow pills, one color per status | Generic and noisy: six hues competing. | Label-shaped tags (5px radius, like a printed sticker); color only where it means something: orange = waiting on you, ink = on a machine, kraft = with the courier. |
| All-caps tracked section labels | Template chrome. | Sentence-case headings in condensed Archivo. |
| Every section in an identical rounded card with a soft shadow | The SaaS card kit. | One sheet, hairline-separated sections; panes only on the job sheet and forms. Radii follow hierarchy: sheet 14, pane 10, control 8, tag 5. |
| "View all →", "Placed · 3 items · ₹500" | Arrow suffix and middle-dot metadata. | Plain link text; metadata in labelled cells or separate lines. |
| Drawer nav on mobile | Two taps for four destinations. | Scrollable tab row (later replaced by the off-canvas sidebar once the nav gained views; the breadcrumb covers going back). |

## 3. Interaction and motion (Emil's rules applied)

| Thing | Motion | Values |
| ----- | ------ | ------ |
| Buttons, tabs, row links | Press scale | `transform: scale(0.97)`, 120ms `--ease-out` |
| Hover (rows, nav, buttons) | Color only, gated by `(hover: hover)` | 120ms `ease` |
| Toast enter | From below, `@starting-style` | translateY(12px) + opacity, 260ms `--ease-out` |
| Toast exit | Faster than enter | opacity + translateY(6px), 160ms |
| Sidebar menus (switcher, account) | Scale from their trigger, beside the sidebar | scale(0.97) + opacity, 150ms |
| Sidebar collapse (trigger, rail) | Width eases; labels clip, icons stay put | grid column 240 → 52px, 200ms `--ease-out` |
| Sidebar collapse (⌘B) | None | Keyboard action, snaps |
| Nav views fold open | Height eases, chevron turns | grid rows 0fr → 1fr, 200ms `--ease-out` |
| Collapsed-nav tooltip | Fades in beside the icon, no delay | opacity + translateX(-4px), 120ms; none on keyboard focus |
| Mobile nav sheet | Slides in from the left, backdrop fades; same curve as the drawer | 280ms in, 200ms out |
| Status tag after a change | Color crossfade | background/color 200ms `ease` |
| Production line progress | Moves on screen | transform 320ms `--ease-in-out` |
| Keyboard shortcuts (`/`, arrows) | None | Never animate keyboard actions |
| Theme change | None | Every color swaps in one frame; transitions are off for it, or each control would cross over at its own speed |
| Drawer open | Slides in from the right edge, backdrop fades | translateX(100%) → 0, 280ms `cubic-bezier(0.32, 0.72, 0, 1)` |
| Drawer close (button, backdrop, after save) | Faster than open | 200ms, same curve |
| Drawer close (Escape) | None | Keyboard action, closes instantly |
| Reorder (up/down arrows) | None; the row swaps in place | Optimistic, focus stays on the pressed arrow |

`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`.
Under `prefers-reduced-motion: reduce` every transform transition is removed; opacity and
color fades stay.

Feedback model for status changes: the tag and the production line update optimistically
the moment the button is pressed (`useOptimistic`), the button shows a pending spinner and is
disabled, and a toast confirms once the server has saved. On error the tag reverts and an
error toast explains what happened. Customers can cancel their own orders, so a change made
from a page that shows an older status is refused: the toast names the status the order has
now, and the page refreshes to it.

Keyboard: `/` focuses the search box on list pages; arrow keys (and `j`/`k`) move between
rows of a table; Enter opens the row. Focus rings are a 2px Signal outline offset 2px.

## 4. Primitives

All live in `app/admin/ui/`. CSS is in `app/admin/ui/ui.css` (tokens and primitives) and
`app/admin/admin.css` (shell and page layouts); both are imported by `app/admin/layout.js`
and every rule is scoped under `.admin`, so nothing leaks into the storefront.

### Tokens (CSS custom properties on `.admin`)

`--paper --sheet --ink --graphite --rule --rule-strong --signal --signal-text --wash`
(row hover), `--danger --danger-wash`, `--radius-sheet/panel/control/tag`, `--ease-out --ease-in-out`,
`--font-display` (Archivo condensed), `--font-text` (Inter).

Added with the dark theme: `--on-ink` and `--on-danger` (text on an ink or danger
fill), `--raised` (a pill lifted off the paper: the current nav item, a selected
segment), `--veil` (hover on the paper), `--rule-hover`, `--edge` (hairline over a
photo), `--slab` (toasts and tooltips, dark in both themes) and the shadows
`--shadow-pill` and `--shadow-chip`.

### Themes

Light, dark, or the device's setting. The choice is `data-theme` on `.admin`
(`light`, `dark` or `system`), set from the account menu and kept in the
`admin_theme` cookie, which the layout reads so the first paint is already in the
right colors. No cookie means `system`.

- Every color token is a `light-dark(light, dark)` pair in `ui.css`, and
  `data-theme` only sets `color-scheme`, so there is one list of colors and
  `system` needs no script. Native parts (select lists, scrollbars, the color
  picker) follow `color-scheme` too.
- **A new color is a token, or a `light-dark()` pair where it is used.** A bare
  hex stays the same in both themes: right for things that are dark in both (text
  on a toast) or real-world colors (a filament), wrong for anything else.
- Text on an `--ink` fill is `--on-ink`, never `#fff`: ink is light in the dark.
- Check a new screen in both themes. `/admin/kit` shows every primitive.
- Browsers from before `light-dark()` (2024) are covered: the build compiles each
  pair down to plain custom properties, so the CSS that ships has no
  `light-dark()` in it.

### Components and classes

| Need | Use |
| ---- | --- |
| Page title, meta line, actions, back link | `<PageHeader title meta actions back={{ href, label }} />` from `ui/PageHeader.js` |
| Shell (sidebar, top bar) | `app/admin/shell/`: `Sidebar.js` (provider, aside, trigger, inset), `NavMain.js` (sections and their views), `WorkspaceSwitcher.js`, `NavUser.js`, `Breadcrumbs.js`, `useMenu.js` (shared menu keyboard and dismissal). Add a section or a view in the `groups` list in `NavMain.js`; add its crumb label in `Breadcrumbs.js`. |
| Section inside the sheet | `<Section title action>` from `ui/Section.js` (hairline-topped, no box) |
| Boxed group | `.pane` (with optional `.pane-head` and `.pane-title`) |
| Buttons | `<Button variant="primary\|secondary\|ghost\|danger" size="sm" pending>` from `ui/Button.js`, or `.btn .btn-primary` on a `<Link>` / `<a>` |
| Status tag | `<StatusTag status />` from `ui/StatusTag.js`; generic `.tag .tag-signal\|ink\|kraft\|sage\|outline` |
| Table | `<table className="table">` inside `.table-wrap` (rows bleed 12px for the hover wash; rules stop at the text gutter), `th.num`/`td.num` right-aligned tabular, `.row-link` on the primary link stretches it across the row; wrap in `<TableNav>` for arrow-key navigation |
| Empty / no-results | `<EmptyState title action>` (`.empty-state`) |
| Toast | `import { toast } from './ui/toast'` then `toast('Saved')`, `toast.error('…')`. `<Toaster />` is mounted once in the layout. |

### Forms (`ui/Field.js`, `ui/inputs.js`)

```jsx
<Field label="Rate" hint="Charged per gram of filament" error={errors.rate}>
  <NumberInput name="rate" defaultValue={4} step="0.5" prefix="₹" unit="/ g" />
</Field>
<Field label="Density"><NumberInput name="density" unit="g/cm³" step="0.01" /></Field>
<Field label="Name"><TextInput name="name" required /></Field>
<Field label="Layer height"><Select name="quality">…</Select></Field>
<Field label="Notes"><Textarea name="notes" rows={3} /></Field>
<Switch name="active" defaultChecked label="Offered on the order page" />
<Field label="Color"><ColorInput name="hex" defaultValue="#f9f9f7" /></Field>
```

- `Field` gives the control its `id`, `aria-describedby` (hint and error) and `aria-invalid`,
  and renders the error (`.field-err`, in `--danger` red) below the control. Hints sit under the label.
- `NumberInput` keeps the number left and the unit as a non-editable suffix inside the same
  box (tabular figures). `prefix` works the same way on the left (₹).
- `Switch` is a real `<input type="checkbox" role="switch">`, so it posts with the form and
  works without JS.
- `ColorInput` is a swatch (the native color picker behind it) plus a hex text field kept in
  sync; it posts the hex under `name`.
- `FormActions` (`.form-footer`) lays out a right-aligned row of buttons with a status message slot.
- Use `useActionState` for saves: pass `pending` to `<Button pending>`, call `toast()` with
  the past tense of the button's verb ("Save material" → "Material saved").

A live sample of every primitive is at `/admin/kit` (admin-only, not in the nav).

### Naming: avoid storefront collisions

`app/globals.css` is global and styles bare names such as `.bar`, `.empty`, `.panel`,
`.progress`, `.timeline`, `.swatch`, `.page-head`, `.section-head`, `.form-actions`,
`.field-error` and `.text-link`, plus element rules for `p`, `li`, `h2` and `button`. Admin
classes deliberately use other names (`.chart-bar`, `.empty-state`, `.pane`, `.job-progress`,
`.events`, `.filament`, `.page-header`, `.section-header`, `.form-footer`, `.field-err`,
`.link`), and `ui.css` resets the element rules inside `.admin` with `:where()` so they stay
easy to override. Check `globals.css` before adding a new generic class name.

## 5. Catalog editor patterns

`/admin/catalog` edits everything the order page offers. It's four tabs
(Materials, Colors, Layer heights, Pricing and rules); the first three are
tables of records, each opened in a drawer, and the last is one long form.

### The memorable element: the reference print

Every price input sits next to a small table that prices the same sample model
(the twist vase from `public/twist-vase.stl`, parsed once on the server) under
"Now" and "After saving", with the difference in words (+₹42, −₹82, No change)
and changed cells washed in Signal. A 1 / 5 / 10 prints segmented control
shows how setup and the free-shipping threshold play out. On the pricing tab it
is a sticky side column; on narrow screens the sticky save bar carries a
one-line version ("Sample vase in PLA: ₹300 → ₹270"). It answers the question
an operator actually has when changing a number: what will a customer pay?

### Primitives added

| Need | Use |
| ---- | --- |
| Edit one record over its list | `<Drawer open onClose title meta>` from `ui/Drawer.js`. Native `<dialog>` with `showModal()`, so focus is trapped and returns to the opener. Put `data-autofocus` on the field that should get focus (the name field for new records); edits start on the close button. Keep children mounted while it closes. Layout classes: `.drawer-form`, `.drawer-body`, `.drawer-foot`, `.drawer-note`. Full-width below 640px. |
| Tabs that switch in place | `.tabs` with `role="tablist"` and `<button role="tab" aria-selected>`; arrow keys, Home and End move between tabs. Keep the URL in sync with `history.replaceState` (`?tab=`), not navigation. Link tabs (`<a aria-current>`) still work. |
| Pick several from a short list | `.choices` fieldset with `.choice-grid` of `.choice` labels, each wrapping a real checkbox; posts as repeated fields. Used for "Colors" on a material and "Stocked for" on a color. |
| Pick one of a few views | `.segmented` (radio buttons styled as a joined control). |
| Two or four short fields on a row | `.form-grid-2`, `.form-grid-4` (collapse to 1 and 2 columns below 640px). |
| A switch that can carry an error | Wrap `Switch` with the error text below it (see `CheckedSwitch` in `catalog/forms.js`) instead of an empty-label `Field`. |

### Behaviour

- **Saves** go through `useCatalogForm` (`catalog/useCatalogForm.js`): a
  `useActionState` wrapper that submits from `onSubmit` with `preventDefault`
  and `startTransition`. React resets a `<form action>` after every submit,
  which would wipe the operator's input on a validation error; submitting this
  way keeps it. Field errors come back as `fieldErrors` and clear as soon as that
  field is edited. A network failure shows "Couldn't reach the server" instead
  of throwing.
- **Server actions** (`catalog/actions.js`) call `assertAdmin()` first, then the
  validated write in `lib/catalog-admin.js`, then `updateTag('catalog')`.
  Validation errors are thrown as `CatalogError` and returned, never thrown to
  the client.
- **Delete** is two presses on the same button ("Delete material", then
  "Confirm delete"; it disarms after 4 seconds). Anything an order uses has no
  delete button; the footer says why and points to the "Offered" switch.
- **Hidden rows** stay in the table with a `Hidden` outline tag, so nothing
  disappears from the admin when it's taken off the storefront.
- **Unsaved changes** on the pricing form: the sticky bar says so, with the
  sample quote, and "Discard changes" resets the form.

### Toast vocabulary

Material added / Material saved / Material deleted, Color added / Color saved /
Color deleted, Layer height added / Layer height saved / Layer height deleted,
Pricing saved ("The order page uses the new values now."). Save errors stay
inline in the form. A failed reorder, which has no form, reverts the row and
shows an error toast ("Couldn't change the order").

## 6. Products editor

`/admin/products` edits the storefront's products page. It follows the catalog
editor: one table of records, each opened in a `Drawer`, saved through
`useCatalogForm`, with the same two-press delete, `Hidden` tag and toasts
(Product added / Product saved / Product deleted).

- **Reordering is shared**: `useReorder` and `MoveButtons` live in
  `ui/reorder.js` and take the server action to call, so the catalog tabs and
  the products table move rows the same way.
- **The picture is the preview**: the drawer opens with the product's tile
  exactly as the storefront draws it (`ProductVisual` from
  `app/products/ProductCard.js`), and it follows the drawing, color and photo
  as they change. The tile keeps the storefront's light paper in both themes,
  because the drawings are made for it.
- **Photos** are picked with a hidden file input and shrunk in the browser
  (`lib/photo-shrink.js`) before they ride along with the form. The input has no
  `name`; a hidden `photoChange` field marks the change so the drawer's
  unsaved-changes check sees it.
- **Lists are textareas**, one entry per line, rather than a row-per-entry
  editor: quicker to type and to paste into.

## 7. Reviews

`/admin/reviews` is where the shop looks after customers' reviews. Reviews go
live as soon as they're posted, so this is a moderation list, not an approval
queue.

- **A list, not a table**: a review is mostly text and photos, so each one is a
  row of its own (`.review-entry`): the review as the reviews page shows it on
  the left, and who it really came from (the name shown, the order, the
  customer's account and email) on the right. Below 760px the two stack.
- **Filters**: tabs for All, On Show and Hidden with their counts; a rating
  segmented control (`.segmented-links`, as the order kinds); the search box
  looks at the name shown, the words, the order reference and the customer's
  name and email.
- **Hide / Show on Site** is optimistic (`useOptimistic`): the `Hidden` outline
  tag appears and the row dims at once, and the toast confirms once saved. A
  hidden review stays in the list, like hidden catalog rows.
- **Reply** opens a `Drawer` with the review on top and one textarea, saved
  through `useCatalogForm`. "Remove Reply" clears it. The reply is signed
  "OnlyPrints" on the site; the admin sees who wrote it.
- **Stars** are the storefront's `Stars` (`app/reviews/Stars.js`); `admin.css`
  sets the empty ones to `--rule-strong` so they work in the dark theme.
- The order page shows a **Review** pane under Price once the order is
  delivered: the rating and the start of the review with a link to it here, or
  the order's review link while there's none.

### Toast vocabulary

Review hidden ("It's off the reviews page and the product pages.") / Review
shown ("It's back on the reviews page."), Reply saved / Reply removed. A
failed hide or show reverts the row and shows an error toast ("Couldn't hide
the review"); reply errors stay in the sheet.

## 8. Notifications

`/admin/notifications` is the list of addresses emailed when an order comes in.
It's one short section (760px), not a table: an add row (field and button), then
a row per address (`.recipient`).

- **The address is the switch's label**, with its state in words below ("Emailed
  about new orders" / "Off, not emailed"). The switch is optimistic and goes
  back with an error toast if the save fails.
- **Send Test** sits on every row, because a failed order notification is only
  logged: the test is how the shop finds out an address doesn't work.
- **Remove** takes two presses ("Remove", then "Confirm"), like Delete elsewhere.

### Toast vocabulary

Address added, Notifications on / Notifications off, Test sent, Address removed.

## 9. Emails

`/admin/emails` is where the shop writes to many customers at once, and the log
of what it sent. Three pages: the log (a table), New Email, and one email.

- **Compose** is two columns from 1180px: the template, subject, recipients and
  Send on the left, the preview on the right, sticky, so the email is in view
  while picking people. The detail page uses the same grid (`.mail-grid`).
- **The preview is the real thing.** It renders for a person on the list, never
  for sample data, and errors name the line or say what's missing under the
  template field. While a change doesn't compile, the last good version stays.
- **Nobody is picked to start with.** "Select All Customers" leaves out the
  shop's own admin accounts; those are ticked one at a time.
- **Sending asks first**, in place (`.mail-confirm`), with the subject and the
  names. Unlike Delete it isn't two presses on one button: this can't be undone,
  so it has to be read.
- **Result words** (`emails/words.js`): Sent, Failed, Not sent yet, Sending, and
  Unknown for a send cut off halfway. "Sent" means SES accepted it, and the page
  says so. An email that didn't reach everyone offers Send the Rest or Try Again
  above the list, which never email the same person twice.
- An email is white in both themes (`.mail-frame`), as most inboxes show it.

### Toast vocabulary

Test sent, Email sent, Email not sent, Sending stopped, Couldn’t send the test.
