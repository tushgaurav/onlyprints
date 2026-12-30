import Link from 'next/link'
import Cover from './Cover'
import { articleHref } from '@/content/articles'

const dayFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' })

export const ArticleDate = ({ day }) => <time dateTime={day}>{dayFormat.format(new Date(day))}</time>

// An article in a list: the whole card links to it. brief: no summary, for the
// cards at the end of another article. loading: 'eager' for the first row of a
// page, which shows without scrolling.
export default function ArticleCard({ article, brief = false, heading: Heading = 'h2', loading }) {
  return (
    <Link className="article-card" href={articleHref(article.slug)}>
      <Cover cover={article.cover} sizes="(max-width: 620px) 89vw, (max-width: 1000px) 45vw, 370px" loading={loading} />
      <span className="article-card-meta">
        {article.topic} · <ArticleDate day={article.published} />
      </span>
      <Heading>{article.title}</Heading>
      {!brief && <span className="article-card-lede">{article.lede}</span>}
    </Link>
  )
}
