import { Img } from 'react-email'
import { Layout, Paragraph, Title, asset, brand } from './_components/Layout'

// A New Year greeting to everyone who has ordered or opened an account. A
// greeting only: no offer and no button, since the privacy policy says we
// don't use customers' details for advertising.
//
// name: the customer's name, for the heading. Leave out for no name.
// sender: who signs it. Without one it is signed by the team.
export default function NewYear({ name, sender }) {
  const given = name?.trim().split(/\s+/)[0]
  // Names are shown as customers typed them at checkout ("rahul").
  const first = given && given[0].toUpperCase() + given.slice(1)
  return (
    <Layout
      label="New Year"
      preview="Thank you for being one of our first customers."
      reason="You’re receiving this because you have an account or an order with OnlyPrints. If you’d rather not get notes like this, reply and tell us."
    >
      <Img
        src={asset('new-year-2027.jpg')}
        width="560"
        alt="2027, 3D printed in orange"
        style={hero}
      />
      <Title>Happy New Year{first ? `, ${first}` : ''}</Title>
      <Paragraph>
        Our online shop opened in December, and you were one of the first people to send us something
        to make. Thank you for trusting a new shop with it.
      </Paragraph>
      <Paragraph>
        We hope 2027 is kind to you, and that you finally get to make the thing you’ve been putting
        off.
      </Paragraph>
      <Paragraph>
        This is just a hello. If you have an order with us, updates on it will come separately.
      </Paragraph>
      <Paragraph style={{ margin: '24px 0 0' }}>
        {sender ? (
          <>
            {sender}
            <br />
            <span style={{ color: brand.graphite }}>OnlyPrints</span>
          </>
        ) : (
          'The OnlyPrints Team'
        )}
      </Paragraph>
    </Layout>
  )
}

NewYear.subject = 'Happy New Year from OnlyPrints'

// The alt text is styled too: it stands in for the picture when a client
// blocks images.
const hero = {
  display: 'block',
  width: '100%',
  maxWidth: '560px',
  height: 'auto',
  margin: '0 0 32px',
  borderRadius: '8px',
  backgroundColor: brand.paper,
  color: brand.signalText,
  fontSize: '15px',
  lineHeight: '24px',
}

NewYear.PreviewProps = {
  name: 'Ananya Rao',
}
