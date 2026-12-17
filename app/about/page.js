import Link from 'next/link'
import Interior, { Arrow } from '../Interior'
import studio from '../studio/studio.avif'
export const metadata = {
  title: 'About Us — OnlyPrints',
  description:
    'Meet OnlyPrints, a 3D printing studio for one-off parts, prototypes and personal projects.',
}
export default function About() {
  return (
    <Interior current="about">
      <div className="story">
        <div className="intro">
          <div>
            <p className="kicker">About OnlyPrints</p>
            <h1>
              We print the parts
              <br /> you can’t buy.
            </h1>
          </div>
          <div>
            <p>
              A knob for an old amplifier. A camera mount that fits your bike. The first prototype
              of something you’re still figuring out.
            </p>
            <p>
              We started OnlyPrints for projects like these. You bring a 3D model. We handle the
              printer setup, filament and fine-tuning.
            </p>
            <Link className="text-link" href="/order">
              Price a Print <Arrow />
            </Link>
          </div>
        </div>
        <figure>
          <img
            src={studio}
            alt="The OnlyPrints virtual studio with three printers at work and a vase in the slicer."
          />
          <figcaption>
            <a href="/models/credits.txt">Model Credits</a>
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
              Upload your own STL or try our sample vase. You can compare finishes and
              prices before deciding what to print.
            </p>
            <Link className="primary" href="/order">
              Start a Print <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </Interior>
  )
}
