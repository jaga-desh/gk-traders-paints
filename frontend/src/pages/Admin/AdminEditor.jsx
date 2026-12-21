import { useEffect, useMemo, useState } from 'react'
import { apiUrl, request } from '../../services/api'
import ProductDocuments from './ProductDocuments'
import { makeProductMessage, whatsappUrl } from '../../utils/businessContact'
import { databaseTimestampToIso, databaseTimestampToIstInput, formatDatabaseTimestampInIst, istInputToIso } from '../../utils/dateTime'

const schemas = {
  products: [
    ['name','Product name','text',true],['slug','Stable URL slug','text',true],['sku','SKU','text'],['categoryId','Category ID','number',true],['brandId','Brand ID','number',true],
    ['shortDescription','Short description','textarea'],['description','Description','textarea'],['paintType','Paint type','text'],['surfaceType','Surface type','text'],
    ['finish','Finish','text'],['coverage','Verified coverage','text'],['recommendedCoats','Recommended coats','number'],['dryingTime','Drying time','text'],
    ['applicationMethod','Application method','text'],['packaging','Packaging sizes (one per line)','list'],['priceInr','Price in INR','decimal'],
    ['featured','Featured','checkbox'],['stockTrackingEnabled','Track stock','checkbox'],['lowStockThreshold','Low stock threshold','decimal'],
    ['specifications','Specifications JSON','json'],['status','Publication status','select:productStatus']
  ],
  categories: [['name','Category name','text',true],['slug','Stable URL slug','text',true],['description','Description','textarea'],['imagePath','Image filename','text'],['sortOrder','Display order','number'],['status','Visibility','select:legacyVisibility']],
  brands: [['name','Brand name','text',true],['slug','Stable URL slug','text',true],['publicDescription','Description','textarea'],['websiteUrl','Verified website URL','text'],['logoPath','Logo filename','text'],['sortOrder','Display order','number'],['status','Visibility','select:legacyVisibility']],
  colours: [['name','Shade name','text',true],['slug','Stable URL slug','text',true],['code','Manufacturer shade code','text',true],['hexValue','HEX value','color',true],['family','Colour family','text',true],['finish','Compatible finish','text'],['brandId','Manufacturer brand ID','number',true],['productIds','Related product IDs (comma separated)','ids'],['status','Verification status','select:contentStatus']],
  palettes: [['name','Palette name','text',true],['slug','Stable URL slug','text',true],['description','Description','textarea'],['colourIds','Verified colour IDs (comma separated)','ids'],['status','Publication status','select:contentStatus']],
  offers: [['title','Offer title','text',true],['slug','Stable URL slug','text',true],['details','Terms and description','textarea',true],['offerType','Offer type','text',true],['discountType','Discount type','select:discountType',true],['discountValue','Discount value','decimal'],['couponCode','Coupon code','text'],['minimumPurchaseInr','Minimum purchase (INR)','decimal'],['maximumDiscountInr','Maximum discount (INR)','decimal'],['startsAt','Starts (India time)','datetime',true],['endsAt','Ends (India time)','datetime',true],['eligibleProductIds','Eligible product IDs (comma separated)','ids'],['eligibleCategoryIds','Eligible category IDs (comma separated)','ids'],['eligibleBrandIds','Eligible brand IDs (comma separated)','ids'],['termsConditions','Terms and conditions','textarea'],['featured','Featured','checkbox'],['status','Publication status','select:contentStatus']],
  blog: [['title','Guide title','text',true],['slug','Stable URL slug','text',true],['excerpt','Short summary','textarea'],['body','Article text (plain text)','textarea',true],['coverImage','Cover image URL or approved path','text'],['seoTitle','SEO title','text'],['seoDescription','SEO description','textarea'],['publishedAt','Publication date (India time)','datetime'],['isPublished','Publish guide','checkbox']],
  enquiries: [['status','Enquiry status','select:enquiryStatus',true],['assignedTo','Assigned staff user ID','number'],['internalNote','Add internal note (staff only)','textarea']],
  customers: [['name','Customer name','text'],['phone','Telephone','text'],['email','Email','email'],['status','Account status','select:customerStatus']],
  bookings: [['scheduledAt','Appointment date and time (IST)','datetime',true],['status','Appointment status','select:bookingStatus',true],['note','Internal update note','textarea']],
  loyalty: [['status','Membership status','select:customerStatus',true]],
  rewards: [['name','Reward name','text',true],['description','Description','textarea'],['pointsCost','Points cost','number',true],['status','Reward status','select:rewardStatus',true]],
  banners: [['heading','Banner heading','text',true],['description','Description','textarea'],['ctaLabel','Button label','text'],['ctaPath','Button URL or same-site path','url'],['mediaAssetId','Uploaded banner media asset ID','number'],['isEnabled','Publish banner','checkbox'],['sortOrder','Display order','number'],['startsAt','Start date','datetime'],['endsAt','End date','datetime']],
  users: [['username','Username (4–32 letters, numbers, dots or underscores)','text',true],['displayName','Display name','text'],['email','Contact email (optional)','email'],['role','Role','select:roles',true],['status','Account status','select:customerStatus'],['password','Temporary password (14+ characters)','password']],
  settings: [['name','Business name','text'],['tagline','Tagline','text'],['brandStatement','Brand statement','text'],['phone','Telephone','tel'],['secondaryPhone','Secondary telephone','tel'],['whatsapp','WhatsApp number','tel',true],['whatsappEnabled','Enable WhatsApp','checkbox'],['whatsappGeneralMessage','General enquiry message','textarea'],['whatsappProductMessage','Product enquiry message ({product}, {brand}, {size}, {colour})','textarea'],['calculatorWastagePercent','Calculator generic wastage default (%)','decimal'],['calculatorLabourRate','Calculator labour rate (INR per m²)','decimal'],['calculatorTaxPercent','Calculator tax rate (%)','decimal'],['calculatorDisclaimer','Calculator estimate disclaimer','textarea'],['email','Email','email'],['addressLine','Address line','text'],['locality','Address continuation','text'],['mapsUrl','Google Maps place URL','url'],['mapsEmbedUrl','Google Maps embed URL','url'],['hours','Business hours','textarea'],['timezone','Timezone','text'],['openingHours','Weekly hours JSON','json'],['specialHours','Special hours JSON','json'],['instagram','Instagram URL','url'],['facebook','Facebook URL','url'],['youtube','YouTube URL','url'],['siteUrl','Public website URL','url']]
}

