import { useEffect, useState } from 'react'
import { request } from '../../services/api'

export default function InventoryEditor({record,token,onSaved,onCancel}) {
  const [mode,setMode]=useState(record.stock_quantity===null?'set':'increase')
  const [quantity,setQuantity]=useState('')
  const [threshold,setThreshold]=useState(record.low_stock_threshold??'')
  const [reason,setReason]=useState('')
  const [history,setHistory]=useState([])
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    const abort=new AbortController()
    request(`/admin/inventory/${record.item_type}/${record.id}/history`,{token,signal:abort.signal}).then(setHistory).catch(problem=>{if(!abort.signal.aborted)setError(problem.message)})
    return ()=>abort.abort()
  },[record.id,record.item_type,token])
  async function save(event){
    event.preventDefault();if(busy)return;setBusy(true);setError('')
    try{
      await request('/admin/inventory/adjust',{token,data:{itemType:record.item_type,itemId:Number(record.id),mode,quantity,lowStockThreshold:threshold===''?null:String(threshold),reason}})
      onSaved()
    }catch(problem){setError(problem.message)}finally{setBusy(false)}
  }
  return <section className="admin-panel admin-editor-panel">
    <h2>Adjust inventory: {record.name}</h2>
    <p>Current quantity: {record.stock_quantity===null?'Unknown — enter a verified opening quantity':record.stock_quantity}</p>
    <form className="admin-editor-form" onSubmit={save}>
      <label className="admin-editor-field">Adjustment<select value={mode} onChange={event=>setMode(event.target.value)}><option value="set">Set verified quantity</option>{record.stock_quantity!==null&&<><option value="increase">Increase</option><option value="decrease">Decrease</option></>}</select></label>
      <label className="admin-editor-field">Quantity *<input required type="number" min="0" max="999999999.999" step="0.001" value={quantity} onChange={event=>setQuantity(event.target.value)} /></label>
      <label className="admin-editor-field">Low stock threshold<input type="number" min="0" step="0.001" value={threshold} onChange={event=>setThreshold(event.target.value)} /></label>
      <label className="admin-editor-field wide">Adjustment reason *<textarea required minLength={3} maxLength={240} value={reason} onChange={event=>setReason(event.target.value)} /></label>
      {error&&<p role="alert" className="admin-editor-error">{error}</p>}
      <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={busy} onClick={onCancel}>Cancel</button><button className="admin-editor-save" disabled={busy}>{busy?'Saving…':'Confirm adjustment'}</button></div>
    </form>
    <h3>Adjustment history</h3>
    {!history.length?<p>No recorded adjustments.</p>:<ol>{history.map(item=><li key={item.id}>{item.previous_quantity??'Unknown'} → {item.new_quantity} · {item.reason} · {item.changed_by} · {new Date(item.created_at).toLocaleString('en-IN')}</li>)}</ol>}
  </section>
}
