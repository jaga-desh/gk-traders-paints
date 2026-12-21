import { useState } from 'react'
import { request,apiUrl } from '../../services/api'

export default function BulkProductImport({token,onSaved}) {
  const [csv,setCsv]=useState(''),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirmed,setConfirmed]=useState(false)
  async function template() {
    try {
      const response=await fetch(apiUrl('/admin/products/import/template.csv'),{headers:{Authorization:'Bearer '+token}})
      if(!response.ok)throw new Error('Template download unavailable.')
      const url=URL.createObjectURL(await response.blob()),link=document.createElement('a');link.href=url;link.download='product-import-template.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    }catch(problem){setError(problem.message)}
  }
  async function choose(file) {
    setPreview(null);setConfirmed(false);setError('');setNotice('');setCsv('')
    if(!file)return
    if(!file.name.toLowerCase().endsWith('.csv')||file.size>24000){setError('Choose a CSV file up to 24 KB.');return}
    try{setCsv(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))}catch{setError('The file could not be read. Save it as UTF-8 CSV.')}
  }
  async function run(commit=false) {
    setBusy(true);setError('');setNotice('')
    try {
      const data=await request('/admin/products/import/'+(commit?'commit':'preview'),{token,data:commit?{csv,digest:preview.digest,confirmed}:{csv}})
      if(commit){setNotice(`${data.imported} ${data.imported===1?'product imported as a draft':'products imported as drafts'}. Review each product before publishing.`);setPreview(null);setCsv('');setConfirmed(false);onSaved()}
      else {setPreview(data);setConfirmed(false)}
    }catch(problem){setError(problem.message);if(commit)setPreview(null)}finally{setBusy(false)}
  }
  return <section className="admin-panel admin-editor-panel product-import-panel">
    <div className="admin-editor-heading"><h2>Bulk product import</h2>
      <button type="button" className="admin-editor-cancel" onClick={template}>Download CSV template</button>
    </div>
    <p>Import owner-approved products as drafts. Use active brand and category slugs. Separate pack sizes with | and leave unknown values blank. Add stock and verified shades after review.</p>
    <div className="product-import-file">
      <label className="admin-editor-field">Product CSV<input type="file" accept=".csv,text/csv" disabled={busy} onChange={event=>choose(event.target.files?.[0])}/></label>
      <button type="button" className="admin-editor-save" disabled={!csv||busy} onClick={()=>run()}>Validate and preview import</button>
    </div>
    {preview&&<><p role="status">{preview.rows.length} {preview.rows.length===1?'row':'rows'} · {preview.valid?'Ready for review':'Correct the errors and upload again'}</p>
      <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Import preview">
        <table className="admin-table"><thead><tr><th>Row</th><th>Product</th><th>Brand / category</th><th>Packs and price</th><th>Coverage</th><th>Result</th></tr></thead>
          <tbody>{preview.rows.map(row=><tr key={row.row}>
            <td data-label="Row">{row.row}</td><td data-label="Product"><span>{row.name}<small> / {row.slug}</small></span></td>
            <td data-label="Brand / category">{row.brand} / {row.category}</td>
            <td data-label="Packs and price"><span>{row.product?.packaging?.join(', ')||'No sizes supplied'}<br/>{row.product?.priceInr!=null?'INR '+row.product.priceInr:'Price unset'}</span></td>
            <td data-label="Coverage">{row.product?.coverage||'Unset'}</td>
            <td data-label="Result">{row.errors.length?row.errors.join(' '):'Valid · draft'}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {preview.valid&&<><label className="admin-editor-check"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>I confirm these are authorized store products and supplied prices and coverage are verified.</label><button type="button" className="admin-editor-save" disabled={busy||!confirmed} onClick={()=>run(true)}>Import as drafts</button></>}
    </>}
    {error&&<p role="alert" className="admin-editor-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </section>
}
