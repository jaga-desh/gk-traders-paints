import { useEffect, useState } from 'react'
import { apiUrl } from '../../services/api'

const targetChoices={
  'product-image':[['product','Product'],['variant','Product variant']],
  'category-image':[['category','Category']],
  'brand-logo':[['brand','Brand']],
  'offer-artwork':[['offer','Offer']]
}

export default function MediaUpload({token,onSaved}){
  const [file,setFile]=useState(null);const [mediaType,setMediaType]=useState('product-image');const [entityType,setEntityType]=useState('product');const [entityId,setEntityId]=useState('')
  const [altText,setAltText]=useState('');const [sortOrder,setSortOrder]=useState('0');const [isPrimary,setIsPrimary]=useState(false)
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [assetId,setAssetId]=useState('');const [preview,setPreview]=useState('')
  useEffect(()=>{if(!file){setPreview('');return}const url=URL.createObjectURL(file);setPreview(url);return ()=>URL.revokeObjectURL(url)},[file])
  function changeType(value){setMediaType(value);setEntityType(targetChoices[value]?.[0]?.[0]||'');setEntityId('');setAssetId('')}
  async function submit(event){
    event.preventDefault();if(busy||!file)return
    setError('');setNotice('');setAssetId('')
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setError('Select a JPEG, PNG or WebP image up to 5 MB.');return}
    const linkTypes=targetChoices[mediaType]
    if(linkTypes&&entityId&&(!altText.trim()||!Number.isSafeInteger(Number(entityId))||Number(entityId)<1)){setError('Choose a valid content ID and provide alternative text.');return}
    if(mediaType==='homepage-banner'&&!altText.trim()){setError('Banner images require descriptive alternative text.');return}
    setBusy(true)
    try{
      const form=new FormData();form.append('mediaType',mediaType);form.append('altText',altText.trim());form.append('image',file)
      const response=await fetch(apiUrl('/uploads'),{method:'POST',headers:{Authorization:'Bearer '+token},body:form,signal:AbortSignal.timeout(20000)})
      const payload=await response.json()
      if(!response.ok||!payload.ok)throw new Error(payload.error?.message||'The upload was not saved.')
      setAssetId(String(payload.data.id))
      if(linkTypes&&entityId){
        const linked=await fetch(apiUrl(`/admin/media/${payload.data.id}/associate`),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({entityType,entityId:Number(entityId),altText:altText.trim(),sortOrder:Number(sortOrder),isPrimary}),signal:AbortSignal.timeout(10000)})
        const linkPayload=await linked.json()
        if(!linked.ok||!linkPayload.ok)throw new Error(`Upload saved as asset ${payload.data.id}, but association failed: ${linkPayload.error?.message||'retry from media management'}`)
      }
      setNotice(mediaType==='homepage-banner'?`Banner image uploaded. Use media asset ID ${payload.data.id} in the banner editor.`:entityId?'Image uploaded and associated with the selected content.':'Image saved in the media library.');onSaved()
    }catch(problem){setError(problem.message)}finally{setBusy(false)}
  }
  return <section className="admin-panel admin-editor-panel"><h2>Upload image</h2><p>JPEG, PNG or WebP, up to 5 MB. Images remain private until linked from published content.</p>
    <form className="admin-editor-form" onSubmit={submit}>
      <label className="admin-editor-field">Image purpose<select value={mediaType} disabled={busy} onChange={event=>changeType(event.target.value)}>{[['product-image','Product image'],['category-image','Category image'],['brand-logo','Brand logo'],['offer-artwork','Offer artwork'],['homepage-banner','Homepage banner']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label className="admin-editor-field wide">Image file<input type="file" accept="image/jpeg,image/png,image/webp" required disabled={busy} onChange={event=>{setFile(event.target.files?.[0]||null);setNotice('');setAssetId('')}} /></label>
      <label className="admin-editor-field wide">Alternative text<input maxLength={250} value={altText} onChange={event=>setAltText(event.target.value)} required={mediaType==='homepage-banner'||Boolean(entityId)} placeholder="Describe the useful content of the image" /></label>
      {targetChoices[mediaType]&&<>
        <label className="admin-editor-field">Associate with<select value={entityType} onChange={event=>setEntityType(event.target.value)}>{targetChoices[mediaType].map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
        <label className="admin-editor-field">Content record ID (optional)<input inputMode="numeric" pattern="[1-9][0-9]*" value={entityId} onChange={event=>setEntityId(event.target.value)} placeholder="Leave empty to save for later" /></label>
        <label className="admin-editor-field">Image order<input type="number" min="0" max="65535" step="1" value={sortOrder} onChange={event=>setSortOrder(event.target.value)} /></label>
        {entityType==='product'&&<label className="admin-editor-check"><input type="checkbox" checked={isPrimary} onChange={event=>setIsPrimary(event.target.checked)} /> Set as primary product image</label>}
      </>}
      {preview&&<img src={preview} alt={altText||'Selected image preview'} style={{maxWidth:'100%',maxHeight:240,objectFit:'contain'}} />}
      {assetId&&<p role="status">Media asset ID: <code>{assetId}</code></p>}
      {error&&<p role="alert" className="admin-editor-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <div className="admin-editor-actions"><button className="admin-editor-save" disabled={busy||!file}>{busy?'Uploading…':'Upload image'}</button></div>
    </form></section>
}
