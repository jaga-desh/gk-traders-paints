import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')
const variables = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2]]))

function luminance(name) {
  const value = variables[name]
  if (value.startsWith('var(')) return luminance(value.slice(6, -1))
  const [r,g,b] = value.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair, 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) {
  const values = [luminance(a), luminance(b)]
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05)
}

it('keeps normal-size action and feedback text at or above 4.5 to 1', () => {
  for (const [fg,bg] of [['primary-ink','primary'],['secondary-ink','secondary'],['accent-ink','color-vanilla'],
    ['disabled-ink','disabled'],['success','success-bg'],['warning','warning-bg'],['error','error-bg']]) {
    expect(contrast(fg,bg),fg).toBeGreaterThanOrEqual(4.5)
  }
})

it('checks large text, small copy and focus across light theme surfaces', () => {
  expect(contrast('display-ink','color-vanilla')).toBeGreaterThanOrEqual(3)
  for (const tint of ['white','vanilla','peach','ice','rose','pale-lavender','soft-mint','lemon']) {
    expect(contrast('ink','color-' + tint)).toBeGreaterThanOrEqual(4.5)
    expect(contrast('muted','color-' + tint)).toBeGreaterThanOrEqual(4.5)
    expect(contrast('focus','color-' + tint)).toBeGreaterThanOrEqual(3)
  }
})
