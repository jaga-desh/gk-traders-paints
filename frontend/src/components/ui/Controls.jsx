import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'

function Action({ variant, to, href, disabled, type = 'button', className = '', ...props }) {
  const style = 'pill ' + variant + ' ' + className
  if (!disabled && to) return <Link to={to} className={style} {...props} />
  if (!disabled && href) return <a href={href} className={style} {...props} />
  return <button type={type} disabled={disabled} className={style} {...props} />
}

export const PrimaryButton = props => <Action variant="primary" {...props} />
export const SecondaryButton = props => <Action variant="dark" {...props} />
export const OutlineButton = props => <Action variant="outlined" {...props} />
export const IconButton = ({ label, ...props }) => <Action variant="icon-btn" aria-label={label} {...props} />

function Field({ as: Control, label, error, hint, id, ...props }) {
  const auto = useId()
  const fieldId = id || auto
  const check = props.type === 'checkbox'
  const control = <Control {...props} id={fieldId} aria-invalid={error ? true : undefined}
    aria-describedby={error || hint ? fieldId + '-help' : undefined} />
  return (
    <div className={check ? 'field check' : 'field'}>
      {check && control}
      <label htmlFor={fieldId}>{label}</label>
      {!check && control}
      {(error || hint) && <small id={fieldId + '-help'} role={error ? 'alert' : undefined}>{error || hint}</small>}
    </div>
  )
}
export const Input = props => <Field as="input" {...props} />
export const Checkbox = props => <Field as="input" {...props} type="checkbox" />
export const Textarea = props => <Field as="textarea" rows={4} {...props} />
export const Select = props => <Field as="select" {...props} />

export function Pagination({ page, pages, onChange }) {
  if (pages < 2) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <IconButton label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft /></IconButton>
      <span aria-live="polite">Page {page} of {pages}</span>
      <IconButton label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight /></IconButton>
    </nav>
  )
}

export function Accordion({ title, children, initialOpen = false }) {
  const [open, setOpen] = useState(initialOpen)
  const id = useId()
  return (
    <div className="accordion">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {title}<ChevronDown size={17} aria-hidden="true" />
      </button>
      <div hidden={!open} id={id}>{children}</div>
    </div>
  )
}

export function Tabs({ label, items }) {
  const [index, setIndex] = useState(0)
  const id = useId()
  const tabs = useRef([])
  const selected = Math.min(index, items.length - 1)
  function keys(event, position) {
    const next = { ArrowRight: (position + 1) % items.length, ArrowLeft: (position + items.length - 1) % items.length,
      Home: 0, End: items.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setIndex(next)
    tabs.current[next].focus()
  }
  return (
    <div className="tabs">
      <div role="tablist" aria-label={label}>
        {items.map(({ label: name }, i) => <button key={name} type="button" role="tab" id={id + '-tab' + i}
          aria-selected={selected === i} tabIndex={selected === i ? 0 : -1} aria-controls={id + '-panel' + i}
          ref={node => { tabs.current[i] = node }} onKeyDown={event => keys(event, i)} onClick={() => setIndex(i)}>{name}</button>)}
      </div>
      {items.map(({ label: name, content }, i) => <div key={name} hidden={selected !== i} role="tabpanel"
        tabIndex={0} id={id + '-panel' + i} aria-labelledby={id + '-tab' + i}>{content}</div>)}
    </div>
  )
}
