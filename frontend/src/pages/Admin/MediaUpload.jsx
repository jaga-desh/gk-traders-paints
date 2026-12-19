import { apiUrl } from '../../services/api'
import { useEffect, useState } from 'react'

export default function MediaUpload({token,onSaved}){
  const [file,setFile]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [preview,setPreview]=useState('')
  const [productId,setProductId]=useState('')
  const [altText,setAltText]=useState('')
  const [sortOrder,setSortOrder]=useState('0')
  const [isPrimary,setIsPrimary]=useState(false)
  useEffect(()=>{
    if(!file){setPreview('');return}
    const url=URL.createObjectURL(file);setPreview(url)
    return ()=>URL.revokeObjectURL(url)
  },[file])
  async function submit(event){
    event.preventDefault();if(busy||!file)return
    setError('');setNotice('')
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setError('Select a JPEG, PNG or WebP image up to 5 MB.');return}
    setBusy(true)
    try{
      const form=new FormData();form.append('image',file)
      const response=await fetch(apiUrl('/uploads'),{method:'POST',headers:{Authorization:'Bearer '+token},body:form,signal:AbortSignal.timeout(20000)})
      const payload=await response.json()
      if(!response.ok||!payload.ok)throw new Error(payload.error?.message||'The upload was not saved.')
      if(productId){
        const linked=await fetch(apiUrl(`/admin/media/${payload.data.id}/associate`),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({productId:Number(productId),altText,sortOrder:Number(sortOrder),isPrimary}),signal:AbortSignal.timeout(10000)})
        const linkPayload=await linked.json()
        if(!linked.ok||!linkPayload.ok)throw new Error(linkPayload.error?.message||'Image was uploaded but its product association was not saved.')
      }
      setNotice(productId?'Image uploaded and associated with the product.':'Image saved to the media library.');onSaved()
    }catch(problem){setError(problem.message)}finally{setBusy(false)}
  }
  return <section className="admin-panel admin-editor-panel"><h2>Upload image</h2><p>JPEG, PNG or WebP, up to 5 MB. Uploaded images stay private until associated with published content.</p>
    <form className="admin-editor-form" onSubmit={submit}>
      <label className="admin-editor-field wide">Image file<input type="file" accept="image/jpeg,image/png,image/webp" required disabled={busy} onChange={event=>{setFile(event.target.files?.[0]||null);setNotice('')}} /></label>
      <label className="admin-editor-field">Product ID (optional)<input inputMode="numeric" pattern="[1-9][0-9]*" value={productId} onChange={event=>setProductId(event.target.value)} /></label>
      <label className="admin-editor-field">Alternative text<input maxLength={250} value={altText} onChange={event=>setAltText(event.target.value)} required={Boolean(productId)} /></label>
      <label className="admin-editor-field">Image order<input type="number" min="0" max="65535" step="1" value={sortOrder} onChange={event=>setSortOrder(event.target.value)} /></label>
      <label className="admin-editor-check"><input type="checkbox" checked={isPrimary} onChange={event=>setIsPrimary(event.target.checked)} /> Set as primary product image</label>
      {preview&&<img src={preview} alt="Selected image preview" style={{maxWidth:'100%',maxHeight:240,objectFit:'contain'}} />}
      {error&&<p role="alert" className="admin-editor-error">{error}</p>}
      {notice&&<p role="status">{notice}</p>}
      <div className="admin-editor-actions"><button className="admin-editor-save" disabled={busy||!file}>{busy?'Uploading…':'Upload image'}</button></div>
    </form></section>
}
