import { requireUser } from '@/lib/session'
import PhotoEditor from './PhotoEditor'

export const metadata = { title: 'Your Profile | OnlyPrints' }

export default async function Profile() {
  const session = await requireUser('/account/profile')
  const { name, email, image } = session.user
  return (
    <section>
      <div className="section-head">
        <h1>Profile</h1>
      </div>
      <div className="panel profile">
        <PhotoEditor name={name} image={image ?? null} />
        <dl className="profile-facts">
          <div>
            <dt>Name</dt>
            <dd>{name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{email}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
