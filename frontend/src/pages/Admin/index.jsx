import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, Archive, BarChart3, BookOpen, Boxes, Building2, CalendarDays, ChevronLeft, ChevronRight, CircleHelp,
  ClipboardList, FileImage, Gem, LayoutDashboard, LogOut, Menu, Package, Palette, Pencil, Plus, Search,
  Settings, ShieldCheck, Store, Tag, Users, X
} from 'lucide-react'
import { request } from '../../services/api'
import { formatDatabaseTimestampInIst } from '../../utils/dateTime'
import { ErrorState, LoadingSkeleton } from '../../components/ui'
import AdminEditor from './AdminEditor'
import InventoryEditor from './InventoryEditor'
import PasswordForm from './PasswordForm'
import MediaUpload from './MediaUpload'
import BookingManager from './BookingManager'
import LoyaltyManager from './LoyaltyManager'
import EnquiryExport from './EnquiryExport'
import BulkProductImport from './BulkProductImport'
import CatalogueManager from './CatalogueManager'

const sections = [
  { path: '/admin', label: 'Overview', permission: 'dashboard:read', icon: LayoutDashboard },
  { path: '/admin/products', label: 'Products', resource: 'products', permission: 'catalog:read', writePermission:'products:write', icon: Package },
  { path: '/admin/catalogue', label: 'Digital Catalogue', resource: 'catalogue', permission:'settings:write', icon:BookOpen },
  { path: '/admin/categories', label: 'Categories', resource: 'categories', permission: 'catalog:read', writePermission:'categories:write', icon: Boxes },
  { path: '/admin/brands', label: 'Brands', resource: 'brands', permission: 'catalog:read', writePermission:'brands:write', icon: Building2 },
  { path: '/admin/colours', label: 'Colours', resource: 'colours', permission: 'catalog:read', writePermission:'colours:write', icon: Palette },
  { path: '/admin/palettes', label: 'Palettes', resource: 'palettes', permission: 'catalog:read', writePermission:'palettes:write', icon: Gem },
  { path: '/admin/offers', label: 'Offers', resource: 'offers', permission: 'catalog:read', writePermission:'offers:write', icon: Tag },
  { path: '/admin/blog', label: 'Blog guides', resource: 'blog', permission: 'catalog:read', writePermission:'blog:write', icon: BookOpen },
  { path: '/admin/enquiries', label: 'Enquiries', resource: 'enquiries', permission: 'enquiries:read', writePermission:'enquiries:write', icon: ClipboardList },
  { path: '/admin/bookings', label: 'Bookings', resource: 'bookings', permission: 'bookings:read', writePermission:'bookings:write', icon: CalendarDays },
  { path: '/admin/loyalty', label: 'Loyalty members', resource: 'loyalty', permission: 'loyalty:read', writePermission:'loyalty:write', icon: Gem },
  { path: '/admin/rewards', label: 'Rewards', resource: 'rewards', permission: 'loyalty:read', writePermission:'loyalty:write', icon: Gem },
  { path: '/admin/loyalty_transactions', label: 'Points history', resource: 'loyalty_transactions', permission: 'loyalty:read', icon: Activity },
  { path: '/admin/banners', label: 'Homepage banners', resource: 'banners', permission: 'banners:write', writePermission:'banners:write', icon: FileImage },
  { path: '/admin/customers', label: 'Customers', resource: 'customers', permission: 'customers:read', writePermission:'customers:write', icon: Users },
  { path: '/admin/inventory', label: 'Inventory', resource: 'inventory', permission: 'inventory:read', writePermission:'inventory:write', icon: Archive },
  { path: '/admin/media', label: 'Media library', resource: 'media', permission: 'media:write', writePermission:'media:write', icon: FileImage },
  { path: '/admin/users', label: 'Staff accounts', resource: 'users', permission: 'users:write', writePermission:'users:write', icon: ShieldCheck },
  { path: '/admin/settings', label: 'Business settings', resource: 'settings', permission: 'settings:write', writePermission:'settings:write', icon: Settings },
  { path: '/admin/audit-logs', label: 'Audit history', resource: 'audit', permission: 'audit:read', icon: Activity },
]

