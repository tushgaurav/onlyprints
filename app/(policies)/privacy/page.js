import Link from 'next/link'
import Policy, { Mail } from '../Policy'
import { business } from '@/lib/business'

export const metadata = {
  title: 'Privacy Policy | OnlyPrints',
  description:
    'What OnlyPrints collects when you order or open an account, why we need it, who we share it with and the choices you have.',
}

const sections = [
  {
    id: 'collect',
    title: 'What We Collect',
    body: (
      <>
        <p>We collect what we need to price, make and deliver your order:</p>
        <ul>
          <li>
            <strong>Contact details.</strong> Your name, email address and mobile number, and your
            company’s name if you give it.
          </li>
          <li>
            <strong>Delivery details.</strong> The addresses you ship to or save in your account.
          </li>
          <li>
            <strong>Account details.</strong> Your password, stored in a scrambled form that we
            can’t read, and a profile photo if you add one.
          </li>
          <li>
            <strong>Order details.</strong> What you order, your print settings, your notes and
            briefs, prices, and each order’s history.
          </li>
          <li>
            <strong>Files.</strong> The 3D models, photos, sketches, drawings and links you send
            us.
          </li>
          <li>
            <strong>Messages.</strong> The emails you and we exchange about an order.
          </li>
          <li>
            <strong>Technical details.</strong> Your IP address and browser type, recorded when
            you sign in and used to protect the site from abuse.
          </li>
          <li>
            <strong>Payment details.</strong> When you pay online, the payment gateway collects
            your card, UPI or bank details. We receive a confirmation and a transaction reference,
            never your full card number, PIN or password.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'use',
    title: 'How We Use It',
    body: (
      <>
        <ul>
          <li>To price, make and deliver your order, and to call or email you about it.</li>
          <li>To run your account: signing in, saved addresses and your order history.</li>
          <li>
            To send emails about your orders and account: confirmations, status updates, password
            resets and replies.
          </li>
          <li>To take payments and make refunds.</li>
          <li>To keep the site secure and prevent fraud.</li>
          <li>To keep the records that tax and accounting law require.</li>
        </ul>
        <p>
          We don’t sell your information or use it for advertising. The emails we send are about
          your orders and your account.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: (
      <>
        <p>
          We use only the cookies the site needs to work, such as the one that keeps you signed in.
          We don’t use advertising or analytics cookies, or trackers from other companies.
        </p>
        <p>
          A request you’re still writing is kept as a draft in your browser until you send it. It
          stays on your device. When you pay online, the payment gateway may set cookies of its own
          on its payment page.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who We Share It With',
    body: (
      <>
        <p>Only those who help us run the shop, and only what each of them needs:</p>
        <ul>
          <li>
            <strong>Couriers</strong> get your name, address and mobile number to deliver your
            order.
          </li>
          <li>
            <strong>The payment gateway and banks</strong> process your payments and refunds.
          </li>
          <li>
            <strong>Service providers</strong> host the site, store its data and files, and deliver
            our email. They work under their own confidentiality and security obligations.
          </li>
          <li>
            <strong>Authorities</strong> get information when the law requires us to give it.
          </li>
        </ul>
        <p>We don’t share your files or designs with anyone else.</p>
      </>
    ),
  },
  {
    id: 'security',
    title: 'How We Protect It',
    body: (
      <>
        <p>
          The site is served over an encrypted connection. Your files sit in private storage. Only
          our team can open them, and you can see your own on your order page.
        </p>
        <p>
          Some of our service providers may store or process information on servers outside India,
          under the safeguards the law requires.
        </p>
        <p>
          No system is perfectly secure. If a breach affects your information, we’ll tell you and
          the authorities as the law requires.
        </p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How Long We Keep It',
    body: (
      <>
        <p>
          We keep your account details for as long as you have an account, and order records for as
          long as tax and accounting law require.
        </p>
        <p>
          The files you send for an order are kept with that order, so that you can order the same
          part again. Ask us and we’ll delete them sooner.
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    title: 'Your Choices and Rights',
    body: (
      <>
        <p>
          You can see and change your profile and saved addresses in{' '}
          <Link href="/account">your account</Link>. You can also ask us to:
        </p>
        <ul>
          <li>send you a copy of the information we hold about you</li>
          <li>correct anything that’s wrong or out of date</li>
          <li>delete your account, and the information we aren’t required by law to keep</li>
          <li>stop using information you earlier agreed to let us use</li>
        </ul>
        <p>
          Write to <Mail /> from the email address on your account or order, so that we know it’s
          you.
        </p>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children',
    body: (
      <p>
        OnlyPrints isn’t meant for anyone under 18 to use on their own, and we don’t knowingly
        collect their information. If you’re under 18, ask a parent or guardian to order for you.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to This Policy',
    body: (
      <p>
        We may update this policy as the site changes. The date at the top shows when it last
        changed.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Questions and Complaints',
    body: (
      <p>
        Questions, requests and complaints about your information go to{' '}
        {business.grievanceOfficer ? `${business.grievanceOfficer}, our Grievance Officer,` : 'our Grievance Officer'}{' '}
        at <Mail />. We acknowledge a complaint within 48 hours and aim to resolve it within 30
        days. See <Link href="/contact">Contact Us</Link> for other ways to reach us.
      </p>
    ),
  },
]

export default function Privacy() {
  return (
    <Policy
      current="privacy"
      title="Privacy Policy"
      updated="2026-12-19"
      lede="What we collect when you order or open an account, why we need it, who we share it with and the choices you have."
      sections={sections}
    />
  )
}
