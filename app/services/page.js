import Link from 'next/link'
import Interior, { Arrow } from '../Interior'
import { services, MAX_PROJECT_LINKS } from '@/lib/services'
import { attachmentFormats, MAX_ATTACHMENTS } from '@/lib/attachment-types'

export const metadata = {
  title: 'Services | OnlyPrints',
  description:
    'Print your own 3D model, or have OnlyPrints design it, prototype it or make engineering samples. Send a brief and we’ll call you with a quote.',
}

// Printing a customer's model has its own flow (/order); the rest start a
// project request. 'other' is offered on the request form, not as a service here.
const actions = { design: 'Start a Design Project', prototype: 'Start a Prototype', samples: 'Request Samples' }
const offerings = [
  {
    id: 'print',
    name: '3D Printing',
    tagline: 'You have a 3D model. We print it.',
    description:
      'Upload STL files or paste links to model pages. Choose a material, color and layer height for each part. Our team checks your models and calls to confirm the price before printing.',
    goodFor: [
      'Models you’ve designed or downloaded',
      'Links from Printables, Thingiverse and similar sites',
      'Several parts in one order, each with its own settings',
    ],
    href: '/order',
    action: 'Order a Print',
  },
  ...services
    .filter((s) => s.id !== 'other')
    .map((s) => ({ ...s, href: `/order/project?service=${s.id}`, action: actions[s.id] || 'Start a Project' })),
]

const steps = [
  {
    title: 'Send a Brief',
    text: 'Tell us what it’s for, roughly how many you need and by when. Attach photos, sketches, drawings or CAD files.',
  },
  {
    title: 'We Call You',
    text: 'We read your brief and call you, usually within one working day, to ask questions and talk through options.',
  },
  {
    title: 'You Get a Quote',
    text: 'We quote a price and a timeline. The price also shows on your request page.',
  },
  {
    title: 'We Make It',
    text: 'We design, print and iterate with you. Your request page shows where things stand.',
  },
  {
    title: 'Delivered',
    text: 'You get the parts, the files or both, as we agreed on the call.',
  },
]

const whatToSend = [
  { title: 'Photos', text: 'From a few angles, with a ruler or tape measure in the shot for scale.' },
  { title: 'Sketches', text: 'Hand drawings are fine. Mark the measurements that matter, in mm.' },
  { title: 'Drawings', text: 'Technical drawings as PDF, with dimensions and tolerances.' },
  { title: 'CAD Files', text: 'STEP, STL, 3MF, OBJ or DXF. A model that won’t print is a fine place to start.' },
]

export default function Services() {
  return (
    <Interior current="services">
      <div className="story services-page">
        <div className="intro">
          <div>
            <p className="kicker">Services</p>
            <h1>
              Bring a model,
              <br /> or just the idea.
            </h1>
          </div>
          <div>
            <p>
              We print the 3D models you send us. We can also design the part for you, build
              prototypes you can test, and make engineering samples in small batches.
            </p>
            <p>
              Tell us what you need. We’ll call you to talk it through and send a quote. Nothing is
              charged until you approve it.
            </p>
            <Link className="text-link" href="/order/project">
              Start a Project <Arrow />
            </Link>
          </div>
        </div>

        <section className="services-section" aria-labelledby="offerings-title">
          <div className="services-head">
            <h2 id="offerings-title">What we do.</h2>
            <p>
              Pick the one closest to what you need. Not sure which fits? Start a project anyway and
              tell us what you’re making. We’ll suggest the best way to make it.
            </p>
          </div>
          <ul className="offerings">
            {offerings.map((offering) => (
              <li key={offering.id} id={offering.id}>
                <div className="offering-name">
                  <h3>{offering.name}</h3>
                  <p>{offering.tagline}</p>
                </div>
                <div className="offering-body">
                  <p>{offering.description}</p>
                  <p className="good-for-label">Good for</p>
                  <ul className="good-for">
                    {offering.goodFor.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <Link className="text-link" href={offering.href}>
                    {offering.action} <Arrow />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="services-process" aria-labelledby="process-title">
          <h2 id="process-title">How a project works.</h2>
          <ol className="services-steps">
            {steps.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="services-process-note">Nothing is charged until you approve the quote.</p>
        </section>

        <section className="services-section split" aria-labelledby="send-title">
          <div className="services-head">
            <h2 id="send-title">What to send us.</h2>
            <p>
              Anything that shows the size, shape or job of the part helps us understand it before we
              call.
            </p>
          </div>
          <div>
            <ul className="send-list">
              {whatToSend.map((item) => (
                <li key={item.title}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </li>
              ))}
            </ul>
            <p className="send-formats">
              Up to {MAX_ATTACHMENTS} files per request: {attachmentFormats}. You can also add up to{' '}
              {MAX_PROJECT_LINKS} links, to a product page, a photo album or a shared folder.
            </p>
          </div>
        </section>

        <section className="services-section split" aria-labelledby="faq-title">
          <div className="services-head">
            <h2 id="faq-title">Questions.</h2>
          </div>
          <dl className="faq">
            <div>
              <dt>I already have a 3D model. Do I need a project?</dt>
              <dd>
                No. Upload it on the <Link href="/order">order page</Link> and choose your settings.
                Our team checks your model and updates the price. Start a project when you need a
                part designed, prototyped or made as samples.
              </dd>
            </div>
            <div>
              <dt>Do I pay anything to send a request?</dt>
              <dd>No. Nothing is charged until you approve a quote.</dd>
            </div>
            <div>
              <dt>When will I hear from you?</dt>
              <dd>We read your brief and call you, usually within one working day.</dd>
            </div>
            <div>
              <dt>Who can see my files?</dt>
              <dd>
                Your files are stored privately. Only our team can open them, and you can see them on
                your request page.
              </dd>
            </div>
            <div>
              <dt>How do I check on my request?</dt>
              <dd>
                Your confirmation shows a reference starting with OP-. Enter it with your email on
                the <Link href="/orders/track">tracking page</Link>. If you were signed in when you
                sent it, it’s also in your account.
              </dd>
            </div>
            <div>
              <dt>Which files can I attach?</dt>
              <dd>
                {attachmentFormats}, up to {MAX_ATTACHMENTS} files per request.
              </dd>
            </div>
          </dl>
        </section>

        <div className="intro bottom">
          <h2>
            Have something
            <br /> in mind?
          </h2>
          <div>
            <p>
              Send a brief with whatever you have: a few sentences, a sketch, photos of the old part.
              We’ll call you, usually within one working day.
            </p>
            <div className="link-row">
              <Link className="primary" href="/order/project">
                Start a Project <Arrow />
              </Link>
              <Link className="text-link" href="/order">
                Order a Print <Arrow />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Interior>
  )
}
