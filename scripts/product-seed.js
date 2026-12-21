// The starter products for /products, added by the seed (scripts/seed.js) when
// the products table is empty. After that the list belongs to the shop: edit
// it at /admin/products. Lists (sends, options) are one entry per line, and a
// blank line separates a description's paragraphs.
//
// Lead times here are starting points; set your own in the admin.
//
// Each starter product's photo is public/product-photos/<slug>.webp (4:3,
// WebP). They are stand-ins found online: replace each with a photo of your
// own work, in the admin or by swapping the file.

import { starterPhoto } from '../lib/products.js'

const lines = (...entries) => entries.join('\n')
const text = (...paragraphs) => paragraphs.join('\n\n')

const ORANGE = '#f45b22'
const CHARCOAL = '#2a2b2e'
const MUSTARD = '#e2ae3b'
const SLATE = '#5d83a8'
const SAGE = '#8fae95'
const BONE = '#efeae0'
const TERRACOTTA = '#c9673f'
const TEAL = '#3f8f86'

const starters = [
  // ── Personalized ──────────────────────────────────────────────────────────
  {
    slug: 'custom-head-bust',
    name: 'Custom Head Bust',
    category: 'Personalized',
    tagline: 'Your likeness, sculpted from photos and printed as a desk-size bust.',
    description: text(
      'Send a few clear photos and we model a 3D likeness of the head and shoulders, then print it on a clean base. You see the model and approve it before we print.',
      'A gift people don’t expect, for birthdays, farewells, anniversaries and retirements.',
    ),
    sends: lines(
      'Two or three clear photos of the face: front and both sides',
      'A photo that shows the hairstyle',
      'A name or date for the base, if you’d like one',
      'The height you’d like',
    ),
    options: lines(
      'Heights from 8 cm to 20 cm',
      'Printed in one color of your choice',
      'Plain base, or a name or date on it',
      'One bust, or a set for a family or team',
    ),
    material: 'PLA, in one color',
    leadTime: '3 to 5 days',
    art: 'bust',
    color: ORANGE,
    featured: true,
  },
  {
    slug: 'photo-lithophane',
    name: 'Photo Lithophane',
    category: 'Personalized',
    tagline: 'A photo that appears when light shines through it.',
    description: text(
      'A lithophane is a thin white panel that looks plain until it’s lit from behind, then shows your photo in soft detail. We print it in fine layers so faces and skies come out smooth.',
      'Photos with clear light and dark areas work best. If yours won’t print well, we’ll tell you on the call.',
    ),
    sends: lines(
      'One photo, in the highest resolution you have',
      'The size and shape you’d like',
      'Any text to add under the photo',
    ),
    options: lines(
      'Flat panel with a stand, or a curved panel',
      'Sizes from 10 × 10 cm to 18 × 13 cm',
      'A line of text under the photo',
      'A lit base, on request',
    ),
    material: 'White PLA',
    leadTime: '2 to 3 days',
    art: 'lithophane',
    color: CHARCOAL,
  },
  {
    slug: 'custom-keychains',
    name: 'Custom Keychains',
    category: 'Personalized',
    tagline: 'Names, logos and number plates, one or a hundred.',
    description: text(
      'Keychains made from your name, logo, vehicle number or a simple shape, in two colors so the lettering stands out. Each one comes with a key ring.',
      'Order one as a gift, or a batch for an event, a team or a shop counter.',
    ),
    sends: lines(
      'The name, number or text for each keychain',
      'Your logo as an SVG or PNG, for logo keychains',
      'How many you need',
    ),
    options: lines(
      'Name tag, number plate, logo or a custom shape',
      'Two contrasting colors',
      'Singles, or batches for events and teams',
    ),
    material: 'PLA or PETG, in two colors',
    leadTime: '1 to 2 days',
    art: 'keychain',
    color: MUSTARD,
  },
  {
    slug: 'name-signs',
    name: 'Name Signs',
    category: 'Personalized',
    tagline: 'Names and words in solid 3D lettering, for desks, shelves and doors.',
    description: text(
      'A name or short phrase printed as solid lettering on a base, or as a plaque for a door or wall. We set it in English, Hindi or another script, in a typeface that suits the word.',
      'You approve the design before it’s printed.',
    ),
    sends: lines(
      'The name or words, spelled exactly as you want them',
      'Where it will go: desk, shelf, door or wall',
      'The width you’d like',
      'A font or style you like, if you have one',
    ),
    options: lines(
      'Freestanding, or flat with mounting holes',
      'One or two colors',
      'Widths from 15 cm to 40 cm; longer signs are made in sections',
    ),
    material: 'PLA; PETG for outdoors',
    leadTime: '2 to 3 days',
    art: 'letters',
    color: SLATE,
  },

  // ── For Business ──────────────────────────────────────────────────────────
  {
    slug: '3d-printed-business-cards',
    name: '3D Printed Business Cards',
    category: 'For Business',
    tagline: 'Cards with raised lettering that people keep.',
    description: text(
      'A standard-size card printed in two colors, with your name, logo and details raised from the surface. Add a QR code that opens your website, contact card or portfolio.',
      'We send a proof of the layout for your approval before printing the batch.',
    ),
    sends: lines(
      'Your logo, as an SVG or a high-resolution PNG',
      'The name, title and contact details to print',
      'A link for the QR code, if you want one',
      'How many cards you need',
    ),
    options: lines(
      'Standard 85 × 55 mm, or a custom shape',
      'Two contrasting colors',
      'A QR code on the back',
      'Batches from 10 cards',
    ),
    material: 'PLA, in two colors',
    leadTime: '2 to 3 days',
    art: 'card',
    color: CHARCOAL,
    featured: true,
  },
  {
    slug: 'qr-code-stands',
    name: 'QR Code Stands',
    category: 'For Business',
    tagline: 'A counter stand for payments, menus and reviews.',
    description: text(
      'A sturdy two-color stand with your QR code printed into it, so it can’t peel or fade like a sticker. Use it for UPI payments, a menu, a review link or your Wi-Fi.',
      'We scan every code with a phone before it ships.',
    ),
    sends: lines(
      'The QR code image, or the link or UPI ID it should open',
      'Your shop name or a short line of text',
      'Your logo, if you want it on the stand',
      'How many stands you need',
    ),
    options: lines(
      'Counter stand, table tent or wall plate',
      'Black on white, or your brand’s colors',
      'A line of text such as “Scan to Pay”',
    ),
    material: 'PLA, in two colors',
    leadTime: '1 to 2 days',
    art: 'qr',
    color: ORANGE,
  },
  {
    slug: 'desk-nameplates',
    name: 'Desk Nameplates',
    category: 'For Business',
    tagline: 'Name and title in raised lettering, for desks and doors.',
    description: text(
      'A solid nameplate with raised lettering in a contrasting color. Order one, or a matching set for a team with each person’s name and title.',
      'Add your logo and we’ll match your colors as closely as our filaments allow.',
    ),
    sends: lines(
      'Each name and title, spelled exactly',
      'Your logo as an SVG or PNG, if you want it included',
      'How many you need',
    ),
    options: lines(
      'Desk wedge or flat door plate',
      'Lengths from 15 cm to 22 cm',
      'Two contrasting colors',
      'Matching sets for teams',
    ),
    material: 'PLA, in two colors',
    leadTime: '2 to 3 days',
    art: 'nameplate',
    color: SAGE,
  },
  {
    slug: 'trophies-awards',
    name: 'Trophies & Awards',
    category: 'For Business',
    tagline: 'Custom awards for tournaments, teams and events.',
    description: text(
      'Trophies and medals designed around your event: the sport, the logo, the winner’s name. Each one can carry different text, so every award is personal.',
      'Tell us the occasion and the date you need them by, and we’ll suggest a design.',
    ),
    sends: lines(
      'The event’s name and date, and what each award is for',
      'Your logo, if you have one',
      'The names or titles to print on each award',
      'How many you need, and by when',
    ),
    options: lines(
      'Cups, stars, shields or a shape of your own',
      'Heights from 10 cm to 25 cm',
      'A name plate for each winner',
      'Medals to match',
    ),
    material: 'PLA, in one or two colors',
    leadTime: '2 to 4 days',
    art: 'trophy',
    color: MUSTARD,
  },
  {
    slug: 'scale-models',
    name: 'Scale Models',
    category: 'For Business',
    tagline: 'Buildings, sites and products at scale, for presentations.',
    description: text(
      'Architectural and product models printed from your drawings or 3D files. We prepare the model for printing, split large pieces into sections and join them cleanly.',
      'Made for client presentations, competitions, exhibitions and college submissions.',
    ),
    sends: lines(
      'Your 3D file (SketchUp, Revit, STEP or STL), or plans and elevations',
      'The scale or finished size you need',
      'The date of your presentation',
    ),
    options: lines(
      'Scales such as 1:50, 1:100 and 1:200',
      'One color, or separate colors for the site and the building',
      'Sections that lift off to show the inside',
    ),
    material: 'PLA, in white or grey',
    leadTime: '3 to 6 days',
    art: 'building',
    color: BONE,
  },

  // ── Home & Desk ───────────────────────────────────────────────────────────
  {
    slug: 'planters',
    name: 'Planters',
    category: 'Home & Desk',
    tagline: 'Textured planters in the size and color your plant needs.',
    description: text(
      'Planters with faceted, ribbed or twisted surfaces, sized for the pot you already have or the plant you’re buying. Each comes with a drainage hole and a matching saucer.',
      'For balconies and windowsills that get strong sun, we print in PETG.',
    ),
    sends: lines(
      'The size you need, or the size of the pot it should hold',
      'A photo or link of a style you like',
      'The colors you’d like',
    ),
    options: lines(
      'Faceted, ribbed, twisted or plain',
      'Pot sizes from 8 cm to 20 cm',
      'Drainage hole and saucer',
      'Matching sets',
    ),
    material: 'PLA; PETG for outdoors',
    leadTime: '1 to 2 days',
    art: 'planter',
    color: TERRACOTTA,
  },
  {
    slug: 'vases',
    name: 'Vases',
    category: 'Home & Desk',
    tagline: 'Spiral and faceted vases, printed in one continuous wall.',
    description: text(
      'Vases in shapes that are hard to make any other way: twists, waves and facets, printed in a single unbroken wall with a smooth, even surface.',
      'They suit dried flowers and stems as they are. For fresh flowers, stand a glass of water inside.',
    ),
    sends: lines(
      'The height and width you’d like',
      'A photo or link of a shape you like',
      'The color you’d like',
    ),
    options: lines(
      'Twisted, waved, faceted or plain',
      'Heights from 12 cm to 24 cm',
      'Solid or translucent colors',
    ),
    material: 'PLA or PETG',
    leadTime: '1 to 2 days',
    art: 'vase',
    color: TEAL,
  },
  {
    slug: 'desk-stands-organizers',
    name: 'Desk Stands & Organizers',
    category: 'Home & Desk',
    tagline: 'Stands and trays made to fit your devices and your desk.',
    description: text(
      'Headphone stands, phone and tablet docks, controller holders, cable clips and drawer trays, sized for what you own. Tell us the device and where it sits, and we’ll design around it.',
      'A name or logo can be added to any piece.',
    ),
    sends: lines(
      'What it should hold, with the model name or measurements',
      'A photo of where it will sit',
      'The colors you’d like',
    ),
    options: lines(
      'Headphone stand, phone dock, controller holder or tray',
      'Sized for your device',
      'A name or logo on the base',
    ),
    material: 'PLA or PETG',
    leadTime: '2 to 3 days',
    art: 'stand',
    color: SLATE,
  },

  // ── Maker & Parts ─────────────────────────────────────────────────────────
  {
    slug: 'electronics-enclosures',
    name: 'Electronics Enclosures',
    category: 'Maker & Parts',
    tagline: 'Cases for your boards, with every port where it should be.',
    description: text(
      'Enclosures designed around your Raspberry Pi, Arduino, ESP32 or custom PCB, with openings for ports, buttons and displays. Lids snap or screw shut, and mounting ears can be added.',
      'Send the board’s drawing or measurements, and we’ll model the case for you to check before printing.',
    ),
    sends: lines(
      'The board or module names, or a dimensioned drawing',
      'Which ports, buttons and displays need openings',
      'How it will be mounted: desk, wall or DIN rail',
      'How many you need',
    ),
    options: lines(
      'Snap-fit or screwed lid',
      'Vents, standoffs and cable openings',
      'Wall or DIN-rail mounts',
      'One-offs or small batches',
    ),
    material: 'PETG or PLA',
    leadTime: '2 to 4 days',
    art: 'enclosure',
    color: CHARCOAL,
  },
  {
    slug: 'replacement-parts',
    name: 'Replacement Parts',
    category: 'Maker & Parts',
    tagline: 'A broken knob, clip or gear, measured and made again.',
    description: text(
      'When a small plastic part breaks and the maker no longer sells it, we model a new one from the broken piece, photos and measurements. Knobs, clips, brackets, caps, gears and covers are the usual requests.',
      'We don’t make parts that safety depends on, or parts that touch food.',
    ),
    sends: lines(
      'Photos of the part from a few angles, with a ruler in the shot',
      'Measurements in mm, especially where it fits other parts',
      'What it’s from and what it does',
      'The broken part itself, if you can send it',
    ),
    options: lines(
      'PLA, PETG or flexible TPU',
      'One part, or a few spares',
      'A test piece to check the fit first',
    ),
    material: 'PETG, PLA or TPU',
    leadTime: '2 to 4 days',
    art: 'part',
    color: ORANGE,
  },
]

export const productSeed = starters.map((product) => ({ ...product, image: starterPhoto(product.slug) }))
