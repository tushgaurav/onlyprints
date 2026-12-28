import Link from 'next/link'
import { Arrow } from '../Interior'
import Cover from './covers'
import { articleHref } from '@/content/articles'

const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' })

export const ArticleDate = ({ day }) => <time dateTime={day}>{dayFormat.format(new Date(day))}</time>

// An article in a list: the whole card links to it. wide: the drawing beside
// the text, for one card on its own.
export default function ArticleCard({ article, wide = false, heading: Heading = 'h2' }) {
  return (
    <Link className={'article-card' + (wide ? ' wide' : '')} href={articleHref(article.slug)}>
      <Cover name={article.cover} />
      <span className="article-card-text">
        <span className="article-topic">{article.topic}</span>
        <Heading>{article.title}</Heading>
        <span className="article-card-lede">{article.lede}</span>
        <span className="article-card-meta">
          <span>
            <ArticleDate day={article.published} /> · {article.minutes} min read
          </span>
          <Arrow />
        </span>
      </span>
    </Link>
  )
}
