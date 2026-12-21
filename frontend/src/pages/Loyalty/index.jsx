import { useEffect, useState } from 'react'
import { Gem, ShieldCheck } from 'lucide-react'
import Placeholder from '../../components/common/Placeholder'
import { request } from '../../services/api'
import '../../styles/booking-loyalty.css'

export default function Loyalty(){
  const [rewards,setRewards]=useState([])
  const [catalogState,setCatalogState]=useState('loading')
  const [form,setForm]=useState({name:'',phone:'',email:''})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [membership,setMembership]=useState(null)
  useEffect(()=>{
    const controller=new AbortController()
    request('/loyalty',{signal:controller.signal}).then(data=>{if(!controller.signal.aborted){setRewards(data.rewards||[]);setCatalogState(data.enrollmentAvailable?'ready':'unavailable')}})
      .catch(problem=>{if(!controller.signal.aborted){setCatalogState(problem.status===503?'unavailable':'error')}})
    return ()=>controller.abort()
  },[])
  async function submit(event){
    event.preventDefault();setError('');setMembership(null);setBusy(true)
    try{
      const result=await request('/loyalty/members',{data:form})
      setMembership(result);setForm({name:'',phone:'',email:''})
    }catch(problem){setError(problem.status===409?'A membership is already registered for this phone number. Please contact the store if you need help.':problem.status===503?'Loyalty registration is not configured yet. Please contact the store.':problem.message)}
    finally{setBusy(false)}
  }
  return <Placeholder title="Loyalty Rewards" badge="Customer rewards">
    <div className="loyalty-page">
      <p>Join the G.K. Traders Paints rewards programme. Membership starts with zero points; points are added only after a purchase is verified.</p>
      {catalogState==='ready'&&<form className="booking-form loyalty-form" onSubmit={submit}>
        <label>Full name<input required minLength="2" maxLength="160" autoComplete="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label>Phone number<input required inputMode="tel" autoComplete="tel" minLength="7" maxLength="32" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>Email (optional)<input type="email" autoComplete="email" maxLength="254" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        {error&&<p className="booking-status is-error" role="alert">{error}</p>}
        {membership&&<div className="booking-confirmation" role="status"><Gem size={21}/><div><strong>Membership created</strong><p>Your membership code is <b>{membership.membershipCode}</b>. Keep it private. Starting balance: {membership.pointsBalance} points.</p></div></div>}
        <button className="pill primary" disabled={busy}>{busy?'Joining…':'Join rewards'}</button>
      </form>}
      <div className="loyalty-policy"><ShieldCheck size={18}/><p>Rewards and points depend on verified purchases. Manual adjustments are recorded by authorized store staff.</p></div>
      <section className="loyalty-rewards"><h2>Available rewards</h2>
        {catalogState==='loading'&&<p role="status">Loading rewards…</p>}
        {catalogState==='unavailable'&&<p role="status">Loyalty registration and rewards are not configured yet. Please contact the store.</p>}
        {catalogState==='error'&&<p role="alert">Rewards could not be loaded. Please try again later.</p>}
        {catalogState==='ready'&&!rewards.length&&<p>No rewards are currently published.</p>}
        {!!rewards.length&&<ul>{rewards.map(reward=><li key={reward.id}><Gem size={18}/><span><b>{reward.name}</b>{reward.description&&<small>{reward.description}</small>}</span><strong>{Number(reward.pointsCost).toLocaleString('en-IN')} points</strong></li>)}</ul>}
      </section>
    </div>
  </Placeholder>
}
