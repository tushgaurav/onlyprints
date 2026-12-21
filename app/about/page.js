import Link from 'next/link'
import Interior, { Arrow } from '../Interior'
// Jakub Żerdzicki on Unsplash (Unsplash License), 2000px AVIF from their CDN.
import workshop from './workshop.avif'
export const metadata = {
  title: 'About Us | OnlyPrints',
  description:
    'Meet OnlyPrints, a 3D printing and design studio for one-off parts, prototypes, engineering samples and personal projects.',
}
export default function About() {
  return (
    <Interior current="about">
      <div className="story">
        <div className="intro">
          <div>
            <p className="kicker">About OnlyPrints</p>
            <h1>
              We make the parts
              <br /> you can’t buy.
            </h1>
          </div>
          <div>
            <p>
              A knob for an old amplifier. A camera mount that fits your bike. The first prototype
              of something you’re still figuring out.
            </p>
            <p>
              We started OnlyPrints for projects like these. Bring a 3D model and we handle the
              printer setup, filament and fine-tuning. No model yet? We can design one from your
              sketch or photos, build prototypes you can test, and make engineering samples.
            </p>
            <div className="link-row">
              <Link className="text-link" href="/order">
                Order a Print <Arrow />
              </Link>
              <Link className="text-link" href="/services">
                See Our Services <Arrow />
              </Link>
            </div>
          </div>
        </div>
        <figure>
          <img
            src={workshop}
            alt="A workbench with two 3D printers, orange printed parts, tools and a tablet showing a model."
          />
          <figcaption>
            <a href="https://unsplash.com/photos/MtO8S9yazeU" target="_blank" rel="noreferrer">
              Photo: Jakub Żerdzicki
            </a>
            <Link href="/">
              Explore in 3D <Arrow />
            </Link>
          </figcaption>
        </figure>
        <div className="intro bottom">
          <h2>
            From file to
            <br /> finished part.
          </h2>
          <div>
            <p>
              Our printers build objects one layer at a time from a strand of plastic. The material
              changes how the part feels and flexes. The layer height changes how much detail you
              see.
            </p>
            <p>
              Upload your own STL or try our sample vase. You can compare materials and finishes
              before deciding what to print, and our team will price it for you.
            </p>
            <p>
              Don’t have a file? Send us a brief instead and we’ll call you, usually within one
              working day. Nothing is charged until you approve our quote.
            </p>
            <div className="link-row">
              <Link className="primary" href="/order">
                Start a Print <Arrow />
              </Link>
              <Link className="text-link" href="/order/project">
                Start a Project <Arrow />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Interior>
  )
}
