import { beforeEach, describe, expect, it, vi } from 'vitest'

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('../src/config/database.js', () => ({ database: () => ({ execute }) }))

import { store } from '../src/models/store.js'

describe('catalogue query safety', () => {
  beforeEach(() => {
    execute.mockReset()
    execute.mockResolvedValue([[], []])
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
