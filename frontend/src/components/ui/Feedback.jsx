import { useLayoutEffect, useId, useRef, useState } from 'react'
import { X, SearchX, AlertCircle } from 'lucide-react'
import { IconButton } from './Controls'

export function Modal({ label, children, open, onClose, className = '' }) {
  const ref = useRef(null)
  const [retained, setRetained] = useState(false)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!open) {
      const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250
      const timer = window.setTimeout(() => setRetained(false), delay)
      return () => window.clearTimeout(timer)
    }
    const previous = document.activeElement
    setRetained(true)
    dialog.showModal()
    dialog.querySelector('[data-initial-focus]')?.focus()
    return () => {
      dialog.close()
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [open])

  return (
    <dialog className={'modal ' + className} ref={ref} aria-label={label} inert={!open}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }
      }}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="modal-inner">{(open || retained) && children}</div>
    </dialog>
  )
}

export function Toast({ children, tone = 'success', onDismiss }) {
  return (
    <div className={'notice ' + tone} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
      {onDismiss && <IconButton label="Dismiss message" onClick={onDismiss}><X size={18} /></IconButton>}
    </div>
  )
}
export function Badge({ children, tone = 'neutral' }) {
  return <span className={'badge ' + tone}>{children}</span>
}
export function LoadingSkeleton({ label = 'Loading' }) {
  return <div role="status" className="skeleton"><span className="sr-only">{label}</span></div>
}
export function EmptyState({ children }) {
  return <div className="empty" role="status"><SearchX size={26} aria-hidden="true" />{children}</div>
}
export function ErrorState({ children, onRetry }) {
  return <div className="notice error" role="alert"><AlertCircle size={18} aria-hidden="true" />{children}
    {onRetry && <button type="button" onClick={onRetry}>Retry</button>}</div>
}
export function Tooltip({ label, children }) {
  const id = useId()
  const [shown, setShown] = useState(false)
  return <span className="tip-wrap" onMouseEnter={() => setShown(true)} onMouseLeave={() => setShown(false)}
    onFocus={() => setShown(true)} onBlur={() => setShown(false)}
    onKeyDown={event => { if (event.key === 'Escape') setShown(false) }}>
    <button type="button" aria-label={label} aria-describedby={shown ? id : undefined}
      onClick={() => setShown(true)}>{children}</button>
    {shown && <span id={id} role="tooltip">{label}</span>}
  </span>
}
