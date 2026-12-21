import { z } from 'zod'
import { database, withTransaction } from '../config/database.js'
import { audit, requireAdminSchema } from '../models/admin-store.js'
import { ApiError } from '../utils/http.js'

const filtersSchema=z.strictObject({
  from:z.iso.date().optional(),to:z.iso.date().optional(),
  status:z.enum(['new','in_progress','resolved','closed']).optional(),
  type:z.enum(['general','product','quotation','colour','calculator','offer','waterproofing','bulk','painter','other']).optional()
})
export const escapeCsvCell=value=>{
  let text=value==null?'':String(value)
  if(/^\s*[=+\-@]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
}

export async function exportEnquiries(req,res) {
  const parsed=filtersSchema.safeParse(req.query)
  if(!parsed.success)throw new ApiError(400,'INVALID_EXPORT_FILTER','Choose a valid date range and enquiry status.')
  const {from,to,status,type}=parsed.data
  if(from&&to&&to<from)throw new ApiError(400,'INVALID_EXPORT_FILTER','The end date must not be before the start date.')
  await requireAdminSchema()
  const rows=await withTransaction(database(),async connection=>{
    const where=[],params=[]
    if(from){where.push('created_at>=?');params.push(from+' 00:00:00')}
    if(to){where.push('created_at<DATE_ADD(?,INTERVAL 1 DAY)');params.push(to+' 00:00:00')}
    if(status){where.push('status=?');params.push(status)}
    if(type){where.push('enquiry_type=?');params.push(type)}
    const clause=where.length?' WHERE '+where.join(' AND '):''
    const [items]=await connection.execute(`SELECT reference,name,phone,email,enquiry_type,interested_product,status,message,created_at
      FROM enquiries${clause} ORDER BY created_at DESC,id DESC LIMIT 5001`,params)
    if(items.length>5000)throw new ApiError(413,'EXPORT_TOO_LARGE','Narrow the filters to export no more than 5,000 records at a time.')
    await audit(connection,req.user.id,'enquiries_csv_exported','enquiries',null,{count:items.length,from:from||null,to:to||null,status:status||null,type:type||null})
    return items
  })
  const columns=['Reference','Name','Phone','Email','Type','Product','Status','Message','Created at']
  const csv='\uFEFF'+[columns,...rows.map(row=>[row.reference,row.name,row.phone,row.email,row.enquiry_type,row.interested_product,row.status,row.message,row.created_at])]
    .map(row=>row.map(escapeCsvCell).join(',')).join('\r\n')+'\r\n'
  res.set('Content-Type','text/csv; charset=utf-8')
  res.set('Content-Disposition','attachment; filename="gk-enquiries.csv"')
  res.set('Cache-Control','private, no-store')
  res.set('X-Content-Type-Options','nosniff')
  return res.status(200).send(csv)
}
