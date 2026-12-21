import { useEffect,useState } from 'react'
import { request,apiUrl } from '../../services/api'

function PreviewProducts({config,token}) {
  const [page,setPage]=useState(1)
  const [result,setResult]=useState(null)
  useEffect(()=>{
    const controller=new AbortController()
    request('/admin/catalogue/preview',{token,data:{config,page},signal:controller.signal})
      .then(data=>{if(!controller.signal.aborted)setResult(data)})
      .catch(()=>{if(!controller.signal.aborted)setResult({error:true})})
    return ()=>controller.abort()
  },[config,page,token])
  if(!result)return <p role="status">Checking the draft product order…</p>
  if(result.error)return <p role="alert">Check the draft fields and try the preview again.</p>
  if(!result.total)return <p>No products would be shown with these settings.</p>
  return <><p>{result.total} published products in this preview</p>
    <ol start={8*(page-1)+1}>{result.items.map(item=><li key={item.id}>
      <strong>{item.name}</strong> · {item.brand.name} · {item.category.name}
      {item.sizes?.length>0 && ' · '+item.sizes.join(', ')}
      {item.priceInr!=null && ' · INR '+item.priceInr}
    </li>)}</ol>
    {result.total>8&&<div className="admin-editor-actions">
      <button className="admin-editor-cancel" disabled={page===1} onClick={()=>{setPage(page-1);setResult(null)}}>Previous preview page</button>
      <button className="admin-editor-cancel" disabled={page*8>=result.total} onClick={()=>{setPage(page+1);setResult(null)}}>Next preview page</button>
    </div>}
  </>
}

