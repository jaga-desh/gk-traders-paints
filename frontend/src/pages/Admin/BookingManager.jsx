import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Phone, RefreshCw } from 'lucide-react'
import { request } from '../../services/api'
import { normalizePhone, whatsappUrl } from '../../utils/businessContact'
import { databaseTimestampToIso, databaseTimestampToIstInput, formatDatabaseTimestampInIst, istInputToIso } from '../../utils/dateTime'

const pad = value => String(value).padStart(2, '0')
const PAGE_SIZE = 20
const monthRange = date => {
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  const from = `${year}-${pad(month + 1)}-01T00:00`
  const nextMonth = new Date(Date.UTC(year, month + 1, 1))
  const to = `${nextMonth.getUTCFullYear()}-${pad(nextMonth.getUTCMonth() + 1)}-01T00:00`
  return { from: istInputToIso(from), to: istInputToIso(to) }
}
const statusTransitions = Object.freeze({
  pending: ['pending', 'confirmed', 'cancelled'],
  confirmed: ['confirmed', 'cancelled', 'completed'],
  cancelled: ['cancelled'],
  completed: ['completed']
})
const statusLabels = { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed' }

export default function BookingManager({ token, canWrite, onSession, onSaved }) {
  const [month, setMonth] = useState(() => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit'
    }).formatToParts(new Date()).map(part => [part.type, part.value]))
    return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, 1))
  })
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState('list')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState([])
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({})
  const [history, setHistory] = useState([])
  const [historyError, setHistoryError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const range = useMemo(() => monthRange(month), [month])
  const query = useMemo(() => range, [range])
  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRows(await request('/admin/bookings/calendar', { token, query }))
    } catch (problem) {
      if (problem.status === 401) onSession(null)
      setError(problem.status === 503 ? 'Booking records are not configured in this database.' : problem.message)
    } finally {
      setLoading(false)
    }
  }, [token, query, onSession])
  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1); setSelectedIds([]) }, [month])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const pageIds = pageRows.map(row => String(row.id))
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const allSelected = pageIds.length > 0 && pageIds.every(id => selectedSet.has(id))
  const byDay = useMemo(() => rows.reduce((map, row) => {
    const utcValue = databaseTimestampToIso(row.scheduled_at)
    if (!utcValue) return map
    const key = new Date(utcValue).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    ;(map[key] ??= []).push(row)
    return map
  }, {}), [rows])

  function toggleSelection(id) {
    const value = String(id)
    setSelectedIds(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value])
  }

  function selectCurrentPage(checked) {
    setSelectedIds(checked ? pageIds : [])
  }

  async function openEdit(row) {
    setError('')
    setNotice('')
    setHistoryError('')
    try {
      const record = await request(`/admin/bookings/${row.id}`, { token })
      const scheduledAt = databaseTimestampToIstInput(record.scheduled_at)
      if (!scheduledAt) throw new Error('The appointment time is invalid. Reload the list or contact support.')
      setEditing(record)
      setForm({ scheduledAt, status: record.status, note: '' })
      setHistory([])
      try {
        setHistory(await request(`/admin/bookings/${row.id}/history`, { token }))
      } catch (problem) {
        if (problem.status === 401) onSession(null)
        else setHistoryError('Booking history could not be loaded. You can still edit the appointment.')
      }
    } catch (problem) {
      if (problem.status === 401) onSession(null)
      setError(problem.message)
    }
  }

  async function save(event) {
    event.preventDefault()
    if (!editing) return
    const scheduledAt = istInputToIso(form.scheduledAt)
    const expectedUpdatedAt = databaseTimestampToIso(editing.updated_at)
    if (!scheduledAt || !expectedUpdatedAt) {
      setError('Enter a valid appointment time and reload the record version before saving.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await request(`/admin/bookings/${editing.id}/update`, {
        token,
        method: 'POST',
        data: { scheduledAt, status: form.status, note: form.note || null, expectedUpdatedAt }
      })
      setEditing(null)
      setNotice('Appointment updated and history recorded.')
      onSaved()
      await load()
    } catch (problem) {
      if (problem.status === 401) onSession(null)
      setError(problem.status === 409
        ? 'This appointment changed or the new slot conflicts. Reload the record and try again.'
        : problem.status === 422 ? 'That status change or appointment time is not allowed. Review the form and try again.' : problem.message)
    } finally {
      setBusy(false)
    }
  }

  function requestDelete(ids) {
    setDeleteError('')
    setDeleteTarget(ids.map(String))
  }

  async function deleteSelected() {
    if (!deleteTarget?.length) return
    setBusy(true)
    setDeleteError('')
    try {
      const ids = deleteTarget
      const result = ids.length === 1
        ? await request(`/admin/bookings/${ids[0]}`, { token, method: 'DELETE' })
        : await request('/admin/bookings/bulk', { token, method: 'DELETE', data: { ids } })
      setDeleteTarget(null)
      setSelectedIds([])
      onSaved()
      await load()
      setNotice(`Deleted ${result.deleted} booking${result.deleted === 1 ? '' : 's'}.`)
    } catch (problem) {
      if (problem.status === 401) onSession(null)
      setDeleteError(problem.message || 'The selected bookings were not deleted. Refresh and try again.')
    } finally {
      setBusy(false)
    }
  }

  const monthDays = Array.from({ length: new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate() }, (_, i) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), i + 1)))

  return <section className="admin-panel booking-admin-panel" aria-labelledby="booking-admin-title">
    <div className="admin-panel-heading"><div><p className="admin-eyebrow">Appointments</p><h2 id="booking-admin-title">Booking calendar</h2></div><CalendarDays size={20} /></div>
    <div className="booking-admin-toolbar">
      <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1)))}><ChevronLeft size={18} /></button>
      <strong>{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(month)}</strong>
      <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)))}><ChevronRight size={18} /></button>
      <div className="booking-view-toggle"><button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button><button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>Calendar</button></div>
      <button type="button" onClick={load} aria-label="Refresh bookings"><RefreshCw size={16} /></button>
    </div>
    {notice && <p className="admin-save-notice" role="status">{notice}</p>}
    {error && <p className="admin-editor-error" role="alert">{error}</p>}
    {loading ? <p role="status">Loading appointments…</p> : !rows.length ? <p className="admin-empty">No bookings are recorded for this month.</p> : view === 'list' ? <>
      {canWrite && <div className="admin-record-selection-toolbar">
        <label><input type="checkbox" aria-label="Select all bookings on this page" checked={allSelected} onChange={event => selectCurrentPage(event.target.checked)} /> Select all on this page</label>
        <span>{selectedIds.length} selected</span>
        <button type="button" className="admin-delete-button" disabled={!selectedIds.length || busy} onClick={() => requestDelete(selectedIds)}>Delete selected</button>
      </div>}
      <div className="booking-admin-list">{pageRows.map(row => <article key={row.id} className="booking-admin-row">
        <div className="booking-admin-row-main">
          {canWrite && <label className="booking-select-label"><input type="checkbox" aria-label={`Select booking ${row.booking_reference}`} checked={selectedSet.has(String(row.id))} onChange={() => toggleSelection(row.id)} /></label>}
          <div className="booking-admin-details"><b>{row.customer_name}</b><span>{row.booking_reference} · {row.service_type}</span><span><Clock3 size={14} />{formatDatabaseTimestampInIst(row.scheduled_at)} IST · {row.duration_minutes} min</span><span className={'admin-status ' + (row.status === 'confirmed' ? 'good' : row.status === 'pending' ? 'pending' : 'quiet')}>{statusLabels[row.status] || row.status}</span></div>
        </div>
        <div className="booking-admin-contact">
          {normalizePhone(row.customer_phone) && <a href={'tel:+' + normalizePhone(row.customer_phone)} aria-label={'Call ' + row.customer_name}><Phone size={16} /></a>}
          {whatsappUrl(row.customer_phone, `Hello ${row.customer_name}, regarding your G.K. Traders Paints appointment ${row.booking_reference}.`) && <a href={whatsappUrl(row.customer_phone, `Hello ${row.customer_name}, regarding your G.K. Traders Paints appointment ${row.booking_reference}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {canWrite && <><button type="button" onClick={() => openEdit(row)}>Edit</button><button type="button" className="admin-delete-text" onClick={() => requestDelete([row.id])}>Delete</button></>}
        </div>
      </article>)}</div>
      {pageCount > 1 && <div className="admin-table-footer"><span>{rows.length} bookings for this month</span><div><button type="button" aria-label="Previous booking page" disabled={page <= 1} onClick={() => { setPage(value => value - 1); setSelectedIds([]) }}><ChevronLeft size={18} /></button><span>Page {page} of {pageCount}</span><button type="button" aria-label="Next booking page" disabled={page >= pageCount} onClick={() => { setPage(value => value + 1); setSelectedIds([]) }}><ChevronRight size={18} /></button></div></div>}
    </> : <div className="booking-month-grid">{monthDays.map(day => {
      const key = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`
      return <div key={key} className="booking-month-day"><strong>{day.getUTCDate()}</strong>{(byDay[key] || []).map(item => <button key={item.id} type="button" disabled={!canWrite} onClick={() => canWrite && openEdit(item)} title={`${item.customer_name}, ${statusLabels[item.status] || item.status}`}>{new Date(databaseTimestampToIso(item.scheduled_at)).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })} · {item.customer_name}</button>)}</div>
    })}</div>}

    {editing && <div className="admin-confirm-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="booking-edit-title" className="admin-confirm-dialog booking-edit-dialog">
      <h3 id="booking-edit-title">Edit {editing.booking_reference}</h3>
      <p>{editing.customer_name} · {editing.customer_phone} · {editing.service_type}</p>
      <form onSubmit={save} className="booking-admin-edit-form">
        <label>Appointment date and time (IST)<input type="datetime-local" required step="1800" value={form.scheduledAt || ''} onChange={event => setForm({ ...form, scheduledAt: event.target.value })} /></label>
        <label>Status<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>{(statusTransitions[editing.status] || [editing.status]).map(value => <option key={value} value={value}>{statusLabels[value] || value}</option>)}</select></label>
        <label>Internal note<input maxLength="1000" value={form.note || ''} onChange={event => setForm({ ...form, note: event.target.value })} /></label>
        <div className="booking-history"><b>Booking history</b>{historyError && <p role="status">{historyError}</p>}{history.length ? history.map(item => <p key={item.id}>{item.action_name.replaceAll('_', ' ')} · {item.actor} · {formatDatabaseTimestampInIst(item.created_at)} IST{item.note && ` · ${item.note}`}</p>) : !historyError && <p>No history entries.</p>}</div>
        {error && <p className="admin-editor-error" role="alert">{error}</p>}
        <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={busy} onClick={() => setEditing(null)}>Cancel</button><button className="admin-editor-save" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </section></div>}

    {deleteTarget && <div className="admin-confirm-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="booking-delete-title" className="admin-confirm-dialog">
      <h3 id="booking-delete-title">Delete {deleteTarget.length} booking{deleteTarget.length === 1 ? '' : 's'}?</h3>
      <p>This permanently deletes the selected booking records and their booking history. This cannot be undone.</p>
      {deleteError && <p className="admin-editor-error" role="alert">{deleteError}</p>}
      <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={busy} onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="admin-delete-confirm" disabled={busy} onClick={deleteSelected}>{busy ? 'Deleting…' : `Delete ${deleteTarget.length} booking${deleteTarget.length === 1 ? '' : 's'}`}</button></div>
    </section></div>}
  </section>
}
