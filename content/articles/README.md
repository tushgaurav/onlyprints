# Writing an article

One article is one file here: `content/articles/<slug>.mdx`. The file name is
its address, `/articles/<slug>`, so pick it once and leave it alone. To publish
it, add the file to the list in `content/articles/index.js`.

The text is Markdown, with a few components for the things Markdown can't do.
They're all available without importing anything.

## The top of the file

```mdx
import photo from './photos/bambu-lab-a1.jpg'

export const article = {
  title: 'The best 3D printers for beginners in India',
  lede: 'A sentence or two on what the reader gets.',
  description: 'What search results show. Under 155 characters.',
  topic: 'Buying Guide',
  published: '2026-12-28',
  cover: {
    photo,
    alt: 'What the photo shows, for people who can’t see it.',
    caption: 'The Bambu Lab A1, our first pick.',
    by: 'Cemrecan Yurtman',
    source: 'https://unsplash.com/photos/…',
  },
}
```

- `title` has no full stop. Up to about 45 characters fits on
  two lines on most screens.
- `lede` is the summary under the title, on the page and on the card. It
  shouldn't repeat the title.
- `topic` is one of `Buying Guide`, `History`, `How-To` or `Materials`. A new
  one is just a new name.
- Add `updated: 'YYYY-MM-DD'` when the facts change, for example after checking
  prices again.
- `cover` is the photo on the card and at the top of the article. Save it in
  `photos/` at 1800 × 1200 (3:2), with the subject in the middle: the article
  trims the top and bottom. Use free photos from
  [Unsplash](https://unsplash.com/license), not Unsplash+ ones, which are paid.
  `by` and `source` print a credit; leave them out for none.

## Headings

Don't write a `#` heading: the page prints the title. Each `##` becomes a line
in the "On This Page" list, so keep them short, in sentence case, with no full
stop. Use `###` inside a section.

## Components

**A printer's card.** Goes right under the printer's own `##` heading. Specs
keep the order you write them in. Links open in a new tab.

```mdx
## Bambu Lab A1 mini

<Printer
  pick="Easiest to start with"
  price="₹00,000"
  priceNote="Printer only. ₹00,000 with the four-color unit."
  specs={{
    'Build volume': '180 × 180 × 180 mm', // also draws the box, to scale
    'Max speed': '500 mm/s',
  }}
  good={['Sets itself up', 'Quiet']}
  bad={['Small bed']}
  links={[{ store: 'Store name', price: '₹00,000', href: 'https://…' }]}
/>

Then the paragraphs about it.
```

**A software project's facts**, for the slicers and similar: who made it, when,
its license and its links. Goes right under the project's own `##` heading.

```mdx
<Project
  name="Slic3r"
  years="2011 to 2018"
  by="Alessandro Ranellucci and contributors"
  license="AGPL-3.0"
  links={[{ label: 'GitHub', href: 'https://…' }, { label: 'Website', href: 'https://…' }]}
/>
```

**A family tree of projects**, a box for each, joined to the one it was built
from. `from` is that project's `id`; leave it out for one that started from
scratch. `active: false` marks a project that's no longer developed. The layout
works itself out: the longest line runs down and the other forks go to the side.
A box is narrow, so keep `note` under about 30 characters.

```mdx
export const lineage = [
  { id: 'slic3r', name: 'Slic3r', year: 2011, note: 'Written from scratch', href: 'https://…', active: false },
  { id: 'prusaslicer', name: 'PrusaSlicer', year: 2016, from: 'slic3r', note: 'Began as Slic3r PE', href: 'https://…' },
]

<Lineage items={lineage} />
```

**A sliced model** the reader can move through layer by layer, with the
toolpath and G-code of each one: `<SliceDemo />`. It has no settings.

**A photo** between paragraphs. Import it at the top of the file like the
cover, about 1440 px wide, and it's shown whole.

```mdx
<Photo
  photo={silicaGel}
  alt="What the photo shows, for people who can’t see it."
  caption="Silica gel takes the water out of the air in the box."
/>
```

It prints no credit, so only use photos that don't need one: your own, or free
ones from Unsplash or under CC0 or the public domain. CC BY and CC BY-SA photos
have to be credited, so they won't do.

**A bar chart** comparing one measurement. Every bar starts at zero and has its
number beside it. `context: true` draws something familiar in gray, to compare
with. Say in the caption whose filament or product the numbers are for.

```mdx
<Bars
  title="Where each one starts to sag"
  unit=" °C"
  items={[
    { label: 'PLA', value: 57 },
    { label: 'Boiling water', value: 100, context: true },
  ]}
  caption="Orange is filament, gray is for comparison. These are for …"
/>
```

**An aside.** For a warning or a detail that would interrupt the text.

```mdx
<Note title="Before you buy">

Ordinary Markdown goes in here.

</Note>
```

**A table** is a normal Markdown table. It scrolls sideways on a phone, and the
first column stays in view. `<br />` starts a new line in a cell.

## MDX rules that trip people up

- `<` and `{` start code. Write "under 5" instead of "<5", or escape it: `\<`.
- Comments are `{/* like this */}`, not `<!-- -->`.
- Leave a blank line between a component's tag and Markdown inside it.

## Voice

Plain and direct, like the rest of the site: short sentences, "we" and "you",
"color" not "colour", curly quotes and apostrophes (’ “ ”), prices as ₹24,999.
Say where a fact comes from, link it, and date anything that will go stale.
Don't claim we tested something we didn't.
