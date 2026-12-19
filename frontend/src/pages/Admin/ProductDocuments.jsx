import { apiUrl } from '../../services/api'
import { useState } from 'react'

const kinds=[['technical-data','Technical data'],['safety-data','Safety data'],['brochure','Brochure'],['application-guide','Application guide'],['warranty','Warranty']]
export default function ProductDocuments({product,token}){
  const [file,setFile]=useState(null),[title,setTitle]=useState(''),[kind,setKind]=useState(kinds[0][0]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [documents,setDocuments]=useState(product.documents||[])
  async function updateDocument(document,status){
    setError('');setNotice('')
    try{
      const response=await fetch(apiUrl(`/admin/documents/${document.id}/update`),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({title:document.title,kind:document.kind,status,expectedUpdatedAt:document.updated_at}),signal:AbortSignal.timeout(10000)})
      const payload=await response.json();if(!response.ok||!payload.ok)throw new Error(payload.error?.message||'Document update failed.')
      setDocuments(items=>items.map(item=>item.id===document.id?{...item,...payload.data,updated_at:payload.data.updated_at}:item));setNotice(status==='published'?'Document published.':'Document archived.')
    }catch(problem){setError(problem.message)}
  }
  async function submit(event){
    event.preventDefault();if(busy)return
    const form=event.currentTarget
    if(!file||file.type!=='application/pdf'||file.size>15*1024*1024){setError('Select a PDF file up to 15 MB.');return}
    setBusy(true);setError('');setNotice('')
    try{
      const body=new FormData();body.append('productId',product.id);body.append('title',title);body.append('kind',kind);body.append('document',file)
      const response=await fetch(apiUrl('/admin/documents'),{method:'POST',headers:{Authorization:'Bearer '+token},body,signal:AbortSignal.timeout(20000)})
      const payload=await response.json();if(!response.ok||!payload.ok)throw new Error(payload.error?.message||'Document was not saved.')
      setDocuments(items=>[...items,payload.data]);setFile(null);setTitle('');form.reset();setNotice('Document uploaded as a draft. It remains private until published.')
    }catch(problem){setError(problem.message)}finally{setBusy(false)}
  }
  return <section className="admin-panel admin-editor-panel"><h3>Manufacturer documents</h3>
    {!documents.length?<p>No manufacturer documents are attached.</p>:<ul>{documents.map(doc=><li key={doc.id}>{doc.title} · {doc.kind} · {doc.status} {doc.status!=='archived'&&<button type="button" className="admin-row-edit" onClick={()=>updateDocument(doc,doc.status==='published'?'archived':'published')}>{doc.status==='published'?'Archive':'Publish'}</button>}</li>)}</ul>}
    <form className="admin-editor-form" onSubmit={submit}>
      <label className="admin-editor-field">Document title<input required maxLength={180} value={title} onChange={event=>setTitle(event.target.value)} /></label>
      <label className="admin-editor-field">Document type<select value={kind} onChange={event=>setKind(event.target.value)}>{kinds.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label className="admin-editor-field wide">Manufacturer PDF (up to 15 MB)<input required type="file" accept="application/pdf,.pdf" onChange={event=>setFile(event.target.files?.[0]||null)} /></label>
      {error&&<p className="admin-editor-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="admin-editor-actions"><button className="admin-editor-save" disabled={busy||!file}>{busy?'Uploading…':'Upload draft document'}</button></div>
    </form>
  </section>
}