const choices = {
  productStatus: [['draft','Draft'],['published','Published'],['archived','Archived']],
  legacyVisibility: [['active','Visible'],['hidden','Hidden']],
  contentStatus: [['draft','Draft'],['published','Published'],['archived','Archived']],
  discountType: [['percentage','Percentage'],['fixed','Fixed amount'],['none','No discount']],
  enquiryStatus: [['new','New'],['in_progress','In progress'],['resolved','Resolved'],['closed','Closed']],
  customerStatus: [['active','Active'],['disabled','Disabled']],
  bookingStatus:[['pending','Pending'],['confirmed','Confirmed'],['cancelled','Cancelled'],['completed','Completed']],
  rewardStatus:[['draft','Draft'],['active','Active'],['retired','Retired']],
  roles: [['store_admin','Store administrator'],['product_manager','Product manager'],['customer_support','Customer support'],['content_manager','Content manager'],['read_only','Read only'],['admin','Administrator'],['super_admin','Super administrator']]
}
const dateValue = databaseTimestampToIstInput
const formatValue = (field,value) => {
  if (field === 'packaging' || field.endsWith('Ids') || field === 'specifications' || field === 'openingHours' || field === 'specialHours') {
    if (field === 'packaging') return Array.isArray(value) ? value.join('\n') : ''
    if (field.endsWith('Ids')) return Array.isArray(value) ? value.join(', ') : ''
    if (typeof value === 'string') return value
    return value ? JSON.stringify(value,null,2) : ''
  }
  if (field === 'startsAt' || field === 'endsAt' || field === 'publishedAt' || field === 'scheduledAt') return dateValue(value)
  if (value == null) return ''
  return String(value)
}

