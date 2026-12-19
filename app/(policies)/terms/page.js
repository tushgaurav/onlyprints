import Link from 'next/link'
import Policy, { Mail } from '../Policy'
import { business } from '@/lib/business'

export const metadata = {
  title: 'Terms & Conditions | OnlyPrints',
  description:
    'The terms that apply when you use OnlyPrints, order a 3D print or start a design, prototyping or samples project.',
}

const sections = [
  {
    id: 'about',
    title: 'About These Terms',
    body: (
      <>
        <p>
          {business.legalName
            ? `OnlyPrints is run by ${business.legalName} (“we”, “us”), a 3D printing and design studio in India.`
            : 'OnlyPrints (“we”, “us”) is a 3D printing and design studio in India.'}{' '}
          We print the 3D models you send us, and we take on design and CAD work, prototyping and
          small batches of engineering samples. Everything we make is made to order.
        </p>
        <p>
          These terms cover your use of this site and every order or project request you place with
          us. By placing an order, sending a request or creating an account, you agree to them and
          to our <Link href="/privacy">Privacy Policy</Link>,{' '}
          <Link href="/refunds">Cancellation &amp; Refund Policy</Link> and{' '}
          <Link href="/shipping">Shipping &amp; Delivery Policy</Link>.
        </p>
        <p>
          You need to be 18 or older to order. If you’re younger, ask a parent or guardian to order
          for you.
        </p>
      </>
    ),
  },
  {
    id: 'orders',
    title: 'Orders, Estimates and Quotes',
    body: (
      <>
        <p>
          For a print order, the price on the order page is an estimate, worked out from your file
          and the settings you choose. Models you link to, and shipping, are priced after we’ve
          looked at them.
        </p>
        <p>
          After you place an order we check your models and call you to confirm the final price,
          including shipping. For a project we read your brief, call you and send a quote with a
          price and a timeline.
        </p>
        <p>
          An order becomes binding on both of us when you approve the price or quote we’ve given
          you and pay as agreed. Until then, either of us can walk away at no cost.
        </p>
        <p>
          We may decline or cancel an order that we can’t make well, can’t make safely or aren’t
          allowed to make. If you’ve already paid for it, we refund you in full.
        </p>
      </>
    ),
  },
  {
    id: 'payment',
    title: 'Prices and Payment',
    body: (
      <>
        <p>
          Prices are in Indian rupees (INR). The price or quote we confirm with you shows shipping
          and any taxes that apply, before you pay.
        </p>
        <p>
          You pay after we confirm the price: online through our payment gateway (UPI, cards, net
          banking and wallets, as available) or by another method we agree with you. The gateway
          processes the payment. We never see or store your card number, UPI PIN or banking
          password.
        </p>
        <p>Work starts once we’ve received the payment, or the advance agreed in your quote.</p>
      </>
    ),
  },
  {
    id: 'files',
    title: 'Your Files and Designs',
    body: (
      <>
        <p>
          The models, drawings, photos and other files you send us stay yours. You give us
          permission to store, open, adjust and print them, only as far as we need to make your
          order and help you with it afterwards.
        </p>
        <p>
          By sending us a file or a link to a model, you confirm that you own it or have the right
          to have it made, including under any licence that comes with it. Models from sites such
          as Printables and Thingiverse often carry licences that limit commercial use. Following
          them is your responsibility.
        </p>
        <p>
          We keep your files private. Only our team can open them, and we don’t share, sell or
          publish them.
        </p>
      </>
    ),
  },
  {
    id: 'restricted',
    title: 'What We Won’t Make',
    body: (
      <>
        <p>We don’t make:</p>
        <ul>
          <li>firearms, parts for them or other weapons</li>
          <li>anything that is illegal to make, sell or own in India</li>
          <li>anything that copies someone else’s design, brand or invention without their permission</li>
          <li>anything meant to harm, deceive or harass someone</li>
        </ul>
        <p>
          We may ask what a part is for, and we may refuse or cancel an order that we believe falls
          under this list.
        </p>
      </>
    ),
  },
  {
    id: 'projects',
    title: 'Design and Project Work',
    body: (
      <>
        <p>
          For design, prototyping and samples, the quote you approve sets out what you’ll receive
          (parts, design files or both), the price and the timeline. If the brief changes after
          that, the price or the timeline may change too. We agree any change with you before we
          carry on.
        </p>
        <p>
          Once you’ve paid in full, the design files we deliver to you are yours to use as you
          like, unless the quote says otherwise. We may reuse the general methods and know-how from
          the work, but not your design.
        </p>
      </>
    ),
  },
  {
    id: 'parts',
    title: 'About 3D-Printed Parts',
    body: (
      <>
        <p>
          A 3D printer builds a part in layers, so every part shows some sign of how it was made.
          Fine layer lines, small marks where supports were removed, a colour slightly different
          from the one on your screen and small variations in size are normal. They aren’t defects.
        </p>
        <p>
          We print your model as you send it. We check that it can be printed, not that it suits
          the job you have in mind. Unless we’ve agreed otherwise in writing, parts aren’t tested
          or certified for safety-critical, load-bearing, medical, food-contact, high-temperature
          or outdoor use, or as toys for children. Whether a part is right for its job is for you
          to judge.
        </p>
      </>
    ),
  },
  {
    id: 'delivery',
    title: 'Delivery, Cancellations and Refunds',
    body: (
      <>
        <p>
          We deliver within India. Our <Link href="/shipping">Shipping &amp; Delivery Policy</Link>{' '}
          covers making and delivery times, charges and tracking. The parts become yours, and your
          responsibility, when they’re delivered to you.
        </p>
        <p>
          Parts are made to order, so they can’t be returned because you changed your mind. You can
          cancel before work starts, and we reprint or refund parts that arrive damaged, faulty or
          different from what you ordered. Our{' '}
          <Link href="/refunds">Cancellation &amp; Refund Policy</Link> has the details.
        </p>
      </>
    ),
  },
  {
    id: 'account',
    title: 'Your Account and This Site',
    body: (
      <>
        <p>
          You can order as a guest or with an account. Keep your password to yourself, and tell us
          if you think someone else has used your account. Give us accurate contact and delivery
          details: we rely on them to call you and to ship your order.
        </p>
        <p>
          Don’t try to disrupt the site, reach accounts or files that aren’t yours, or upload
          anything harmful. We may suspend an account that’s used to break these terms. The site’s
          text, images and design belong to us or to those who license them to us.
        </p>
      </>
    ),
  },
  {
    id: 'liability',
    title: 'Our Responsibility to You',
    body: (
      <>
        <p>
          If we get something wrong, such as a part that’s faulty, damaged or not what you ordered,
          we put it right as our <Link href="/refunds">Cancellation &amp; Refund Policy</Link>{' '}
          describes.
        </p>
        <p>
          As far as the law allows, our total liability for an order is limited to the amount you
          paid for it, and we aren’t liable for indirect losses such as lost profit, lost business
          or delays to your own project.
        </p>
        <p>
          Nothing in these terms takes away rights that Indian consumer law gives you and that
          can’t be limited by agreement.
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to These Terms',
    body: (
      <p>
        We may update these terms. The version on this page when you place an order is the one that
        applies to that order. The date at the top shows when the terms last changed.
      </p>
    ),
  },
  {
    id: 'law',
    title: 'Governing Law',
    body: (
      <p>
        These terms are governed by the laws of India.{' '}
        {business.jurisdiction
          ? `The courts in ${business.jurisdiction} have exclusive jurisdiction over any dispute.`
          : 'Any dispute is subject to the jurisdiction of the courts in India.'}{' '}
        Before it comes to that, please write to us: most problems are settled faster over email.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <p>
        Questions about these terms? Write to <Mail /> or see{' '}
        <Link href="/contact">Contact Us</Link>.
      </p>
    ),
  },
]

export default function Terms() {
  return (
    <Policy
      current="terms"
      title="Terms & Conditions"
      updated="2026-12-19"
      lede="What you agree to when you use this site, order a print or start a project with us."
      sections={sections}
    />
  )
}
