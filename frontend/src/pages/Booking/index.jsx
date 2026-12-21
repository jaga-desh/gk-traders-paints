import { useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardCheck, Clock3 } from 'lucide-react'
import Placeholder from '../../components/common/Placeholder'
import { useBusiness } from '../../context/Business'
import { WhatsApp } from '../../components/layout/Contacts'
import { request } from '../../services/api'
import { bookingOverlaps,minimumBookingTime } from '../../utils/booking'
import '../../styles/booking-loyalty.css'

const localDateTime = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}T${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`
export default function Booking() {
  const { business } = useBusiness()
  const [form,setForm]=useState({name:'',phone:'',email:'',serviceType:'Paint consultation',scheduledAt:'',durationMinutes:60,note:''})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [availability,setAvailability]=useState({state:'idle',rows:[]})
  const [booking,setBooking]=useState(null)
  const requestKey=useRef(crypto.randomUUID())
  const slotDate=useMemo(()=>form.scheduledAt?new Date(form.scheduledAt):null,[form.scheduledAt])

  useEffect(()=>{
    if(!slotDate||Number.isNaN(slotDate.valueOf())){setAvailability({state:'idle',rows:[]});return}
    const from=new Date(slotDate);from.setHours(0,0,0,0)
    const to=new Date(from);to.setDate(to.getDate()+1)
    const controller=new AbortController()
    setAvailability({state:'loading',rows:[]})
    request('/bookings/availability',{query:{from:from.toISOString(),to:to.toISOString()},signal:controller.signal})
      .then(rows=>{if(!controller.signal.aborted)setAvailability({state:'ready',rows})})
      .catch(problem=>{if(!controller.signal.aborted)setAvailability({state:'error',rows:[],message:problem.status===503?'Appointment scheduling is not configured yet. Please contact the store.':problem.message})})
    return ()=>controller.abort()
  },[slotDate])

  const conflict=slotDate&&availability.state==='ready'&&availability.rows.some(row=>bookingOverlaps(slotDate,Number(form.durationMinutes),row))
  const minimum=minimumBookingTime()
  const maximum=localDateTime(new Date(Date.now()+180*86400000))
  async function submit(event){
    event.preventDefault();setError('');setBooking(null)
    if(!form.scheduledAt){setError('Choose an appointment date and time.');return}
    if(availability.state!=='ready'){setError(availability.message||'Checking the selected appointment time. Please wait and try again.');return}
    if(conflict){setError('That time overlaps an existing appointment. Choose another time.');return}
    setBusy(true)
    try{
      const result=await request('/bookings',{data:{...form,durationMinutes:Number(form.durationMinutes),scheduledAt:new Date(form.scheduledAt).toISOString(),requestKey:requestKey.current}})
      setBooking(result)
      requestKey.current=crypto.randomUUID()
      setForm(current=>({...current,name:'',phone:'',email:'',note:''}))
    }catch(problem){setError(problem.status===409?'That appointment time was just taken. Choose a different time.':problem.status===503?'Appointment scheduling is not configured yet. Please contact the store.':problem.message)}
    finally{setBusy(false)}
  }

  return <Placeholder title="Painter Booking" badge="Appointments">
    <div className="booking-page">
      <p>Request a paint consultation or painter appointment. The store will confirm the appointment after reviewing your request.</p>
      <form className="booking-form" onSubmit={submit}>
        <label>Full name<input required minLength="2" maxLength="160" autoComplete="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>Phone number<input required inputMode="tel" autoComplete="tel" minLength="7" maxLength="32" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>Email (optional)<input type="email" autoComplete="email" maxLength="254" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label>Appointment type<select value={form.serviceType} onChange={e=>setForm({...form,serviceType:e.target.value})}><option>Paint consultation</option><option>Colour consultation</option><option>Painter appointment</option><option>Site visit</option><option>Other</option></select></label>
        <label>Preferred date and time<input type="datetime-local" required step="1800" min={minimum} max={maximum} value={form.scheduledAt} onChange={e=>setForm({...form,scheduledAt:e.target.value})}/></label>
        <label>Appointment length<select value={form.durationMinutes} onChange={e=>setForm({...form,durationMinutes:e.target.value})}>{[30,60,90,120].map(value=><option value={value} key={value}>{value} minutes</option>)}</select></label>
        <label className="booking-wide">Project notes (optional)<textarea rows="3" maxLength="1000" value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label>
        {availability.state==='loading'&&<p className="booking-status" role="status">Checking appointments for this date…</p>}
        {availability.state==='ready'&&slotDate&&<p className={'booking-status '+(conflict?'is-busy':'is-free')} role="status"><Clock3 size={17}/>{conflict?'This time overlaps another request. Choose a different time.':'No appointment overlap found for this time. Requests are confirmed by the store.'}</p>}
        {availability.state==='error'&&<p className="booking-status is-error" role="alert">{availability.message}</p>}
        {error&&<p className="booking-status is-error" role="alert">{error}</p>}
        {booking&&<div className="booking-confirmation" role="status"><ClipboardCheck size={21}/><div><strong>Request received</strong><p>Reference {booking.reference}. Status: {booking.status}. Keep this reference for your follow-up.</p></div></div>}
        <button className="pill primary" disabled={busy||availability.state==='loading'||availability.state==='error'}>{busy?'Submitting…':'Request appointment'}</button>
      </form>
      {business.whatsappEnabled!==false&&<div className="booking-contact"><span>Prefer to discuss it first?</span><WhatsApp number={business.whatsapp} message={business.whatsappGeneralMessage}/></div>}
    </div>
  </Placeholder>
}