function VariantsPanel({product,token}) {
  const [variants,setVariants]=useState(product.variants||[])
  const [editing,setEditing]=useState(null)
  const [showForm,setShowForm]=useState(false)
  const [form,setForm]=useState({finish:'',packagingQuantity:'',packagingUnit:'',variantCode:'',sku:'',sizeLabel:'',colourName:'',shadeCode:'',colourHex:'',priceInr:'',availability:'',status:'draft',stockTrackingEnabled:false,lowStockThreshold:''})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  function begin(item){
    setShowForm(true)
    setEditing(item||null)
    setForm(item?{finish:item.finish||'',packagingQuantity:item.packaging_quantity??'',packagingUnit:item.packaging_unit||'',variantCode:item.variant_code||'',sku:item.sku||'',sizeLabel:item.size_label||'',colourName:item.colour_name||'',shadeCode:item.shade_code||'',colourHex:item.colour_hex||'',priceInr:item.price_inr??'',availability:item.availability||'',status:item.status||'draft',stockTrackingEnabled:Boolean(item.stock_tracking_enabled),lowStockThreshold:item.low_stock_threshold??''}:{finish:'',packagingQuantity:'',packagingUnit:'',variantCode:'',sku:'',sizeLabel:'',colourName:'',shadeCode:'',colourHex:'',priceInr:'',availability:'',status:'draft',stockTrackingEnabled:false,lowStockThreshold:''})
    setError('')
  }
  async function submit(event){
    event.preventDefault();setBusy(true);setError('')
    const data={...form,packagingQuantity:form.packagingQuantity===''?null:String(form.packagingQuantity),priceInr:form.priceInr===''?null:String(form.priceInr),lowStockThreshold:form.lowStockThreshold===''?null:String(form.lowStockThreshold),sortOrder:editing?.sort_order||0}
    if(editing)data.expectedUpdatedAt=editing.updated_at
    try{
      const path=editing?`/admin/products/${product.id}/variants/${editing.id}/update`:`/admin/products/${product.id}/variants`
      const saved=await request(path,{token,data,method:'POST'})
      setVariants(items=>editing?items.map(item=>String(item.id)===String(saved.id)?saved:item):[...items,saved])
      setEditing(null)
      setShowForm(false)
    }catch(problem){setError(problem.status===503?'The variant was not saved. Check database readiness and permissions.':problem.message)}
    finally{setBusy(false)}
  }
  return <section className="admin-variants-panel" aria-labelledby="admin-variants-title">
    <div className="admin-variants-heading"><div><p className="admin-eyebrow">Product options</p><h3 id="admin-variants-title">Packaging and colour variants</h3></div><button type="button" className="admin-editor-cancel" onClick={()=>begin(null)}>Add variant</button></div>
    {!variants.length?<p className="admin-muted">No variants are configured for this product.</p>:<ul className="admin-variant-list">{variants.map(item=><li key={item.id}><div><b>{item.variant_code}</b><span>{[item.sku,item.size_label,item.colour_name,item.price_inr==null?'':`₹${item.price_inr}`].filter(Boolean).join(' · ')}</span><small>{item.status}</small></div><button type="button" className="admin-row-edit" onClick={()=>begin(item)}>Edit</button></li>)}</ul>}
    {showForm?<form className="admin-variant-form" onSubmit={submit}>
      <label>Variant code<input required maxLength={140} value={form.variantCode} onChange={event=>setForm({...form,variantCode:event.target.value})} /></label>
      <label>SKU<input value={form.sku} maxLength={100} onChange={event=>setForm({...form,sku:event.target.value})} /></label>
      <label>Package size<input value={form.sizeLabel} maxLength={80} onChange={event=>setForm({...form,sizeLabel:event.target.value})} /></label>
      <label>Colour name<input value={form.colourName} maxLength={140} onChange={event=>setForm({...form,colourName:event.target.value})} /></label>
      <label>Manufacturer shade code<input value={form.shadeCode} maxLength={100} onChange={event=>setForm({...form,shadeCode:event.target.value})} /></label>
      <label>Colour HEX<input value={form.colourHex} maxLength={7} placeholder="#AABBCC" onChange={event=>setForm({...form,colourHex:event.target.value})} /></label>
      <label>Price INR<input type="number" min="0" step="0.01" value={form.priceInr} onChange={event=>setForm({...form,priceInr:event.target.value})} /></label>
      <label>Finish<input value={form.finish} maxLength={100} onChange={event=>setForm({...form,finish:event.target.value})} /></label>
      <label>Packaging quantity<input type="number" min="0" max="9999999.999" step="0.001" value={form.packagingQuantity} onChange={event=>setForm({...form,packagingQuantity:event.target.value})} /></label>
      <label>Packaging unit<input value={form.packagingUnit} maxLength={24} onChange={event=>setForm({...form,packagingUnit:event.target.value})} /></label>
      <label>Availability note<input value={form.availability} maxLength={100} onChange={event=>setForm({...form,availability:event.target.value})} /></label>
      <label>Publication state<select value={form.status} onChange={event=>setForm({...form,status:event.target.value})}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
      <label>Low stock threshold<input type="number" min="0" step="0.001" value={form.lowStockThreshold} onChange={event=>setForm({...form,lowStockThreshold:event.target.value})} /></label>
      <label className="admin-editor-check"><input type="checkbox" checked={form.stockTrackingEnabled} onChange={event=>setForm({...form,stockTrackingEnabled:event.target.checked})} /> Track variant stock</label>
      {error&&<p className="admin-editor-error" role="alert">{error}</p>}
      <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" onClick={()=>{setShowForm(false);setEditing(null)}}>Cancel</button><button type="submit" className="admin-editor-save" disabled={busy}>{busy?'Saving…':'Save variant'}</button></div>
    </form>:null}
  </section>
}

