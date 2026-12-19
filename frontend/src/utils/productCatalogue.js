export function productEnquiryUrl(product, selection = {}) {
  const query = new URLSearchParams({ productId: String(product.id), productSlug: product.slug, productName: product.name })
  if (product.brand?.name) query.set('brand', product.brand.name)
  if (selection.size) query.set('size', selection.size)
  if (selection.colour) query.set('colour', selection.colour)
  if (selection.variant) query.set('variant', selection.variant)
  return '/contact?' + query.toString()
}

export function formatRupees(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return 'Price not provided'
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount)
}

export function displaySpecification(value) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'Not Provided'
  if (value === null || value === undefined || String(value).trim() === '') return 'Not Provided'
  return String(value)
}
