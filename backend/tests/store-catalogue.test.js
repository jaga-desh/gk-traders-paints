import { beforeEach, describe, expect, it, vi } from 'vitest'

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('../src/config/database.js', () => ({ database: () => ({ execute }) }))

import { store } from '../src/models/store.js'

describe('catalogue query safety', () => {
  beforeEach(() => {
    execute.mockReset()
    execute.mockResolvedValue([[], []])
  })

  it('never queries banner data without a checksum-matched Migration 010', async () => {
    await expect(store.homebanners()).rejects.toMatchObject({ code:'FEATURE_SCHEMA_UNAVAILABLE' })
    expect(execute).toHaveBeenCalledTimes(1)
    const [query, parameters] = execute.mock.calls[0]
    expect(query.sql).toContain('FROM schema_migrations WHERE version_name=? AND checksum=?')
    expect(parameters).toEqual(['010_booking_loyalty_banners.sql', '636491b651e22087428a4f3a2eaa6d98c8c86ccf6d3194cf392c067575dfc285'])
  })

  it('reads scheduled public WebP banners after the feature schema is verified', async () => {
    execute.mockResolvedValueOnce([[{version_name:'010_booking_loyalty_banners.sql'}], []])
      .mockResolvedValueOnce([[{id:3,heading:'Test banner',filename:'fixture'}], []])
    await expect(store.homebanners()).resolves.toEqual([{
      id:'3',heading:'Test banner',description:'',ctaLabel:'',ctaPath:'',
      image:'/api/media/fixture.webp',imageAlt:'Test banner'
    }])
    const [{sql}] = execute.mock.calls[1]
    for (const condition of ["m.media_type='homepage-banner'", "m.mime_type='image/webp'", 'b.is_enabled=1',
      'b.starts_at<=UTC_TIMESTAMP(3)', 'b.ends_at>=UTC_TIMESTAMP(3)', 'ORDER BY b.sort_order,b.id LIMIT 6']) {
      expect(sql).toContain(condition)
    }
  })

  it('binds search and selected filters instead of interpolating them into SQL', async () => {
    const attackText = "primer%' OR 1=1 --"
    await store.products({
      q: attackText, categories: ['primer'], brands: ['Asian Paints'], finishes: ['Matte'],
      surfaces: ['Wall'], applications: ['Interior walls'], sizes: ['4L'], minPrice: 100,
      maxPrice: 5000, ids: ['17'], sort: 'newest; DROP TABLE products', page: 1, pageSize: 24
    })

    const [statement, parameters] = execute.mock.calls.find(([query]) => query.sql.includes('p.name LIKE'))
    expect(statement.sql).not.toContain(attackText)
    expect(statement.sql).toContain('p.name LIKE ?')
    expect(statement.sql).toContain('LIMIT ? OFFSET ?')
    expect(statement.sql).toContain('ORDER BY p.name ASC, p.id ASC')
    expect(statement.sql).not.toContain('DROP TABLE')
    expect(parameters).toContain('%' + attackText + '%')
    for (const value of ['primer', 'Asian Paints', 'Matte', 'Wall', 'Interior walls', '4L', 100, 5000, '17', 24, 0]) {
      expect(parameters).toContain(value)
    }
  })

  it('filters homepage and article reads by the legacy is_published blog schema', async () => {
    execute.mockResolvedValueOnce([[{ slug:'guide', title:'Wall preparation' }], []])
    await expect(store.homeblog()).resolves.toEqual([{ slug:'guide', title:'Wall preparation' }])
    const [feed] = execute.mock.calls[0]
    expect(feed.sql).toContain('is_published=1')
    expect(feed.sql).toContain('published_at IS NOT NULL')
    expect(feed.sql).toContain('published_at<=UTC_TIMESTAMP()')
    expect(feed.sql).not.toContain("status='published'")

    execute.mockResolvedValueOnce([[{ slug:'wall-prep', title:'Wall preparation', body:'Clean the surface.' }], []])
    await expect(store.blog("valid' OR 1=1")).resolves.toMatchObject({ slug:'wall-prep' })
    const [article, values] = execute.mock.calls[1]
    expect(article.sql).toContain('is_published=1')
    expect(article.sql).not.toContain("status='published'")
    expect(article.sql).toContain('slug=?')
    expect(values).toEqual(["valid' OR 1=1"])
  })
})
