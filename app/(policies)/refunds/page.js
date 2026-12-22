import Link from 'next/link'
import Policy, { Mail } from '../Policy'
import { policyTerms, span } from '@/lib/policies'

export const metadata = {
  title: 'Cancellation & Refund Policy | OnlyPrints',
  description:
    'When you can cancel an OnlyPrints order, what we do if a part arrives damaged or faulty, and how refunds are paid.',
}

const { issueDays, refundDays } = policyTerms

const sections = [
  {
    id: 'cancel',
    title: 'Cancelling a Print Order',
    body: (
      <>
        <p>
          You can cancel a print order at any time before we start printing it. If you’ve already
          paid, we refund the full amount.
        </p>
        <p>
          Once printing has started the order can’t be cancelled, because the parts are being made
          only for you. If you need to stop an order, tell us straight away. Where we still can, we
          stop and refund the parts we haven’t started.
        </p>
        <p>
          To cancel, open the order from <Link href="/account">your account</Link>, or look it up on{' '}
          <Link href="/orders/track">Track an Order</Link>, and choose Cancel Order. You can also
          reply to any email about the order, or write to <Mail /> with your order reference (it
          starts with OP-).
        </p>
      </>
    ),
  },
  {
    id: 'projects',
    title: 'Cancelling a Project',
    body: (
      <>
        <p>
          Sending a project request costs nothing, and you can cancel it from its page at any time
          before you approve our quote.
        </p>
        <p>
          You can also stop a project after you’ve approved the quote: write to <Mail />. You pay only for the work
          done up to then (design time, materials and parts already made), and we refund the rest
          of anything you’ve paid.
        </p>
      </>
    ),
  },
  {
    id: 'our-cancellation',
    title: 'If We Cancel',
    body: (
      <p>
        Sometimes we have to cancel: a model can’t be printed reliably, a material is out of stock,
        or we can’t reach you to confirm the order. We tell you why, and we refund in full anything
        you’ve paid for it.
      </p>
    ),
  },
  {
    id: 'returns',
    title: 'Returns',
    body: (
      <>
        <p>
          Parts are made to your file and your settings, so we can’t take them back or sell them to
          someone else. We don’t accept returns or give refunds because:
        </p>
        <ul>
          <li>you changed your mind, or ordered by mistake</li>
          <li>the part matches your model but doesn’t fit or work, because of how the model was designed</li>
          <li>the part shows the normal marks of 3D printing (see below)</li>
        </ul>
        <p>
          Not sure a design will work? Order one piece first, or{' '}
          <Link href="/order/project">ask us to help with the design</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'problems',
    title: 'If Something Is Wrong',
    body: (
      <>
        <p>We reprint and reship the part at our cost, or refund you for it, if:</p>
        <ul>
          <li>it arrived damaged or broken</li>
          <li>it’s the wrong part, material, colour or quantity</li>
          <li>
            it has a printing defect, such as an incomplete print, layers that have come apart or
            warping that makes it unusable
          </li>
          <li>the parcel never arrived</li>
        </ul>
        <p>
          Tell us within {issueDays} days of delivery. Write to <Mail /> with your order reference
          and photos of the part and its packaging. We look into it and reply, usually within one
          working day. If we ask you to send the part back, we pay for the shipping.
        </p>
        <p>
          Some things are normal in 3D printing and aren’t defects: fine layer lines, small marks
          where supports were removed, a colour slightly different from the one on your screen, and
          small variations in size.
        </p>
      </>
    ),
  },
  {
    id: 'refunds',
    title: 'How Refunds Are Paid',
    body: (
      <>
        <p>
          We process an approved refund within {span(refundDays)} working days, to the payment
          method you paid with. Your bank or card issuer may take a few more days to show it.
        </p>
        <p>
          When the fault is ours, the refund includes the shipping you paid. If only some parts of
          an order are affected, we refund those parts.
        </p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        To cancel an order, report a problem or ask about a refund, write to <Mail /> with your
        order reference. Other ways to reach us are on <Link href="/contact">Contact Us</Link>.
      </p>
    ),
  },
]

export default function Refunds() {
  return (
    <Policy
      current="refunds"
      title="Cancellation & Refund Policy"
      updated="2026-12-22"
      lede="Everything we make is made to order. Here’s when you can cancel, what we do if something arrives wrong and how refunds are paid."
      sections={sections}
    />
  )
}
