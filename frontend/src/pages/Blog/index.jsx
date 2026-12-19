import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, RefreshCw } from 'lucide-react'
import { request } from '../../services/api'
import './blog.css'

export default function Blog() {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    request('/blog', { signal: controller.signal })
      .then(data => setState({ status: 'ready', items: Array.isArray(data.items) ? data.items : [] }))
      .catch(() => { if (!controller.signal.aborted) setState({ status: 'error', items: [] }) })
    return () => controller.abort()
  }, [retry])
  useEffect(() => { document.title = 'Painting Guides | G.K. Traders Paints' }, [])
  return <main className="blog-page wrap">
    <header className="blog-heading"><p className="eyebrow">Ideas for your project</p><h1>Painting guides</h1><p>Practical colour and preparation guidance from G.K. Traders Paints.</p></header>
    {state.status === 'loading' ? <p className="blog-state" role="status">Loading published guides…</p> : state.status === 'error'
      ? <div className="blog-state"><h2>Guides are temporarily unavailable.</h2><p>Please try again shortly.</p><button className="text-link" onClick={() => setRetry(value => value + 1)}><RefreshCw size={16}/> Try again</button></div>
      : state.items.length ? <div className="blog-grid">{state.items.map(article => <article className="blog-card" key={article.slug}>
        {article.cover_image && <img src={article.cover_image} alt="" loading="lazy" />}
        <BookOpen aria-hidden="true"/><h2>{article.title}</h2>{article.excerpt && <p>{article.excerpt}</p>}
        <Link to={'/blog/' + encodeURIComponent(article.slug)}>Read guide <ArrowRight size={16}/></Link>
      </article>)}</div>
      : <div className="blog-state"><BookOpen size={34}/><h2>No published painting guides yet.</h2><p>New articles will appear here after the store publishes them.</p><Link to="/products" className="text-link">Explore paint products <ArrowRight size={16}/></Link></div>}
  </main>
}
