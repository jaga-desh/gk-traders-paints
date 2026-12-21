import { useState } from 'react'
import { Download } from 'lucide-react'
import { apiUrl } from '../../services/api'

export default function EnquiryExport({token,status,filters,onChange,onSession}){
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('')
  async function download(){setBusy(true);setError('');setNotice('');try{
    const query=new URLSearchParams({...(status?{status}:{}),...(filters.from?{from:filters.from}:{}),...(filters.to?{to:filters.to}:{}),...(filters.type?{type:filters.type}:{})})
    const response=await fetch(apiUrl('/admin/enquiries/export.csv?'+query),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(20000)})
    if(response.status===401){onSession(null);throw new Error('Your session expired. Sign in again to export enquiries.')}
    if(!response.ok){const payload=await response.json().catch(()=>null);throw new Error(payload?.error?.message||'The enquiry export could not be created.')}
    const blob=await response.blob();const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download='gk-traders-enquiries.csv';anchor.click();URL.revokeObjectURL(url);setNotice('Authorized enquiry export downloaded and recorded in the audit log.')
  }catch(problem){setError(problem.message)}finally{setBusy(false)}}
  return <div className="enquiry-export-controls" aria-label="Enquiry export filters">
    <label>From date<input type="date" value={filters.from} onChange={event=>onChange({...filters,from:event.target.value})}/></label>
    <label>To date<input type="date" value={filters.to} onChange={event=>onChange({...filters,to:event.target.value})}/></label>
    <label>Enquiry type<select aria-label="Enquiry type" value={filters.type} onChange={event=>onChange({...filters,type:event.target.value})}><option value="">All types</option>{['general','product','quotation','colour','offer','calculator','waterproofing','bulk','painter','other'].map(value=><option key={value}>{value}</option>)}</select></label>
    <button type="button" disabled={busy} onClick={download}><Download size={16}/>{busy?'Preparing…':'Export CSV'}</button>
    {error&&<span className="enquiry-export-message is-error" role="alert">{error}</span>}{notice&&<span className="enquiry-export-message" role="status">{notice}</span>}
  </div>
}
