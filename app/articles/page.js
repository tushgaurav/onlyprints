import Link from 'next/link'
import Interior, { Arrow } from '../Interior'
import ArticleCard from './ArticleCard'
import { articles } from '@/content/articles'
import './articles.css'

export const metadata = {
  title: 'Articles | OnlyPrints',
  description:
    'Guides to 3D printing from OnlyPrints: which printer to buy in India, how slicers work and where they came from, and what to know before you print.',
  alternates: { canonical: '/articles' },
}

export default function Articles() {
  return (
    <Interior current="articles">
      <div className="story articles-page">
        <div className="intro">
          <p className="kicker">Articles</p>
          <div className="statement">
            <h1>3D printing, explained.</h1>{' '}
            <p>Which printer to buy, how the software works, and what to know before you print.</p>
          </div>
        </div>

        <ul className="article-list">
          {articles.map((article) => (
            <li key={article.slug}>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>

        <div className="intro bottom">
          <div className="statement">
            <h2>Have something to make?</h2>{' '}
            <p>You don’t need a printer for that. Send us a model, or just the idea, and we’ll make it.</p>
          </div>
          <div className="link-row">
            <Link className="primary" href="/order">
              Order a Print <Arrow />
            </Link>
            <Link className="text-link" href="/order/project">
              Start a Project <Arrow />
            </Link>
          </div>
        </div>
      </div>
    </Interior>
  )
}
