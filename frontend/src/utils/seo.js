const BUSINESS_NAME = 'G.K Traders Paints'
const PRIVATE_PREFIXES = ['/admin', '/api', '/private']

function normalizedOrigin(value) {
  if (!value) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return ''
    return url.origin
  } catch {
    return ''
  }
}

function setMeta(selector, attribute, key, content) {
  let node = document.head.querySelector(selector)
  if (!content) {
    node?.remove()
    return
  }
  if (!node) {
    node = document.createElement('meta')
    node.setAttribute(attribute, key)
    document.head.append(node)
  }
  node.setAttribute('content', content)
}

export function applyRouteMetadata({ pathname, title, description, siteOrigin }) {
  const path = pathname || '/'
  const isPrivate = PRIVATE_PREFIXES.some(prefix => path === prefix || path.startsWith(prefix + '/')) || path === '/dev/3d'
  const origin = normalizedOrigin(siteOrigin)
  const canonicalPath = path.length > 1 ? path.replace(/\/+$/, '') : '/'
  const canonical = origin && !isPrivate ? `${origin}${canonicalPath}` : ''

  document.title = title || BUSINESS_NAME
  setMeta('meta[name="description"]', 'name', 'description', description || '')
  setMeta('meta[name="robots"]', 'name', 'robots', isPrivate ? 'noindex, nofollow, noarchive' : 'index, follow')
  setMeta('meta[property="og:title"]', 'property', 'og:title', title || BUSINESS_NAME)
  setMeta('meta[property="og:description"]', 'property', 'og:description', description || '')
  setMeta('meta[property="og:type"]', 'property', 'og:type', 'website')
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonical)
  setMeta('meta[property="og:image"]', 'property', 'og:image', canonical ? `${origin}/images/colour-carnival.webp` : '')
  setMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', canonical ? 'G.K Traders Paints Colour Carnival artwork' : '')
  setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', canonical ? 'summary_large_image' : 'summary')
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', canonical ? `${origin}/images/colour-carnival.webp` : '')

  let canonicalNode = document.head.querySelector('link[rel="canonical"]')
  if (canonical && !canonicalNode) {
    canonicalNode = document.createElement('link')
    canonicalNode.rel = 'canonical'
    document.head.append(canonicalNode)
  }
  if (canonicalNode) {
    if (canonical) canonicalNode.href = canonical
    else canonicalNode.remove()
  }

  let structured = document.head.querySelector('script[data-gk-seo="organization"]')
  if (path === '/' && origin) {
    if (!structured) {
      structured = document.createElement('script')
      structured.type = 'application/ld+json'
      structured.dataset.gkSeo = 'organization'
      document.head.append(structured)
    }
    structured.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: BUSINESS_NAME,
      url: origin,
      telephone: '+91 7010499526',
    })
  } else {
    structured?.remove()
  }
}

export { normalizedOrigin }
