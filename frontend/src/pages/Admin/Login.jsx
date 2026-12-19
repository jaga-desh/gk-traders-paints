import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { request } from '../../services/api'
import { ErrorState } from '../../components/ui'

export default function Login({ onSession }) {
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  async function submit(event) {
    event.preventDefault()
    setPending(true)
    setMessage('')
    try {
      const credentials = Object.fromEntries(new FormData(event.currentTarget))
      const { token } = await request('/auth/login', { data: credentials })
      const { user, permissions } = await request('/admin', { token })
      onSession({ user, permissions, token })
      const target = location.state?.from?.startsWith('/admin/') && location.state.from !== '/admin/login' ? location.state.from : '/admin'
      navigate(target, { replace: true })
    } catch (error) {
      setMessage(error.status === 401 ? 'We could not verify those details. Check them and try again.'
        : error.status === 429 ? 'Too many attempts. Wait a few minutes and try again.'
          : error.status === 503 ? 'Sign-in is temporarily unavailable. Try again shortly.'
            : 'The sign-in service could not be reached. Try again.')
    } finally {
      setPending(false)
    }
  }
  return (
    <main className="admin-login-page" id="main" tabIndex={-1}>
      <div className="admin-login-brand"><Link to="/" aria-label="G.K Traders Paints storefront"><span className="admin-brand-mark">GK</span><b>G.K TRADERS <small>PAINTS</small></b></Link><Link className="admin-store-link" to="/">View storefront</Link></div>
      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-login-icon"><ShieldCheck size={23} aria-hidden="true" /></div>
        <p className="admin-eyebrow">Secure staff access</p>
        <h1 id="admin-login-title">Admin login</h1>
        <p className="admin-login-copy">Sign in with your authorized G.K Traders Paints account.</p>
        <form onSubmit={submit} aria-busy={pending}>
          <div className="admin-form-field"><label htmlFor="admin-username">Username</label><input id="admin-username" type="text" name="username" autoComplete="username" autoCapitalize="none" spellCheck="false" minLength={4} maxLength={32} pattern="[A-Za-z0-9_.]+" required /></div>
          <div className="admin-form-field"><label htmlFor="admin-password">Password</label><div className="admin-password-field"><input id="admin-password" type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password" required /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
          {message && <ErrorState>{message}</ErrorState>}
          <button className="admin-login-submit" type="submit" disabled={pending}>{pending ? <><i /> Signing in…</> : 'Sign in securely'}</button>
        </form>
        <p className="admin-login-footnote">Sessions expire after 15 minutes. Credentials are checked by the store server.</p>
      </section>
      <footer className="admin-login-footer">G.K Traders Paints <span>·</span> Authorized staff only</footer>
    </main>
  )
}