export default function CatalogueManager({token}) {
  const [previewOpen,setPreviewOpen]=useState(false)
  const [saved,setSaved]=useState(null),[config,setConfig]=useState(null),[products,setProducts]=useState([]),[query,setQuery]=useState(''),[page,setPage]=useState(1),[total,setTotal]=useState(0)
  const [options,setOptions]=useState({brands:[],categories:[]}),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[cover,setCover]=useState('')
  useEffect(()=>{const controller=new AbortController();Promise.all([request('/admin/catalogue/config',{token,signal:controller.signal}),request('/admin/products/options',{token,signal:controller.signal})]).then(([value,choices])=>{setSaved(value);setConfig(value.draft);setOptions(choices)}).catch(problem=>{if(!controller.signal.aborted)setError(problem.message)});return()=>controller.abort()},[token])
  useEffect(()=>{const controller=new AbortController();request('/admin/products',{token,signal:controller.signal,query:{status:'published',q:query,page,pageSize:100}}).then(data=>{setProducts(data.items);setTotal(data.total)}).catch(problem=>{if(!controller.signal.aborted)setError(problem.message)});return()=>controller.abort()},[token,query,page])
  useEffect(()=>{
    if(!config?.coverAssetId){setCover('');return}
    const controller=new AbortController();let url=''
    fetch(apiUrl(`/admin/media/${config.coverAssetId}/preview`),{headers:{Authorization:'Bearer '+token},signal:controller.signal}).then(response=>{if(!response.ok)throw new Error('Cover preview unavailable');return response.blob()}).then(blob=>{url=URL.createObjectURL(blob);setCover(url)}).catch(()=>{if(!controller.signal.aborted)setCover('')})
    return()=>{controller.abort();if(url)URL.revokeObjectURL(url)}
  },[config?.coverAssetId,token])
  function change(key,value){setConfig(current=>({...current,[key]:value}));setNotice('')}
  function toggle(id,key){
    const value=String(id),other=key==='productIds'?'excludedIds':'productIds'
    if(config[key].includes(value))change(key,config[key].filter(item=>item!==value))
    else {
      change(other,config[other].filter(item=>item!==value))
      change(key,[...config[key],value])
    }
  }
  async function save(action){setBusy(true);setError('');setConfirm(false);try{const value=await request('/admin/catalogue/config',{token,data:{config,expectedVersion:saved.version,action}});setSaved(value);setConfig(value.draft);setNotice(action==='publish'?'Catalogue published.':action==='unpublish'?'Catalogue unpublished.':'Catalogue draft saved.')}catch(problem){setError(problem.message)}finally{setBusy(false)}}
  if(!config)return <section className="admin-panel"><h1>Digital Catalogue</h1><p role={error?'alert':'status'}>{error||'Loading catalogue settings…'}</p></section>
  return <><div className="admin-page-heading"><div><p className="admin-eyebrow">Catalogue publishing</p><h1>Digital Catalogue</h1><p>Draft edits become public only after explicit publication.</p></div></div><section className="admin-panel admin-editor-panel catalogue-admin-panel">
    <div className="admin-editor-form">
      <label className="admin-editor-field">Catalogue title<input value={config.title} maxLength={100} onChange={event=>change('title',event.target.value)}/></label>
      <label className="admin-editor-field">Subtitle<input value={config.subtitle} maxLength={300} onChange={event=>change('subtitle',event.target.value)}/></label>
      <label className="admin-editor-field">Cover media asset ID<input type="number" min="1" value={config.coverAssetId||''} onChange={event=>change('coverAssetId',event.target.value||null)}/><small>Upload an image in Media library, then enter its asset ID.</small></label>
      <label className="admin-editor-field">Product inclusion<select value={config.mode} onChange={event=>change('mode',event.target.value)}><option value="all">All published products, except exclusions</option><option value="selected">Only selected published products</option></select></label>
      <label className="admin-editor-check"><input type="checkbox" checked={config.enabled} onChange={event=>change('enabled',event.target.checked)}/>Enable public catalogue</label>
    </div>
    <h2>Products and display order</h2><p>Selected IDs also define the preferred order. Other published products follow when “All” is selected.</p>
    <label className="admin-editor-field">Find published products<input type="search" value={query} onChange={event=>{setQuery(event.target.value);setPage(1)}}/></label>
    <div className="admin-table-scroll"><table className="admin-table"><thead><tr><th>Product</th><th>Select / prioritize</th><th>Exclude</th></tr></thead><tbody>{products.map(product=><tr key={product.id}><td>{product.name} (ID {product.id})</td><td><input type="checkbox" aria-label={`Include ${product.name}`} checked={config.productIds.includes(String(product.id))} onChange={()=>toggle(product.id,'productIds')}/></td><td><input type="checkbox" aria-label={`Exclude ${product.name}`} checked={config.excludedIds.includes(String(product.id))} onChange={()=>toggle(product.id,'excludedIds')}/></td></tr>)}</tbody></table></div>
    {!products.length&&<p>No published products match this view. Add and publish real products in Products first.</p>}
    <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={page===1} onClick={()=>setPage(page-1)}>Previous products</button><span>{page} / {Math.max(1,Math.ceil(total/100))}</span><button type="button" className="admin-editor-cancel" disabled={page*100>=total} onClick={()=>setPage(page+1)}>Next products</button></div>
    <ol className="catalogue-admin-selection">{config.productIds.map((id,index)=><li key={id}>Product {id} <button type="button" className="admin-editor-cancel" aria-label={`Move product ${id} up`} disabled={!index} onClick={()=>{const next=[...config.productIds];[next[index-1],next[index]]=[next[index],next[index-1]];change('productIds',next)}}>Move up</button> <button type="button" className="admin-editor-cancel" onClick={()=>toggle(id,'productIds')}>Remove selection</button></li>)}</ol>
    <h2>Catalogue sections</h2><p>Sections appear in this order. Use an optional brand or category filter.</p>
    {config.sections.map((section,index)=><fieldset className="admin-editor-form catalogue-admin-section" key={index}><legend>Section {index+1}</legend><label className="admin-editor-field">Section title<input value={section.title} maxLength={100} onChange={event=>change('sections',config.sections.map((item,i)=>i===index?{...item,title:event.target.value}:item))}/></label>{[['brandSlug','Brand',options.brands],['categorySlug','Category',options.categories]].map(([key,label,items])=><label className="admin-editor-field" key={key}>{label}<select value={section[key]||''} onChange={event=>{const next={...section};if(event.target.value)next[key]=event.target.value;else delete next[key];change('sections',config.sections.map((item,i)=>i===index?next:item))}}><option value="">All</option>{items.map(item=><option value={item.slug} key={item.slug}>{item.name}</option>)}</select></label>)}<div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={!index} onClick={()=>{const next=[...config.sections];[next[index-1],next[index]]=[next[index],next[index-1]];change('sections',next)}}>Move section up</button><button type="button" className="admin-editor-cancel" onClick={()=>change('sections',config.sections.filter((_,i)=>i!==index))}>Remove section</button></div></fieldset>)}
    <button type="button" className="admin-editor-cancel" disabled={config.sections.length>=24} onClick={()=>change('sections',[...config.sections,{title:'New section'}])}>Add catalogue section</button>
    <details className="catalogue-admin-preview" onToggle={event=>setPreviewOpen(event.currentTarget.open)}>
      <summary>Preview catalogue draft</summary>
      {cover&&<img src={cover} alt="Private catalogue cover preview" style={{maxWidth:'100%',maxHeight:240,objectFit:'contain'}}/>}
      {config.coverAssetId&&!cover&&<p>Cover preview unavailable. Check the image ID in Media library.</p>}
      <h2>{config.title}</h2><p>{config.subtitle}</p>
      <p>{config.enabled?'Enabled':'Disabled'} · {config.mode==='all'?'All published products':'Selected products only'} · {config.productIds.length} ordered selections · {config.excludedIds.length} exclusions</p>
      <ol>{config.sections.map((section,index)=><li key={index}>{[section.title,section.brandSlug,section.categorySlug].filter(Boolean).join(' · ')}</li>)}</ol>
      {previewOpen&&<PreviewProducts key={JSON.stringify(config)} config={config} token={token}/>}
      <p>Draft products remain private regardless of inclusion.</p>
    </details>
    {error&&<p role="alert" className="admin-editor-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={busy} onClick={()=>save('draft')}>Save catalogue draft</button><button type="button" className="admin-editor-save" disabled={busy} onClick={()=>setConfirm(true)}>Publish catalogue</button><button type="button" className="admin-editor-cancel" disabled={busy} onClick={()=>save('unpublish')}>Unpublish catalogue</button></div>
    {confirm&&<section role="dialog" aria-modal="true" aria-label="Confirm catalogue publication" className="admin-panel"><p>Publish this catalogue configuration to the public website?</p><div className="admin-editor-actions"><button type="button" onClick={()=>setConfirm(false)}>Review draft</button><button type="button" disabled={busy} onClick={()=>save('publish')}>Confirm catalogue publication</button></div></section>}
  </section></>
}
