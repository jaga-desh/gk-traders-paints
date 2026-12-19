import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { request } from '../../services/api'
import './blog.css'

export default function BlogDetails() {
  const { slug } = useParams()
  const [state, setState] = useState({ status: 'loading', article: null })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    request('/blog/' + encodeURIComponent(slug), { signal: controller.signal })
      .then(data => setState({ status: 'ready', article: data.article }))
      .catch(error => { if (!controller.signal.aborted) setState({ status: error.status === 404 ? 'missing' : 'error', article: null }) })
    return () => controller.abort()
  }, [slug, retry])
  useEffect(() => {
    if (state.article) {
      document.title = `${state.article.seo_title || state.article.title} | G.K. Traders Paints`
      const description = document.querySelector('meta[name="description"]')
      if (description && state.article.seo_description) description.content = state.article.seo_description
    }
  }, [state.article])
  if (state.status === 'loading') return <main className="blog-page wrap"><p role="status">Loading painting guide…</p></main>
  if (state.status !== 'ready') return <main className="blog-page wrap blog-state"><h1>{state.status === 'missing' ? 'Guide not found' : 'Guide unavailable'}</h1><p>{state.status === 'missing' ? 'This article is not currently published.' : 'Please try again shortly.'}</p>{state.status === 'error' && <button className="text-link" onClick={() => setRetry(value => value + 1)}><RefreshCw size={16}/> Try again</button>}<Link to="/blog" className="text-link"><ArrowLeft size={16}/> All guides</Link></main>
  const { article } = state
  return <main className="blog-page blog-article wrap"><nav aria-label="Breadcrumb"><Link to="/blog">Painting guides</Link></nav><article>
    {article.cover_image && <img className="blog-cover" src={article.cover_image} alt="" loading="lazy"/>}
    <p className="eyebrow">G.K. Traders Paints · Painting guide</p><h1>{article.title}</h1>
    {article.excerpt && <p className="blog-excerpt">{article.excerpt}</p>}
    <div className="blog-body">{article.body.split(/\r?\n\s*\r?\n/).filter(Boolean).map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div>
    <Link to="/blog" className="text-link"><ArrowLeft size={16}/> All painting guides</Link>
  </article></main>
}
