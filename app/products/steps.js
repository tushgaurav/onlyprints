// How ordering a product works, shown on the products page and on each
// product's page. The same steps as a project request (app/services/page.js),
// in a product's words.
const steps = [
  {
    title: 'Pick a Product',
    text: 'Choose what you’d like made. Each product lists what we need from you.',
  },
  {
    title: 'Send the Details',
    text: 'Add your photos, logo or text, how many you need and by when.',
  },
  {
    title: 'We Call You',
    text: 'Usually within one working day, with a price and a timeline.',
  },
  {
    title: 'We Make It',
    text: 'Once you approve the quote, we design and print it to order.',
  },
  {
    title: 'Delivered',
    text: 'Packed and shipped to your door, anywhere in India.',
  },
]

export default function ProductSteps({ id = 'how-title', title = 'How ordering works.' }) {
  return (
    <section className="services-process product-process" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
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
  )
}
