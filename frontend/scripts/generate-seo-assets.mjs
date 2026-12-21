import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { loadEnv } from 'vite'

const env = loadEnv('production', process.cwd(), 'VITE_')
const configured = (process.env.VITE_PUBLIC_SITE_URL || env.VITE_PUBLIC_SITE_URL || '').trim()
let origin = ''
if (configured) {
  const url = new URL(configured)
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_PUBLIC_SITE_URL must be an approved HTTPS origin without a path, query, or credentials.')
  }
  origin = url.origin
}

const output = path.resolve('dist')
await mkdir(output, { recursive: true })
const publicRoutes = ['/', '/about', '/products', '/colours', '/calculator', '/offers', '/contact', '/visualizer', '/booking', '/loyalty', '/blog', '/catalogue', '/privacy', '/terms']
let robots = 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nDisallow: /private\n'
if (origin) {
  const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
  const entries = publicRoutes.map(route => `  <url><loc>${escapeXml(origin + route)}</loc></url>`).join('\n')
  await writeFile(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`, 'utf8')
  robots += `Sitemap: ${origin}/sitemap.xml\n`
  console.log(`Generated domain-specific SEO assets for ${origin}`)
} else {
  console.log('Public domain is not configured; wrote domain-neutral robots.txt and omitted sitemap.xml.')
}
await writeFile(path.join(output, 'robots.txt'), robots, 'utf8')