const columns = {
  products: [['name', 'Product'], ['id','Record ID'], ['sku', 'SKU'], ['product_code', 'Product code'], ['price_inr', 'Price (INR)'], ['status', 'Status'], ['updated_at', 'Updated']],
  categories: [['name', 'Category'], ['slug', 'Slug'], ['description', 'Description'], ['sort_order', 'Display order'], ['status', 'Status']],
  brands: [['name', 'Brand'], ['slug', 'Slug'], ['website_url', 'Website'], ['status', 'Status'], ['sort_order', 'Display order']],
  colours: [['name', 'Shade'], ['code', 'Shade code'], ['hex_value', 'HEX'], ['family', 'Family'], ['finish', 'Finish'], ['status', 'Status']],
  palettes: [['name', 'Palette'], ['slug', 'Slug'], ['status', 'Status'], ['updated_at', 'Updated']],
  offers: [['title', 'Offer'], ['offer_type', 'Type'], ['discount_type', 'Discount'], ['discount_value', 'Value'], ['starts_at', 'Starts'], ['ends_at', 'Ends'], ['status', 'Status']],
  blog: [['title','Guide'],['slug','Slug'],['excerpt','Summary'],['status','Publication'],['published_at','Published']],
  enquiries: [['reference', 'Reference'], ['name', 'Customer'], ['phone', 'Phone'], ['email', 'Email'], ['enquiry_type', 'Type'], ['interested_product', 'Product'], ['status', 'Status'], ['created_at', 'Received']],
  bookings: [['booking_reference','Reference'],['customer_name','Customer'],['customer_phone','Phone'],['service_type','Appointment'],['scheduled_at','Date and time'],['duration_minutes','Minutes'],['status','Status'],['created_at','Requested']],
  loyalty: [['membership_code','Membership'],['full_name','Member'],['phone','Phone'],['email','Email'],['points_balance','Points'],['status','Status'],['created_at','Joined']],
  rewards: [['name','Reward'],['description','Description'],['points_cost','Points cost'],['status','Status'],['updated_at','Updated']],
  loyalty_transactions: [['membership_code','Membership'],['full_name','Member'],['kind','Transaction'],['points_delta','Change'],['verified_purchase_ref','Verified purchase'],['reason','Reason'],['created_at','When']],
  banners: [['heading','Heading'],['media_asset_id','Image asset'],['is_enabled','Published'],['sort_order','Order'],['starts_at','Starts'],['ends_at','Ends'],['updated_at','Updated']],
  customers: [['full_name', 'Customer'], ['email', 'Email'], ['phone', 'Phone'], ['status', 'Account'], ['created_at', 'Added']],
  inventory: [['name', 'Item'], ['sku', 'SKU'], ['stock_quantity', 'Quantity'], ['low_stock_threshold', 'Low-stock threshold'], ['item_type', 'Type']],
  media: [['original_name', 'File'], ['id','Asset ID'], ['media_type', 'Use'], ['mime_type', 'Format'], ['size_bytes', 'Size'], ['alt_text', 'Alt text'], ['created_at', 'Uploaded']],
  users: [['username', 'Username'], ['email', 'Contact email'], ['role', 'Role'], ['status', 'Status'], ['created_at', 'Added']],
  settings: [['setting_key', 'Setting'], ['setting_value', 'Public value'], ['updated_at', 'Last updated'], ['updated_by', 'Updated by']],
  audit: [['action_name', 'Action'], ['resource_type', 'Area'], ['resource_id', 'Record'], ['actor_id', 'Staff ID'], ['created_at', 'When']],
}

const statusFilters = ['draft', 'published', 'archived', 'new', 'in_progress', 'resolved', 'closed', 'active', 'disabled', 'hidden','pending','confirmed','cancelled','completed','frozen','retired']
const sortable = {
  products: ['name', 'price_inr', 'status', 'updated_at'], categories: ['name', 'sort_order', 'status'],
  brands: ['name', 'sort_order', 'status'], colours: ['name', 'family', 'status', 'updated_at'],
  palettes: ['name', 'status', 'updated_at'], offers: ['title', 'starts_at', 'ends_at', 'status'],
  enquiries: ['created_at', 'status', 'name'], customers: ['full_name', 'created_at', 'status'],
  bookings:['scheduled_at','status','customer_name','created_at'],loyalty:['membership_code','full_name','points_balance','status','created_at'],
  rewards:['name','points_cost','status','created_at'],loyalty_transactions:['created_at','kind','points_delta'],
  banners:['heading','sort_order','starts_at','ends_at'],
  users: ['username', 'email', 'created_at', 'status'], settings: ['setting_key'], audit: ['created_at', 'action_name', 'resource_type'],
  media: ['original_name', 'media_type', 'created_at']
}
const readable = value => value == null || value === '' ? '—' : String(value)
const dateText = value => {
  if (!value) return '—'
  return formatDatabaseTimestampInIst(value) || String(value)
}
const money = value => value == null ? '—' : `₹${Number(value).toLocaleString('en-IN')}`

