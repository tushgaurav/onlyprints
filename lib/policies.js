// The policy pages (app/(policies)), in the order the footer and each page's
// side list show them.
export const policyPages = [
  { id: 'terms', href: '/terms', name: 'Terms & Conditions' },
  { id: 'privacy', href: '/privacy', name: 'Privacy Policy' },
  { id: 'refunds', href: '/refunds', name: 'Cancellation & Refunds' },
  { id: 'shipping', href: '/shipping', name: 'Shipping & Delivery' },
  { id: 'contact', href: '/contact', name: 'Contact Us' },
]

// The promises the pages make, in one place so the pages agree with each
// other. A span is [from, to], in working days.
export const policyTerms = {
  issueDays: 7, // days after delivery to report a damaged or faulty part
  refundDays: [5, 7], // to process an approved refund
  dispatchDays: [3, 5], // from payment to handing a print order to the courier
  transitDays: [2, 7], // with the courier
}

export const span = ([from, to]) => `${from} to ${to}`

// What a customer who cancels a confirmed order is told, on its page and in the email.
export const fullRefund = `If you’ve already paid, we refund the full amount within ${span(policyTerms.refundDays)} working days.`
