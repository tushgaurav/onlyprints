// Made-up orders for the preview server's PreviewProps, in the shape
// toCustomerView (lib/orders.js) returns. Not used when sending.

const at = (iso) => new Date(iso).getTime()

// When a sample order reached each status (IST in the comments).
const timeline = {
  placed: at('2026-12-18T05:12:00Z'), // 18 Dec, 10:42
  confirmed: at('2026-12-18T09:40:00Z'), // 18 Dec, 15:10
  printing: at('2026-12-19T04:05:00Z'), // 19 Dec
  shipped: at('2026-12-21T07:30:00Z'), // 21 Dec
  delivered: at('2026-12-23T11:20:00Z'), // 23 Dec
}
const line = ['placed', 'confirmed', 'printing', 'shipped', 'delivered']

// Events up to `status`. A cancelled order was cancelled after it was confirmed.
function eventsUpTo(status) {
  if (status === 'cancelled')
    return [
      ...eventsUpTo('confirmed'),
      { id: 9, fromStatus: 'confirmed', toStatus: 'cancelled', note: '', createdAt: at('2026-12-19T06:00:00Z') },
    ]
  const end = line.indexOf(status)
  return line.slice(0, end + 1).map((s, i) => ({
    id: i + 1,
    fromStatus: i ? line[i - 1] : null,
    toStatus: s,
    note: '',
    createdAt: timeline[s],
  }))
}

// Events up to `status`, with the shop's note on the last one.
export function withNote(status, note) {
  const events = eventsUpTo(status)
  events[events.length - 1] = { ...events[events.length - 1], note }
  return events
}

const contact = {
  shipFullName: 'Ananya Rao',
  shipPhone: '+919845012345',
}

export function samplePrintOrder(status = 'placed', overrides = {}) {
  return {
    reference: 'OP-3FA92C1D',
    status,
    kind: 'print',
    service: null,
    projectTitle: '',
    brief: '',
    details: null,
    company: '',
    quotedTotal: status === 'placed' ? null : 620,
    notes: 'Please print the phone stand with the logo side facing up, if that works.',
    createdAt: timeline.placed,
    subtotal: 454,
    setupFee: 100,
    shipping: 80,
    total: 634,
    ...contact,
    shipLine1: 'Flat 4B, Lakeview Apartments',
    shipLine2: '14th Cross, Indiranagar',
    shipCity: 'Bengaluru',
    shipState: 'Karnataka',
    shipPin: '560038',
    shipCountry: 'India',
    items: [
      {
        id: 1,
        fileName: 'phone-stand-v3.stl',
        sourceUrl: null,
        materialName: 'PLA',
        colorName: 'Signal Orange',
        colorHex: '#f45b22',
        qualityName: 'Standard',
        layerHeight: 0.2,
        infill: 20,
        quantity: 2,
        grams: 38,
        ratePerGram: 4,
        priceMultiplier: 1,
        sizeX: 82.4,
        sizeY: 64,
        sizeZ: 96.25,
        lineTotal: 304,
      },
      {
        id: 2,
        fileName: 'cable-clip.stl',
        sourceUrl: null,
        materialName: 'PETG',
        colorName: 'Graphite',
        colorHex: '#3d3f43',
        qualityName: 'Fine',
        layerHeight: 0.12,
        infill: 40,
        quantity: 4,
        grams: 6,
        ratePerGram: 5,
        priceMultiplier: 1.25,
        sizeX: 22,
        sizeY: 14.5,
        sizeZ: 9,
        lineTotal: 150,
      },
      {
        id: 3,
        fileName: 'Articulated Dragon',
        sourceUrl: 'https://www.printables.com/model/12345-articulated-dragon',
        materialName: 'PLA',
        colorName: 'Sea Glass',
        colorHex: '#8fd3c7',
        qualityName: 'Standard',
        layerHeight: 0.2,
        infill: 15,
        quantity: 1,
        grams: null,
        ratePerGram: 4,
        priceMultiplier: 1,
        sizeX: null,
        sizeY: null,
        sizeZ: null,
        lineTotal: null,
      },
    ],
    events: eventsUpTo(status),
    attachments: [],
    ...overrides,
  }
}

export function sampleProject(status = 'placed', overrides = {}) {
  return {
    reference: 'OP-91C07E44',
    status,
    kind: 'project',
    service: 'design',
    projectTitle: 'Replacement knob for a Bosch mixer',
    brief:
      'The speed knob on our stand mixer cracked where it slides onto the shaft. The shaft is a 6 mm D-profile, about 12 mm long. I’d like a knob that matches the original shape, in something that won’t soften near the motor.\n\nPhotos with a ruler are attached.',
    details: {
      quantity: '2-5',
      timeline: 'two-weeks',
      budget: 'under-2k',
      material: 'PETG or ABS',
      deliverables: ['parts', 'files'],
      links: [],
    },
    company: '',
    quotedTotal: status === 'placed' ? null : 1450,
    notes: '',
    createdAt: timeline.placed,
    subtotal: 0,
    setupFee: 0,
    shipping: 0,
    total: 0,
    ...contact,
    shipLine1: '',
    shipLine2: '',
    shipCity: '',
    shipState: '',
    shipPin: '',
    shipCountry: 'India',
    items: [],
    events: eventsUpTo(status),
    attachments: [
      { id: 1, fileId: 'a', name: 'knob-front.jpg', contentType: 'image/jpeg', size: 812000 },
      { id: 2, fileId: 'b', name: 'knob-shaft.jpg', contentType: 'image/jpeg', size: 640000 },
    ],
    ...overrides,
  }
}
