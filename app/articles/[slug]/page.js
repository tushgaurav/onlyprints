import Link from 'next/link'
import { notFound } from 'next/navigation'
import Interior, { Arrow } from '../../Interior'
import ArticleCard, { ArticleDate } from '../ArticleCard'
import Contents from '../Contents'
import { Banner } from '../Cover'
import { articleHref, articles, getArticle } from '@/content/articles'
import '../articles.css'

// Every article is in the repo, so every page is built ahead.
export const dynamicParams = false
export const generateStaticParams = () => articles.map(({ slug }) => ({ slug }))

export async function generateMetadata({ params }) {
  const { slug } = await params
  const article = getArticle(slug)
  if (!article) return { title: 'Article Not Found | OnlyPrints' }
  return {
    title: `${article.title} | OnlyPrints`,
    description: article.description,
    alternates: { canonical: articleHref(slug) },
  }
}

const site = (process.env.BETTER_AUTH_URL || 'https://onlyprints.site').replace(/\/$/, '')

export default async function Article({ params }) {
  const { slug } = await params
  const article = getArticle(slug)
  if (!article) notFound()
  const { Body } = article
  // The two after this one, going back to the newest after the oldest.
  const place = articles.indexOf(article)
  const more = [...articles.slice(place + 1), ...articles.slice(0, place)].slice(0, 2)
  const publisher = { '@type': 'Organization', name: 'OnlyPrints', url: site }

  return (
    <Interior current="articles">
      <article className="article">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: article.title,
              description: article.description,
              datePublished: article.published,
              dateModified: article.updated ?? article.published,
              mainEntityOfPage: site + articleHref(slug),
              author: publisher,
              publisher,
            }).replace(/</g, '\\u003c'),
          }}
        />
        <Link className="article-back" href="/articles">
          <Arrow /> All Articles
        </Link>
        <div className="article-body">
          <div className="article-column">
            <header className="article-head">
              <h1>{article.title}</h1>
              <p className="article-lede">{article.lede}</p>
              <p className="article-meta">
                <span className="article-topic">{article.topic}</span>
                <ArticleDate day={article.published} />
                {article.updated && (
                  <span>
                    Updated <ArticleDate day={article.updated} />
                  </span>
                )}
                <span>{article.minutes} min read</span>
              </p>
            </header>
            <Banner cover={article.cover} />
            <div className="prose">
              <details className="article-jump">
                <summary>On This Page</summary>
                <ol>
                  {article.outline.map((item) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`}>{item.title}</a>
                    </li>
                  ))}
                </ol>
              </details>
              <Body />
            </div>
          </div>
          <Contents items={article.outline} />
        </div>
      </article>

      {more.length > 0 && (
        <section className="article-more" aria-labelledby="more-title">
          <h2 id="more-title">More articles</h2>
          <ul className="article-list">
            {more.map((other) => (
              <li key={other.slug}>
                <ArticleCard article={other} brief heading="h3" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="intro article-end">
        <div className="statement">
          <h2>Rather have it printed?</h2>{' '}
          <p>Upload a model and we’ll price it, or tell us what you need and we’ll design it first.</p>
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
    </Interior>
  )
}
