import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { request } from '../../services/api'
import { useCatalogue } from '../../context/Catalogue'
import { displaySpecification, formatRupees } from '../../utils/productCatalogue'
import { ErrorState, LoadingSkeleton, Modal } from '../ui'

const rows = [
  ['Brand', product => product.brand.name], ['Category', product => product.category.name],
  ['Finish', product => product.finish], ['Packaging size', product => product.sizes],
  ['Surface application', product => product.surface], ['Application', product => product.application],
  ['Coverage', product => product.coverage],
  ['Price', product => product.priceInr === null ? null : formatRupees(product.priceInr)],
  ['Availability', product => product.availability]
]

export default function CompareDialog({ open, onClose }) {
  const { compareIds, clearCompare, removeCompare } = useCatalogue()
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('idle')
  const [attempt, setAttempt] = useState(0)
  const idList = compareIds.join(',')

  useEffect(() => {
    if (!open || !idList) { setProducts([]); return undefined }
    const controller = new AbortController()
    setStatus('loading')
    request('/products?ids=' + encodeURIComponent(idList) + '&pageSize=3', { signal: controller.signal })
      .then(data => { setProducts(data.items); setStatus('ready') })
      .catch(() => { if (!controller.signal.aborted) setStatus('error') })
    return () => controller.abort()
  }, [open, idList, attempt])

  return <Modal label="Compare products" className="catalogue-compare-modal" open={open} onClose={onClose}>
    <div className="catalogue-modal-heading"><div><p className="eyebrow">Product comparison</p><h2>Compare published details</h2></div>
      <button type="button" aria-label="Close product comparison" onClick={onClose}><X /></button></div>
    {status === 'loading' && <LoadingSkeleton label="Loading product comparison" />}
    {status === 'error' && <ErrorState onRetry={() => setAttempt(value => value + 1)}>Product details are temporarily unavailable.</ErrorState>}
    {status === 'ready' && products.length === 0 && <p role="status">These products are no longer published or could not be found.</p>}
    {status === 'ready' && products.length > 0 && <div className="compare-table-wrap"><table className="compare-table">
      <thead><tr><th scope="col">Specification</th>{products.map(item => <th scope="col" key={item.id}>
        <span>{item.name}</span><button type="button" onClick={() => removeCompare(item.id)} aria-label={'Remove ' + item.name + ' from comparison'}>Remove</button>
      </th>)}</tr></thead>
      <tbody>{rows.map(([label, get]) => <tr key={label}><th scope="row">{label}</th>
        {products.map(item => <td key={item.id}>{displaySpecification(get(item))}</td>)}</tr>)}</tbody>
    </table></div>}
    <div className="catalogue-modal-actions">
      <button type="button" className="pill outlined" onClick={() => { clearCompare(); onClose() }}>Clear comparison</button>
      <button type="button" className="pill primary" onClick={onClose}>Done</button>
    </div>
  </Modal>
}
