import Image from 'next/image'

// An article's photo. On a card it sits next to the title it belongs to, so it
// needs no description there. `sizes` is how wide it's shown.
export default function Cover({ cover, alt = '', sizes, ...props }) {
  return (
    <span className="article-cover">
      <Image src={cover.photo} alt={alt} sizes={sizes} placeholder="blur" {...props} />
    </span>
  )
}

// The same photo at the top of its article, with what it shows and, if the
// article names them, who took it.
export function Banner({ cover }) {
  return (
    <figure className="article-banner">
      <Cover cover={cover} alt={cover.alt} sizes="(max-width: 780px) 89vw, 680px" preload />
      <figcaption>
        {cover.caption}
        {cover.by && (
          <>
            {' '}
            Photo by{' '}
            <a href={cover.source} target="_blank" rel="noreferrer">
              {cover.by}
            </a>{' '}
            on Unsplash.
          </>
        )}
      </figcaption>
    </figure>
  )
}

// A photo between paragraphs, whole, with the same kind of caption.
export function Photo({ photo, alt, caption }) {
  return (
    <figure className="article-photo">
      <Image src={photo} alt={alt} sizes="(max-width: 780px) 89vw, 680px" placeholder="blur" />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
