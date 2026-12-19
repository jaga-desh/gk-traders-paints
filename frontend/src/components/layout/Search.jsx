import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Search as Magnifier, X } from 'lucide-react'
import { useBusiness } from '../../context/Business'
import { request } from '../../services/api'
import { categories, brands } from '../../utils/catalogue'
import { CategoryArt, EmptyState, ErrorState, IconButton, LoadingSkeleton } from '../ui'

function referenceDirectory() {
  return { categories, brands: brands.map(name => ({ name })) }
}

export default function Search({ close }) {
  const { directory, status, reload } = useBusiness()
  const [query, setQuery] = useState('')
  const [lists, setLists] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (status === 'loading') return
    if (directory !== 'database') {
      setLists(referenceDirectory())
      return
    }
    const controller = new AbortController()
    const get = path => request(path, { signal: controller.signal })
    Promise.all([get('/categories'), get('/brands')])
      .then(([categories, brands]) => setLists({ categories, brands }))
      .catch(() => {
        if (!controller.signal.aborted) {
          setLists(referenceDirectory())
          setFailed(true)
        }
      })
    return () => controller.abort()
  }, [directory, status])

  const term = query.trim().toLowerCase()
  const matches = item => item.name.toLowerCase().includes(term)
  const groups = [
    ['Categories', lists?.categories.filter(matches) || []],
    ['Brands', lists?.brands.filter(matches) || []]
  ]
  const count = groups.reduce((sum, [, entries]) => sum + entries.length, 0)
  const busy = !lists || status === 'loading'
  return (
    <div className="search-box">
      <div className="dialog-row">
        <h2>Search the store</h2>
        <IconButton label="Close search" onClick={close}><X size={21} /></IconButton>
      </div>
      <form role="search" onSubmit={event => {
        event.preventDefault()
        if (term && count) event.currentTarget.parentElement.querySelector('.result-link')?.click()
      }}>
        <Magnifier aria-hidden="true" size={20} />
        <input type="search" aria-label="Search categories and brands" placeholder="Search categories and brands"
          value={query} onChange={e => setQuery(e.target.value)} data-initial-focus autoComplete="off" maxLength={100} />
      </form>
      <p className="search-note">Choose a category or brand, or use Products to search the published catalogue.</p>
      {(failed || status === 'error') && <ErrorState onRetry={() => { setFailed(false); setLists(null); reload() }}>
        Live search is unavailable. Showing the store directory.
      </ErrorState>}
      <div className="search-results" aria-busy={busy}>
        {busy ? <LoadingSkeleton label="Loading the store directory" /> : !count ?
          <EmptyState>No categories or brands found. Try another name.</EmptyState> :
          <>
            <span role="status" className="sr-only">{count} results</span>
            {groups.map(([group, entries]) => entries.length > 0 && <section key={group}>
              <h3>{group}</h3>
              {entries.map(item => {
                const isCategory = group === 'Categories'
                const path = isCategory ? '/categories/' + item.slug :
                  brands.includes(item.name) ? '/products?brand=' + encodeURIComponent(item.name) : null
                if (!path) return <p key={item.name} className="result-text">{item.name}</p>
                return <Link key={item.name} to={path} className="result-link" onClick={close}>
                  {isCategory && <CategoryArt slug={item.slug} />}{item.name}<ArrowUpRight size={17} />
                </Link>
              })}
            </section>)}
          </>}
      </div>
    </div>
  )
}