function Status({ value }) {
  const tone = ['published', 'active', 'resolved'].includes(String(value).toLowerCase()) ? 'good'
    : ['new', 'draft', 'in_progress'].includes(String(value).toLowerCase()) ? 'pending'
      : ['archived', 'hidden', 'closed', 'disabled'].includes(String(value).toLowerCase()) ? 'quiet' : ''
  return <span className={'admin-status ' + tone}>{String(value).replaceAll('_', ' ')}</span>
}

function Metric({ label, value, footnote, icon: Icon, tone = '' }) {
  return <article className={'admin-metric ' + tone}>
    <span className="admin-metric-icon"><Icon size={19} aria-hidden="true" /></span>
    <p>{label}</p><strong>{value == null ? '—' : Number(value).toLocaleString('en-IN')}</strong>
    {footnote && <small>{footnote}</small>}
  </article>
}

function MiniChart({ title, items, format = value => value }) {
  const max = Math.max(1, ...items.map(item => Number(item.value) || 0))
  return <section className="admin-panel admin-chart" aria-label={title}>
    <div className="admin-panel-heading"><div><p className="admin-eyebrow">Live data</p><h2>{title}</h2></div><BarChart3 size={20} aria-hidden="true" /></div>
    {items.length ? <ul>{items.map((item, index) => <li key={String(item.label) + index}>
      <span title={String(item.label)}>{String(item.label)}</span>
      <div className="admin-bar-track"><i style={{ width: `${Math.max(2, Number(item.value) / max * 100)}%` }} /></div>
      <b>{format(Number(item.value) || 0)}</b>
    </li>)}</ul> : <p className="admin-muted">No records to chart yet.</p>}
  </section>
}

function Dashboard({ data, loading, error, retry }) {
  if (loading || !data && !error) return <div className="admin-dashboard-loading" aria-label="Loading dashboard"><LoadingSkeleton /><LoadingSkeleton /><LoadingSkeleton /></div>
  if (error) return <ErrorState onRetry={retry}>Dashboard data is unavailable. {error}</ErrorState>
  const { products, categories, brands, colours, offers, enquiries, inventory, charts = {} } = data
  const bookings = data.bookings || { configured: false }
  const loyalty = data.loyalty || { configured: false }
  const recentActivities = data.recentActivities || []
  return <>
    <div className="admin-page-heading">
      <div><p className="admin-eyebrow">Store operations</p><h1>Good day</h1><p>Here is the latest view of your paint store.</p></div>
      <div className="admin-live"><span aria-hidden="true" /> Database connected</div>
    </div>
    <section className="admin-metrics" aria-label="Store metrics">
      <Metric label="All products" value={products.total} footnote={`${products.published} published · ${products.draft} drafts`} icon={Package} />
      <Metric label="Categories" value={categories.total} footnote="Database records" icon={Boxes} tone="mint" />
      <Metric label="Brands" value={brands.total} footnote="Database records" icon={Building2} tone="sky" />
      <Metric label="Verified colours" value={colours.published} footnote="Published manufacturer shades" icon={Palette} tone="lavender" />
      <Metric label="Active offers" value={offers.active} footnote={`${offers.upcoming} upcoming · ${offers.expired} expired`} icon={Tag} tone="peach" />
      <Metric label="New enquiries" value={enquiries.new} footnote={`${enquiries.inProgress} in progress · ${enquiries.resolved} resolved`} icon={ClipboardList} tone="mint" />
      <Metric label="In-stock items" value={inventory.configured ? inventory.available : null} footnote={inventory.configured ? `${inventory.trackedProducts} tracked items` : 'Stock tracking not configured'} icon={Package} tone="sky" />
      <Metric label="Low-stock items" value={inventory.configured ? inventory.lowStock : null} footnote={inventory.configured && inventory.unknownQuantity ? `${inventory.unknownQuantity} quantities unknown` : 'Based on recorded stock thresholds'} icon={Archive} tone="peach" />
      <Metric label="Pending bookings" value={bookings.configured ? bookings.pending : null} footnote={bookings.configured ? 'Awaiting confirmation' : 'Booking records not configured'} icon={ClipboardList} />
      <Metric label="Confirmed bookings" value={bookings.configured ? bookings.confirmed : null} footnote={bookings.configured ? 'Current database records' : 'Booking records not configured'} icon={ClipboardList} tone="mint" />
      <Metric label="Loyalty members" value={loyalty.configured ? loyalty.members : null} footnote={loyalty.configured ? 'Active accounts' : 'Loyalty records not configured'} icon={Gem} tone="lavender" />
    </section>
    <section className="admin-dashboard-charts" aria-label="Store reporting">
      <MiniChart title="Products by category" items={charts.productsByCategory || []} />
      <MiniChart title="Enquiries this week" items={charts.enquiriesByDay || []} />
      <MiniChart title="Enquiries by type" items={charts.enquiriesByType || []} />
      <MiniChart title="Publication status" items={charts.productStatus || []} />
      <MiniChart title="Offer status" items={charts.offerStatus || []} />
      <section className="admin-panel admin-inventory-note">
        <div className="admin-panel-heading"><div><p className="admin-eyebrow">Stock overview</p><h2>Inventory</h2></div><Archive size={20} aria-hidden="true" /></div>
        {inventory.configured ? <p>{inventory.trackedProducts} tracked items · {inventory.lowStock} at or below their threshold.</p>
          : <p className="admin-muted">Stock tracking is not configured. Quantities are not treated as zero.</p>}
      </section>
      <section className="admin-panel admin-activity-panel" aria-label="Recent activities">
        <div className="admin-panel-heading"><div><p className="admin-eyebrow">Audit log</p><h2>Recent activity</h2></div><Activity size={20} aria-hidden="true" /></div>
        {recentActivities.length ? <ul className="admin-activity-list">{recentActivities.map((item, index) => <li key={item.id || `${item.action}-${index}`}>
          <span className="admin-activity-icon"><Activity size={15} aria-hidden="true" /></span>
          <span><b>{String(item.action || 'Activity').replaceAll('_', ' ')}</b><small>{[item.resourceType, item.resourceId && `record ${item.resourceId}`].filter(Boolean).join(' · ') || 'Store activity'}</small></span>
          <time dateTime={item.createdAt}>{dateText(item.createdAt)}</time>
        </li>)}</ul> : <p className="admin-muted">No activity has been recorded yet.</p>}
      </section>
    </section>
    <p className="admin-data-note">Counts and charts come from the store database. Sales, revenue and traffic are not shown because those records are not configured.</p>
  </>
}

