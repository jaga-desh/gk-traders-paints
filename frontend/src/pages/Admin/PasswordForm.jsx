import { useState } from 'react'
import { request } from '../../services/api'

export default function PasswordForm({token,onSession}) {
  const [currentPassword,setCurrentPassword]=useState('')
  const [newPassword,setNewPassword]=useState('')
  const [confirmation,setConfirmation]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function submit(event){
    event.preventDefault();if(busy)return
    if(newPassword!==confirmation){setError('The new passwords do not match.');return}
    if(new TextEncoder().encode(newPassword).length>72){setError('Use a password no longer than 72 bytes.');return}
    setBusy(true);setError('')
    try{await request('/admin/profile/password',{token,data:{currentPassword,newPassword}});onSession(null)}
    catch(problem){if(problem.status===401)onSession(null);else setError(problem.message)}
    finally{setBusy(false)}
  }
  return <section className="admin-panel admin-editor-panel"><h2>Change password</h2><p>Changing your password signs out all existing sessions. Sign in again with the new password.</p>
    <form className="admin-editor-form" onSubmit={submit}>
      <label className="admin-editor-field">Current password<input autoComplete="current-password" type="password" required value={currentPassword} onChange={event=>setCurrentPassword(event.target.value)} /></label>
      <label className="admin-editor-field">New password<input autoComplete="new-password" type="password" required minLength={14} value={newPassword} onChange={event=>setNewPassword(event.target.value)} /></label>
      <label className="admin-editor-field">Confirm new password<input autoComplete="new-password" type="password" required minLength={14} value={confirmation} onChange={event=>setConfirmation(event.target.value)} /></label>
      {error&&<p role="alert" className="admin-editor-error">{error}</p>}
      <div className="admin-editor-actions"><button className="admin-editor-save" disabled={busy}>{busy?'Saving…':'Change password and sign out'}</button></div>
    </form></section>
}
