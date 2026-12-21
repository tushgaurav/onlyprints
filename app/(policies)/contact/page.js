import Link from 'next/link'
import Policy, { Mail } from '../Policy'
import { business } from '@/lib/business'
import { formatPhone } from '@/lib/validate'

export const metadata = {
  title: 'Contact Us | OnlyPrints',
  description:
    'How to reach OnlyPrints about an order, a quote or a part you’d like made: email, phone and business details.',
}

const { legalName, phone, address, gstin, grievanceOfficer } = business

const sections = [
  {
    id: 'reach',
    title: 'Reach Us',
    body: (
      <>
        <dl className="policy-facts">
          <div>
            <dt>Email</dt>
            <dd>
              <Mail />
            </dd>
          </div>
          {phone && (
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${phone}`}>{formatPhone(phone)}</a>
              </dd>
            </div>
          )}
          {address.length > 0 && (
            <div>
              <dt>Address</dt>
              <dd>
                <address>
                  {address.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </address>
              </dd>
            </div>
          )}
        </dl>
        <p>We reply to email, usually within one working day.</p>
      </>
    ),
  },
  {
    id: 'orders',
    title: 'About an Order',
    body: (
      <>
        <p>
          Have your order reference ready (it starts with OP-). You can check where an order stands
          on the <Link href="/orders/track">tracking page</Link> or in{' '}
          <Link href="/account">your account</Link>, and you can reply to any email we’ve sent you
          about it.
        </p>
        <p>
          Want something made? <Link href="/order">Order a print</Link> and our team will price it, or{' '}
          <Link href="/order/project">start a project</Link> and we’ll call you.
        </p>
      </>
    ),
  },
  {
    id: 'business',
    title: 'Business Details',
    body: (
      <dl className="policy-facts">
        <div>
          <dt>Trading Name</dt>
          <dd>{business.name}</dd>
        </div>
        {legalName && (
          <div>
            <dt>Legal Name</dt>
            <dd>{legalName}</dd>
          </div>
        )}
        {gstin && (
          <div>
            <dt>GSTIN</dt>
            <dd>{gstin}</dd>
          </div>
        )}
        <div>
          <dt>Country</dt>
          <dd>India</dd>
        </div>
      </dl>
    ),
  },
  {
    id: 'complaints',
    title: 'Complaints',
    body: (
      <p>
        If something has gone wrong and we haven’t put it right, write to{' '}
        {grievanceOfficer ? `${grievanceOfficer}, our Grievance Officer,` : 'our Grievance Officer'} at{' '}
        <Mail /> with your order reference. We acknowledge a complaint within 48 hours and aim to
        resolve it within 30 days.
      </p>
    ),
  },
]

export default function Contact() {
  return (
    <Policy
      current="contact"
      kicker="Support"
      title="Contact Us"
      lede="Questions about an order, a quote or a part you’d like made? Write to us and we’ll get back to you."
      sections={sections}
    />
  )
}