function ResourcePage({ section, token, permissions, onSession, onChanged }) {
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [dateFilters,setDateFilters]=useState({from:'',to:'',type:''})
  const [sort, setSort] = useState('')
  const [direction, setDirection] = useState('asc')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)
  const [business, setBusiness] = useState(null)
  const [editor,setEditor]=useState(null)
  const [saving,setSaving]=useState(false)
  const [editorError,setEditorError]=useState('')
  const [notice,setNotice]=useState('')
  const [selectedIds,setSelectedIds]=useState([])
  const [deleteTarget,setDeleteTarget]=useState(null)
  const [deleteError,setDeleteError]=useState('')
  const [bookingRefresh,setBookingRefresh]=useState(0)

  useEffect(() => {
    let current = true
    const params = new URLSearchParams({ page: String(page), pageSize: '20' })
    if (search) params.set('q', search)
    if (status) params.set('status', status)
    if(section.resource==='enquiries'){
      if(dateFilters.from)params.set('from',dateFilters.from)
      if(dateFilters.to)params.set('to',dateFilters.to)
      if(dateFilters.type)params.set('type',dateFilters.type)
    }
    if (sort) { params.set('sort', sort); params.set('direction', direction) }
    setLoading(true)
    setError('')
    Promise.all([
      request(`/admin/${section.resource}?${params}`, { token }),
      section.resource === 'settings' ? request('/settings', { token }) : Promise.resolve(null)
    ]).then(([rows, settings]) => {
      if (!current) return
      setResult(rows)
      setBusiness(settings?.business || null)
    }).catch(problem => {
      if (current && problem.status === 401) onSession(null)
      else if (current) setError(problem.status === 503 ? 'The database or this module is unavailable.' : problem.message)
    }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [section.resource, token, search, status, dateFilters, page, sort, direction, reload, onSession])

  const fields = columns[section.resource] || []
  const canWrite=Boolean(section.writePermission&&permissions?.includes(section.writePermission))
  const canDelete=canWrite&&['enquiries','bookings'].includes(section.resource)
  const canCreate=['products','categories','brands','colours','palettes','offers','blog','users','rewards','banners'].includes(section.resource)
  const canEditSettings=section.resource==='settings'&&canWrite
  const pages = Math.max(1, Math.ceil((result?.total || 0) / 20))
  const currentRows = result?.items || []
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const allSelected = currentRows.length > 0 && currentRows.every(row => selectedSet.has(String(row.id)))
  useEffect(() => { setSelectedIds([]) }, [page, search, status, dateFilters, sort, direction])
  useEffect(() => { if (result && page > pages) setPage(pages) }, [result, page, pages])
  const settingsRows = useMemo(() => {
    if (section.resource !== 'settings' || !business) return result?.items || []
    return Object.entries(business).map(([key, value]) => ({ setting_key: key, setting_value: typeof value === 'object' ? JSON.stringify(value) : value }))
  }, [business, result?.items, section.resource])

  function searchRows(event) {
    event.preventDefault()
    setPage(1)
    setSearch(term.trim())
  }
  function changeSort(key) {
    if (sort === key) setDirection(value => value === 'asc' ? 'desc' : 'asc')
    else { setSort(key); setDirection('asc') }
    setPage(1)
  }
  async function editRecord(row) {
    setEditorError('')
    setNotice('')
    if(section.resource==='inventory'){setEditor({mode:'edit',record:row});return}
    try {
      const record=section.resource==='settings' ? business : await request(`/admin/${section.resource}/${row.id}`,{token})
      setEditor({mode:'edit',record})
    } catch(problem) {
      if(problem.status===401)onSession(null)
      else setEditorError(problem.status===503?'The record could not be loaded because the database or module is unavailable.':problem.message)
    }
  }
  async function saveRecord(data) {
    setSaving(true)
    setEditorError('')
    try {
      const path=section.resource==='settings'?'/admin/settings':editor.mode==='create'?`/admin/${section.resource}`:`/admin/${section.resource}/${editor.record.id}/update`
      await request(path,{token,data,method:'POST'})
      setEditor(null)
      setNotice('Changes saved to the store database.')
      setReload(value=>value+1)
      onChanged()
    } catch(problem) {
      if(problem.status===401)onSession(null)
      setEditorError(problem.status===503?'The database change was not saved. Check the migration and account permissions.':problem.message)
      throw problem
    } finally {setSaving(false)}
  }
  function requestDelete(ids) {
    setDeleteError('')
    setDeleteTarget(ids.map(String))
  }
  async function confirmDelete() {
    if (!deleteTarget?.length || !canDelete) return
    setSaving(true)
    setDeleteError('')
    try {
      const ids = deleteTarget
      const saved = ids.length === 1
        ? await request(`/admin/${section.resource}/${ids[0]}`, { token, method: 'DELETE' })
        : await request(`/admin/${section.resource}/bulk`, { token, method: 'DELETE', data: { ids } })
      setDeleteTarget(null)
      setSelectedIds([])
      setNotice(`Deleted ${saved.deleted} ${section.resource==='bookings' ? `booking${saved.deleted===1?'':'s'}` : `enquir${saved.deleted===1?'y':'ies'}`}.`)
      setReload(value => value + 1)
      if(section.resource==='bookings')setBookingRefresh(value=>value+1)
      onChanged()
    } catch (problem) {
      if (problem.status === 401) onSession(null)
      setDeleteError(problem.message || 'The selected records were not deleted. Refresh and try again.')
    } finally {
      setSaving(false)
    }
  }
  function display(value, key) {
    if (key === 'price_inr' || key === 'discount_value') return money(value)
    if (key.endsWith('_at')) return dateText(value)
    if (key === 'is_enabled') return Number(value) ? 'Published' : 'Draft'
    if (['duration_minutes','points_balance','points_cost','points_delta','sort_order'].includes(key)) return value == null ? '—' : Number(value).toLocaleString('en-IN')
    if (key === 'stock_quantity' || key === 'low_stock_threshold' || key === 'size_bytes') return value == null ? '—' : Number(value).toLocaleString('en-IN')
    if (key === 'setting_value') return readable(value)
    return readable(value)
  }

  return <>
    <div className="admin-page-heading">
      <div><p className="admin-eyebrow">Store operations</p><h1>{section.label}</h1><p>{section.description || 'Browse records from the connected store database.'}</p></div>
      {canEditSettings?<button className="admin-create-button" type="button" onClick={()=>{setEditorError('');setEditor({mode:'edit',record:business||{}})}}><Pencil size={16} /> Edit public details</button>
        :canWrite&&canCreate?<button className="admin-create-button" type="button" onClick={()=>{setEditorError('');setEditor({mode:'create',record:{}})}}><Plus size={17} /> New {section.label.replace(/s$/,'').toLowerCase()}</button>:<span className="admin-readonly"><ShieldCheck size={15} aria-hidden="true" /> {canWrite?'Database management':'Database view'}</span>}
    </div>
    {notice&&<p className="admin-save-notice" role="status">{notice}</p>}
    {section.resource==='products'&&canWrite&&<BulkProductImport token={token} onSaved={()=>setReload(value=>value+1)} />}
    {section.resource==='media'&&canWrite&&<MediaUpload token={token} onSaved={()=>setReload(value=>value+1)} />}
    {section.resource==='bookings'&&<BookingManager key={bookingRefresh} token={token} canWrite={canWrite} onSession={onSession} onSaved={()=>{setReload(value=>value+1);onChanged()}} />}
    {section.resource==='loyalty'&&<LoyaltyManager token={token} canWrite={canWrite} onSession={onSession} onSaved={()=>setReload(value=>value+1)} />}
    {section.resource==='enquiries'&&permissions?.includes('enquiries:export')&&<EnquiryExport token={token} status={status} filters={dateFilters} onChange={value=>{setDateFilters(value);setPage(1)}} onSession={onSession} />}
    {editorError&&!editor&&<ErrorState>{editorError}</ErrorState>}
    {editor&&(section.resource==='inventory'?<InventoryEditor key={`${editor.record.item_type}-${editor.record.id}`} record={editor.record} token={token} onCancel={()=>setEditor(null)} onSaved={()=>{setEditor(null);setNotice('Inventory adjustment saved.');setReload(value=>value+1)}} />:<AdminEditor key={editor.record?.id||editor.mode} resource={section.resource} label={section.label.replace(/s$/,'')} mode={editor.mode} record={editor.record} token={token} saving={saving} error={editorError} onSave={saveRecord} onCancel={()=>{setEditor(null);setEditorError('')}} />)}
    <section className="admin-panel admin-table-panel">
      <div className="admin-table-toolbar">
        <form className="admin-search" role="search" onSubmit={searchRows}>
          <label className="sr-only" htmlFor="admin-search">Search {section.label.toLowerCase()}</label>
          <Search size={18} aria-hidden="true" /><input id="admin-search" value={term} onChange={event => setTerm(event.target.value)} placeholder={`Search ${section.label.toLowerCase()}`} />
          <button type="submit">Search</button>
        </form>
        {(columns[section.resource]?.some(([key]) => ['status'].includes(key))||section.resource==='banners') && <label className="admin-filter">Status
          <select value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}>
            <option value="">All statuses</option>{(section.resource==='banners'?[['1','Published'],['0','Draft']]:(section.resource==='customers'?['active','disabled']:statusFilters).map(value=>[value,value.replaceAll('_',' ')] )).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select>
        </label>}
        {section.resource==='enquiries'&&<label className="admin-filter">Type<select value={dateFilters.type} onChange={event=>{setDateFilters({...dateFilters,type:event.target.value});setPage(1)}}><option value="">All types</option>{['general','product','quotation','colour','calculator','offer','waterproofing','bulk','painter','other'].map(value=><option key={value}>{value}</option>)}</select></label>}
        {section.resource==='enquiries'&&<label className="admin-filter">From<input type="date" value={dateFilters.from} onChange={event=>{setDateFilters({...dateFilters,from:event.target.value});setPage(1)}}/></label>}
        {section.resource==='enquiries'&&<label className="admin-filter">To<input type="date" value={dateFilters.to} onChange={event=>{setDateFilters({...dateFilters,to:event.target.value});setPage(1)}}/></label>}
      </div>
      {canDelete&&<div className="admin-record-selection-toolbar">
        <label><input type="checkbox" aria-label={section.resource==='bookings'?'Select all bookings in records table':'Select all enquiries on this page'} checked={allSelected} onChange={event=>setSelectedIds(event.target.checked?currentRows.map(row=>String(row.id)):[])} /> Select all on this page</label>
        <span>{selectedIds.length} selected</span>
        <button type="button" className="admin-delete-button" disabled={!selectedIds.length||saving} onClick={()=>requestDelete(selectedIds)}>Delete selected</button>
      </div>}
      {error ? <ErrorState onRetry={() => setReload(value => value + 1)}>{error}</ErrorState>
        : loading ? <div className="admin-table-loading"><LoadingSkeleton /><LoadingSkeleton /><LoadingSkeleton /></div>
          : <>
            <div className="admin-table-scroll" role="region" aria-label={`${section.label} records`} tabIndex={0}>
              <table className="admin-table">
                <thead><tr>{canDelete&&<th scope="col"><span className="sr-only">Select</span></th>}{fields.map(([key, label]) => <th scope="col" key={key} aria-sort={sort === key ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {sortable[section.resource]?.includes(key) ? <button type="button" className="admin-sort" onClick={() => changeSort(key)}>{label}<span aria-hidden="true">{sort === key ? direction === 'asc' ? ' ↑' : ' ↓' : ' ↕'}</span></button> : label}
                </th>)}{canWrite&&section.resource!=='media'&&<th scope="col">Actions</th>}</tr></thead>
                <tbody>{(section.resource === 'settings' ? settingsRows : currentRows).map((row, index) => <tr key={row.id || row.setting_key || index}>
                  {canDelete&&<td><input type="checkbox" aria-label={section.resource==='bookings'?`Select booking ${row.booking_reference||row.id} in records table`:`Select enquiry ${row.reference||row.id}`} checked={selectedSet.has(String(row.id))} onChange={()=>setSelectedIds(ids=>ids.includes(String(row.id))?ids.filter(id=>id!==String(row.id)):[...ids,String(row.id)])} /></td>}
                  {fields.map(([key]) => <td key={key}>
                    {key === 'status' ? <Status value={row[key]} />
                      : key === 'hex_value' && /^#[\da-f]{6}$/i.test(row[key] || '') ? <span className="admin-colour-value"><i style={{ background: row[key] }} />{row[key]}</span>
                        : <span>{display(row[key], key)}</span>}
                  </td>)}
                  {canWrite&&section.resource!=='media'&&<td><div className="admin-row-actions"><button type="button" className="admin-row-edit" onClick={()=>editRecord(row)}><Pencil size={14} /> {section.resource==='inventory'?'Adjust stock':'Edit'}</button>{canDelete&&<button type="button" className="admin-delete-text" onClick={()=>requestDelete([row.id])}>Delete</button>}</div></td>}
                </tr>)}</tbody>
              </table>
            </div>
            {!result?.total && !settingsRows.length && <p className="admin-empty">No {section.label.toLowerCase()} records match this view.</p>}
            {!!result?.total && <div className="admin-table-footer"><span>{result.total.toLocaleString('en-IN')} records</span>
              <div><button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(value => value - 1)}><ChevronLeft size={18} /></button><span>Page {page} of {pages}</span><button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(value => value + 1)}><ChevronRight size={18} /></button></div>
            </div>}
          </>}
    </section>
    {section.resource === 'settings' && <p className="admin-data-note">Only validated public business details are displayed. Environment and internal settings are excluded.</p>}
    {deleteTarget&&<div className="admin-confirm-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="record-delete-title" className="admin-confirm-dialog">
      <h3 id="record-delete-title">Delete {deleteTarget.length} {section.resource==='bookings'?`booking${deleteTarget.length===1?'':'s'}`:`enquir${deleteTarget.length===1?'y':'ies'}`}?</h3>
      <p>{section.resource==='bookings'?'This permanently deletes the selected bookings and their booking history.':'This permanently deletes the selected enquiries and their internal notes.'} This cannot be undone.</p>
      {deleteError&&<p className="admin-editor-error" role="alert">{deleteError}</p>}
      <div className="admin-editor-actions"><button type="button" className="admin-editor-cancel" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</button><button type="button" className="admin-delete-confirm" disabled={saving} onClick={confirmDelete}>{saving?'Deleting…':`Delete ${deleteTarget.length} ${section.resource==='bookings'?`booking${deleteTarget.length===1?'':'s'}`:`enquir${deleteTarget.length===1?'y':'ies'}`}`}</button></div>
    </section></div>}
  </>
}

