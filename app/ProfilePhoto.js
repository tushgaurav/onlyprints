import { initials } from './admin/ui/format'

// Someone's profile picture (lib/avatars.js), or their initials when they
// haven't added one. Decorative: their name is always written beside it.
// No hooks, so server and client components can both render it.
export default function ProfilePhoto({ name, image, size = 40, className }) {
  return (
    <span
      className={'profile-photo' + (className ? ' ' + className : '')}
      style={{ '--photo-size': `${size}px` }}
      aria-hidden="true"
    >
      {image ? <img src={image} alt="" width={size} height={size} decoding="async" /> : initials(name)}
    </span>
  )
}
