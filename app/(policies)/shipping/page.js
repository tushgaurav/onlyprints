import Link from 'next/link'
import Policy, { Mail } from '../Policy'
import { policyTerms, span } from '@/lib/policies'

export const metadata = {
  title: 'Shipping & Delivery Policy | OnlyPrints',
  description:
    'Where OnlyPrints delivers, how long an order takes to make and ship, what delivery costs and how to track it.',
}

const { issueDays, dispatchDays, transitDays } = policyTerms
// From payment to the door: the making time plus the courier's.
const doorDays = [dispatchDays[0] + transitDays[0], dispatchDays[1] + transitDays[1]]

const sections = [
  {
    id: 'where',
    title: 'Where We Deliver',
    body: (
      <p>
        We deliver to addresses across India. We don’t ship to other countries at the moment.
      </p>
    ),
  },
  {
    id: 'making',
    title: 'Making Your Order',
    body: (
      <>
        <p>
          Everything is made after you order it, so an order takes time to make before the courier
          collects it.
        </p>
        <ul>
          <li>
            <strong>Print orders.</strong> Most are printed, checked and handed to the courier
            within {span(dispatchDays)} working days of payment. Large parts, big quantities and
            orders with many models can take longer. We give you the expected date when we call to
            confirm your order.
          </li>
          <li>
            <strong>Projects.</strong> For design, prototyping and samples, the timeline is part of
            the quote you approve.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'times',
    title: 'Delivery Times',
    body: (
      <>
        <p>
          We send orders by courier. Once an order is dispatched, delivery usually takes{' '}
          {span(transitDays)} working days, depending on your PIN code. Remote areas can take
          longer.
        </p>
        <p>
          So most print orders arrive {span(doorDays)} working days after payment.
        </p>
      </>
    ),
  },
  {
    id: 'charges',
    title: 'Delivery Charges',
    body: (
      <p>
        The order page shows the delivery charge for your order as you build it. We confirm the
        charge when we call, before you pay. For a project, the quote shows what delivery costs.
      </p>
    ),
  },
  {
    id: 'tracking',
    title: 'Tracking',
    body: (
      <p>
        When your order ships, we email you the courier’s name and the tracking number. You can
        check where an order stands at any time on the{' '}
        <Link href="/orders/track">tracking page</Link>, with your order reference and email, or in{' '}
        <Link href="/account">your account</Link>.
      </p>
    ),
  },
  {
    id: 'address',
    title: 'Your Address',
    body: (
      <>
        <p>
          Check your address, PIN code and mobile number when you order: the courier uses them to
          reach you. If something needs changing, tell us straight away. We can change the address
          until the parcel is dispatched.
        </p>
        <p>
          If a parcel comes back to us because the address was wrong or nobody could receive it,
          we’ll ask you to pay the shipping to send it again.
        </p>
      </>
    ),
  },
  {
    id: 'delays',
    title: 'Delays',
    body: (
      <p>
        Making and delivery times are estimates. Weather, strikes, holidays and courier backlogs
        can slow a parcel down. If yours is late, write to us and we’ll follow it up with the
        courier.
      </p>
    ),
  },
  {
    id: 'damaged',
    title: 'Damaged or Lost Parcels',
    body: (
      <p>
        If a parcel arrives damaged, take photos of the packaging and the parts and write to us
        within {issueDays} days of delivery. If the courier loses a parcel, we reprint the order or
        refund you. Our <Link href="/refunds">Cancellation &amp; Refund Policy</Link> explains how.
      </p>
    ),
  },
  {
    id: 'files',
    title: 'Design Files',
    body: (
      <p>
        Design files and other digital work are delivered online, on your request page or by email.
        Nothing is shipped for them.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about a delivery? Write to <Mail /> with your order reference, or see{' '}
        <Link href="/contact">Contact Us</Link>.
      </p>
    ),
  },
]

export default function Shipping() {
  return (
    <Policy
      current="shipping"
      title="Shipping & Delivery Policy"
      updated="2026-12-19"
      lede="Where we deliver, how long an order takes to make and ship, what delivery costs and how to track it."
      sections={sections}
    />
  )
}