export default function Admin({ session, onSession }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [signingOut,setSigningOut]=useState(false)
  const [signOutError,setSignOutError]=useState('')

  const section = location.pathname === '/admin/profile'
    ? { path: '/admin/profile', label: 'My profile', permission: null, resource: 'profile', icon: Users }
    : [...sections].filter(item => item.resource).sort((a, b) => b.path.length - a.path.length).find(item => location.pathname.startsWith(item.path))
      || sections.find(item => item.path === '/admin')
  const unsupportedPath = location.pathname !== '/admin' && location.pathname !== '/admin/' &&
    location.pathname !== '/admin/profile' && !sections.some(item => item.path === location.pathname)
  const allowed = !section.permission || session?.permissions?.includes(section.permission)
  const nav = sections.filter(item => session?.permissions?.includes(item.permission))

  useEffect(() => {
    if (!session?.token || location.pathname !== '/admin' || !session.permissions?.includes('dashboard:read')) return
    let current = true
    setLoading(true)
    setError('')
    request('/admin/dashboard', { token: session.token }).then(value => { if (current) setDashboard(value) })
      .catch(problem => {
        if (current && problem.status === 401) onSession(null)
        else if (current) setError(problem.status === 503 ? 'Database metrics are unavailable right now.' : problem.message)
      })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [location.pathname, session?.token, session?.permissions, reload, onSession])

  if (!session?.token || !session?.user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />

  async function signOut() {
    if(signingOut)return
    setSigningOut(true);setSignOutError('')
    try {
      await request('/admin/logout', { token: session.token, method: 'POST' })
      onSession(null)
      navigate('/admin/login', { replace: true })
    } catch(problem) {
      if(problem.status===401){onSession(null);navigate('/admin/login',{replace:true})}
      else setSignOutError('Server sign-out could not be confirmed. Please retry.')
    } finally {setSigningOut(false)}
  }

  if (!allowed) return <div className="admin-denied"><ShieldCheck size={30} /><h1>Access denied</h1><p>Your account does not have permission to view this page.</p><Link to="/admin">Return to overview</Link></div>

  return <div className="admin-shell">
    <header className="admin-topbar">
      <button className="admin-menu-button" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="admin-sidebar" onClick={() => setMenuOpen(value => !value)}>
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>
      <Link className="admin-brand" to="/admin" aria-label="G.K Traders Paints admin overview"><span>GK</span><b>G.K TRADERS <small>PAINTS · ADMIN</small></b></Link>
      <div className="admin-topbar-right"><span className="admin-user-chip"><i>{(session.user.username || session.user.email || 'A').slice(0, 1).toUpperCase()}</i><span><b>{session.user.username || session.user.email}</b><small>{String(session.user.role).replaceAll('_', ' ')}</small></span></span><button type="button" className="admin-signout" onClick={signOut}><LogOut size={17} /><span>Sign out</span></button></div>
    </header>
    <div className="admin-workspace">
      <aside id="admin-sidebar" className={'admin-sidebar' + (menuOpen ? ' is-open' : '')} aria-label="Administration">
        <p className="admin-sidebar-title">WORKSPACE</p>
        <nav aria-label="Admin modules">{nav.map(item => {
          const Icon = item.icon
          const active = item.path === '/admin' ? location.pathname === item.path : location.pathname.startsWith(item.path)
          return <Link key={item.path} to={item.path} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}><Icon size={18} aria-hidden="true" /><span>{item.label}</span></Link>
        })}</nav>
        <div className="admin-sidebar-bottom"><Link to="/admin/profile" className={location.pathname === '/admin/profile' ? 'active' : ''} onClick={() => setMenuOpen(false)}><Users size={18} /><span>My profile</span></Link><Link to="/" target="_blank"><Store size={18} /><span>View storefront</span></Link>
          <div><CircleHelp size={17} /><span>Help and guides</span><small>G.K Traders Paints</small></div>
        </div>
      </aside>
      {menuOpen && <button type="button" className="admin-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <main className="admin-content" id="main" tabIndex={-1}>
        {signOutError&&<p className="admin-editor-error" role="alert">{signOutError}</p>}
        <nav className="admin-breadcrumbs" aria-label="Breadcrumbs"><Link to="/admin">Admin</Link><span aria-hidden="true">/</span><span aria-current="page">{unsupportedPath ? 'Unavailable screen' : section.label}</span></nav>
        {unsupportedPath
          ? <section className="admin-panel admin-unavailable-page"><div className="admin-login-icon"><ShieldCheck size={22} /></div><h1>This screen is not enabled</h1><p>Management actions are unavailable until the reviewed database changes and permissions are deployed.</p><Link to={section.path}>Return to {section.label.toLowerCase()}</Link></section>
          : location.pathname === '/admin/profile'
          ? <><div className="admin-page-heading"><div><p className="admin-eyebrow">Account</p><h1>My profile</h1><p>Signed-in account details and session information.</p></div></div><section className="admin-panel admin-profile-card"><div className="admin-profile-icon">{(session.user.username || session.user.email || 'A').slice(0, 1).toUpperCase()}</div><div><p className="admin-eyebrow">Username</p><h2>{session.user.username || session.user.email}</h2>{session.user.email&&<p>Contact email: <strong>{session.user.email}</strong></p>}<p>Role: <strong>{String(session.user.role).replaceAll('_', ' ')}</strong></p><p>Sessions expire after 15 minutes. Signing out revokes this session on the server.</p></div></section><PasswordForm token={session.token} onSession={onSession} /></>
            : section.resource==='catalogue' ? <CatalogueManager token={session.token}/>
            : section.resource ? <ResourcePage key={section.resource} section={section} token={session.token} permissions={session.permissions} onSession={onSession} onChanged={()=>setReload(value=>value+1)} />
            : <Dashboard data={dashboard} loading={loading} error={error} retry={() => setReload(value => value + 1)} />}
      </main>
    </div>
  </div>
}