export default function AdminEditor({resource,label,record,mode,onSave,onCancel,saving,error,token}) {
  const [values,setValues]=useState(()=>Object.fromEntries((schemas[resource]||[]).map(([key])=>{
    const source=resource==='settings' ? record?.[key] : record?.[key] ?? record?.[key.replace(/[A-Z]/g,char=>'_'+char.toLowerCase())]
    const defaults={status:['categories','brands','users','customers','loyalty'].includes(resource)?'active':resource==='bookings'?'pending':'draft',discountType:'none',featured:false,stockTrackingEnabled:false,isEnabled:false}
    if(['featured','stockTrackingEnabled','isPublished','isEnabled'].includes(key))return [key,source===true||source===1||source==='1']
    return [key,key==='status'&&!source ? defaults.status : formatValue(key,source ?? defaults[key] ?? '')]
  })))
  const [confirmPublish,setConfirmPublish]=useState(false)
  const [localError,setLocalError]=useState('')
  const [dirty,setDirty]=useState(false)
  const [bannerPreview,setBannerPreview]=useState('')
  const [productOptions,setProductOptions]=useState(null)
  useEffect(()=>{
    if(resource!=='products')return
    const controller=new AbortController()
    request('/admin/products/options',{token,signal:controller.signal}).then(setProductOptions).catch(()=>{if(!controller.signal.aborted)setProductOptions(null)})
    return()=>controller.abort()
  },[resource,token])
  useEffect(()=>{
    if(resource!=='banners'||!values.mediaAssetId){setBannerPreview('');return}
    const controller=new AbortController();let objectUrl=''
    fetch(apiUrl(`/admin/media/${values.mediaAssetId}/preview`),{headers:{Authorization:'Bearer '+token},signal:controller.signal})
      .then(response=>{if(!response.ok)throw new Error('Preview unavailable');return response.blob()})
      .then(blob=>{objectUrl=URL.createObjectURL(blob);setBannerPreview(objectUrl)})
      .catch(()=>{if(!controller.signal.aborted)setBannerPreview('')})
    return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl)}
  },[resource,values.mediaAssetId,token])
  useEffect(()=>{
    if(!dirty)return
    const warn=event=>{event.preventDefault();event.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  const fields=useMemo(()=>schemas[resource]||[],[resource])
  function change(key,value){setDirty(true);setValues(current=>({...current,[key]:value}))}
  function cancel(){if(!dirty||window.confirm('Discard unsaved changes?'))onCancel()}
  function serialize(){
    const data={}
    for(const [key,,type] of fields){
      const value=values[key]
      if(type==='checkbox'){data[key]=Boolean(value);continue}
      if(type==='number') {if(value!=='') data[key]=Number(value);else if(['assignedTo','recommendedCoats','mediaAssetId'].includes(key))data[key]=null;continue}
      if(type==='list'){data[key]=String(value||'').split(/\r?\n/).map(item=>item.trim()).filter(Boolean);continue}
      if(type==='ids'){data[key]=String(value||'').split(',').map(item=>item.trim()).filter(Boolean).map(item=>Number(item));continue}
      if(type==='datetime'){
        if(value){
          const iso=istInputToIso(value)
          if(!iso)throw new Error(`Enter a valid India time for ${key}.`)
          if(resource==='bookings'&&key==='scheduledAt'&&mode==='edit'){
            const originalInput=databaseTimestampToIstInput(record.scheduled_at??record.scheduledAt)
            if(!originalInput)throw new Error('The original appointment time is invalid. Close and reload this booking.')
            if(value!==originalInput)data[key]=iso
          }else data[key]=iso
        }
        continue
      }
      if(type==='json'){if(value){try{data[key]=JSON.parse(value)}catch{throw new Error(`Check the JSON in ${key}.`)}}continue}
      if(value!=='')data[key]=value
      else if(!['password','internalNote'].includes(key))data[key]=resource==='settings'?'':null
    }
    if(mode==='edit'&&resource!=='settings'){
      data.expectedUpdatedAt=databaseTimestampToIso(record.updated_at)
      if(!data.expectedUpdatedAt)throw new Error('The record version is invalid. Close and reload this record before saving.')
    }
    if(resource==='settings')return {values:data}
    return data
  }
  async function submit(event){
    event.preventDefault()
    setLocalError('')
    if((values.status==='published'&&record?.status!=='published')||(resource==='banners'&&values.isEnabled&&!record?.is_enabled)) {setConfirmPublish(true);return}
    await save()
  }
  async function save(){
    setConfirmPublish(false)
    try { await onSave(serialize()) }
    catch(problem) { setLocalError(problem.message||'The change could not be saved.') }
  }
  return <section className="admin-panel admin-editor-panel" aria-labelledby="admin-editor-title">
    <div className="admin-editor-heading"><div><p className="admin-eyebrow">Store management</p><h2 id="admin-editor-title">{mode==='create'?'Create ': 'Edit '}{label}</h2></div><button type="button" className="admin-editor-cancel" disabled={saving} onClick={cancel}>Cancel</button></div>
    <form className="admin-editor-form" onSubmit={submit} aria-busy={saving}>
      {fields.map(([key,title,type,required])=>{
        const mustFill=Boolean(required||(resource==='users'&&mode==='create'&&['username','role','password'].includes(key)))
        const id=`admin-field-${key}`
        const value=values[key]
        if(resource==='products'&&['brandId','categoryId'].includes(key)&&productOptions){
          const options=productOptions[key==='brandId'?'brands':'categories']||[]
          return <label className="admin-editor-field" key={key} htmlFor={id}><span>{title} *</span><select id={id} required value={value} onChange={event=>change(key,event.target.value)}><option value="">Choose {key==='brandId'?'brand':'category'}</option>{options.map(item=><option key={item.id} value={item.id}>{item.name} ({item.slug})</option>)}</select></label>
        }
        if(type==='checkbox')return <label className="admin-editor-check" key={key}><input id={id} type="checkbox" checked={Boolean(value)} onChange={event=>change(key,event.target.checked)} /><span>{title}</span></label>
        if(type.startsWith('select:'))return <label className="admin-editor-field" key={key} htmlFor={id}><span>{title}{mustFill?' *':''}</span><select id={id} value={value} required={mustFill} onChange={event=>change(key,event.target.value)}>{(choices[type.slice(7)]||[]).map(([option,name])=><option value={option} key={option}>{name}</option>)}</select></label>
        const inputType=type==='datetime'?'datetime-local':type==='decimal'?'number':type==='json'||type==='textarea'?'textarea':type==='list'||type==='ids'?'textarea':type==='color'?'text':type
        return <label className={'admin-editor-field'+(['textarea','json','list'].includes(type)?' wide':'')} key={key} htmlFor={id}><span>{title}{mustFill?' *':''}</span>{inputType==='textarea'?<textarea id={id} value={value} required={mustFill} rows={type==='json'?5:3} onChange={event=>change(key,event.target.value)} />:<input id={id} type={inputType} value={value} required={mustFill} min={type==='number'||type==='decimal'?'0':undefined} step={key==='priceInr'||key==='discountValue'||key==='minimumPurchaseInr'||key==='maximumDiscountInr'?'0.01':type==='decimal'?'0.001':type==='number'?'1':undefined} maxLength={type==='text'||type==='email'||type==='url'||type==='tel'?500:undefined} readOnly={key==='slug'&&mode==='edit'} onChange={event=>change(key,event.target.value)} />}</label>
      })}
      {resource==='enquiries'&&Array.isArray(record?.internalNotes)&&record.internalNotes.length>0&&<section className="admin-enquiry-notes" aria-label="Previous internal notes">
        <h3>Previous internal notes</h3>
        <ul>{record.internalNotes.map(note=><li key={note.id}><p>{note.note}</p><small>{note.author||'Staff'} · {formatDatabaseTimestampInIst(note.created_at)}</small></li>)}</ul>
      </section>}
      {resource==='settings' && <div className="admin-editor-field wide" aria-live="polite">
        <span>WhatsApp link preview</span>
        <p>General enquiry · {values.whatsappGeneralMessage || 'Use the default general enquiry message.'}</p>
        {values.whatsappEnabled && whatsappUrl(values.whatsapp,values.whatsappGeneralMessage || undefined)
          ? <a className="pill outlined" href={whatsappUrl(values.whatsapp,values.whatsappGeneralMessage || undefined)} target="_blank" rel="noopener noreferrer">Test WhatsApp link</a>
          : <small>Enable WhatsApp and enter a valid international phone number to preview the link.</small>}
        {values.whatsappEnabled && whatsappUrl(values.whatsapp, makeProductMessage({ name:'Example paint', brand:'G.K. Traders Paints' }, { size:'4 L', colour:'Ivory' }, values.whatsappProductMessage)) && <a className="pill outlined" href={whatsappUrl(values.whatsapp, makeProductMessage({ name:'Example paint', brand:'G.K. Traders Paints' }, { size:'4 L', colour:'Ivory' }, values.whatsappProductMessage))} target="_blank" rel="noopener noreferrer">Test product link</a>}
      </div>}
      {resource==='banners'&&<div className="admin-editor-field wide" aria-live="polite"><span>Banner preview</span>{bannerPreview?<img src={bannerPreview} alt="Private preview of the selected homepage banner" style={{maxWidth:'100%',maxHeight:260,objectFit:'contain'}}/>:<small>Upload an image in the Media library, then enter its media asset ID. Draft banners stay private.</small>}</div>}
      {mode==='edit'&&record?.updated_at&&<p className="admin-editor-version">Last saved {formatDatabaseTimestampInIst(record.updated_at)} IST. Concurrent edits are detected.</p>}
      {resource==='products'&&<details className="admin-editor-field wide"><summary>Preview product before publishing</summary><h3>{values.name||'Untitled product'}</h3><p>{values.description||'Description unavailable'}</p><p>Pack sizes: {values.packaging||'Not provided'}</p><p>Price: {values.priceInr?`INR ${values.priceInr}`:'Not provided'}</p><p>Coverage: {values.coverage||'Not provided'}</p><small>Preview only. Publication requires the confirmation dialog.</small></details>}
      {(localError||error)&&<p className="admin-editor-error" role="alert">{localError||error}</p>}
      <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={saving} onClick={cancel}>Cancel</button><button type="submit" className="admin-editor-save" disabled={saving}>{saving?'Saving…':mode==='create'?'Save record':'Save changes'}</button></div>
    </form>
    {confirmPublish&&<div className="admin-confirm-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="admin-publish-title" className="admin-confirm-dialog"><h3 id="admin-publish-title">Publish this {label.toLowerCase()}?</h3><p>Published information becomes visible on the public website after the database confirms the change.</p><div><button type="button" className="admin-editor-cancel" onClick={()=>setConfirmPublish(false)}>Review details</button><button type="button" className="admin-editor-save" disabled={saving} onClick={save}>Confirm publish</button></div></section></div>}
    {resource==='products'&&mode==='edit'&&<VariantsPanel product={record} token={token} />}
    {resource==='products'&&mode==='edit'&&<ProductDocuments product={record} token={token} />}
  </section>
}
