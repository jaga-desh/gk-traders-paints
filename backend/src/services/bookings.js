import { randomBytes } from 'node:crypto'
import { database } from '../config/database.js'
import { ApiError } from '../utils/http.js'
import { audit, requireFeatureSchema } from '../models/admin-store.js'
import { sameUtcInstant, utcIso } from '../utils/utc-time.js'

const validId = value => /^[1-9]\d*$/.test(String(value))
const toDbDate = value => {
  const iso = utcIso(value)
  if (!iso) throw new ApiError(400, 'INVALID_APPOINTMENT_TIME', 'Choose a valid appointment date and time.')
  return iso.slice(0, 23).replace('T', ' ')
}
const ref = () => 'GK' + randomBytes(6).toString('hex').toUpperCase()

export const requireBookingSchema = requireFeatureSchema

async function takeScheduleLock(connection) {
  const [[row]] = await connection.execute('SELECT id FROM booking_schedule_mutex WHERE id=1 FOR UPDATE')
  if (!row) throw new ApiError(503, 'BOOKING_SCHEMA_UNAVAILABLE', 'Appointment scheduling is not configured yet.')
}

async function withScheduleTransaction(db, work) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    await takeScheduleLock(connection)
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback().catch(() => {})
    throw error
  } finally {
    connection.release()
  }
}

async function assertNoConflict(connection, scheduledAt, durationMinutes, excludeId = null) {
  const exclude=excludeId===null?'':' AND id<>?'
  const params=[scheduledAt,durationMinutes,scheduledAt]
  if(excludeId!==null)params.push(excludeId)
  const [conflicts] = await connection.execute(`SELECT id FROM bookings
    WHERE status IN ('pending','confirmed')
      AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
      AND DATE_ADD(scheduled_at, INTERVAL duration_minutes MINUTE) > ?
      ${exclude} LIMIT 1 FOR UPDATE`,params)
  if (conflicts.length) throw new ApiError(409, 'BOOKING_SLOT_TAKEN', 'That appointment time is no longer available. Choose another slot.')
}

export async function createBooking(input) {
  const db = database()
  await requireBookingSchema(db)
  const scheduledAt = toDbDate(input.scheduledAt)
  const duration = input.durationMinutes ?? 60
  try {
    return await withScheduleTransaction(db, async connection => {
        const [duplicate] = await connection.execute('SELECT id,booking_reference,status FROM bookings WHERE request_key=? LIMIT 1 FOR UPDATE', [input.requestKey])
        if (duplicate.length) return { id: String(duplicate[0].id), reference: duplicate[0].booking_reference, status: duplicate[0].status, duplicate: true }
        await assertNoConflict(connection, scheduledAt, duration)
        const bookingReference = ref()
        const [result] = await connection.execute(`INSERT INTO bookings
          (booking_reference,request_key,customer_name,customer_phone,customer_email,service_type,scheduled_at,duration_minutes,status,customer_note)
          VALUES (?,?,?,?,?,?,?,?,'pending',?)`, [bookingReference, input.requestKey, input.name, input.phone, input.email || null,
          input.serviceType, scheduledAt, duration, input.note || null])
        await connection.execute(`INSERT INTO booking_events (booking_id,action_name,new_status,new_scheduled_at,note)
          VALUES (?,'requested','pending',?,?)`, [result.insertId, scheduledAt, input.note || null])
        await audit(connection, null, 'booking_requested', 'bookings', result.insertId, { serviceType: input.serviceType })
        return { id: String(result.insertId), reference: bookingReference, status: 'pending', duplicate: false }
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const [rows] = await db.execute('SELECT id,booking_reference,status FROM bookings WHERE request_key=? LIMIT 1', [input.requestKey])
      if (rows.length) return { id: String(rows[0].id), reference: rows[0].booking_reference, status: rows[0].status, duplicate: true }
    }
    throw error
  }
}

const transitions = {
  pending: new Set(['confirmed', 'cancelled']),
  confirmed: new Set(['cancelled', 'completed']),
  cancelled: new Set(),
  completed: new Set()
}

export async function updateBooking(id, input, actor) {
  if (!validId(id)) throw new ApiError(400, 'INVALID_ID', 'Choose a valid appointment.')
  const db = database()
  await requireBookingSchema(db)
  const reschedule = Object.hasOwn(input, 'scheduledAt')
  return withScheduleTransaction(db, async connection => {
      const [[current]] = await connection.execute('SELECT * FROM bookings WHERE id=? FOR UPDATE', [id])
      if (!current) throw new ApiError(404, 'BOOKING_NOT_FOUND', 'This appointment is no longer available.')
      if (!input.expectedUpdatedAt || !sameUtcInstant(current.updated_at, input.expectedUpdatedAt)) {
        throw new ApiError(409, 'UPDATE_CONFLICT', 'This appointment changed elsewhere. Reload it before updating.')
      }
      const nextStatus = input.status || current.status
      if (input.status && input.status !== current.status && !transitions[current.status]?.has(input.status)) {
        throw new ApiError(422, 'BOOKING_STATUS_TRANSITION_INVALID', 'That appointment status change is not allowed.')
      }
      const nextDate = reschedule ? toDbDate(input.scheduledAt) : toDbDate(current.scheduled_at)
      if (nextStatus === 'pending' || nextStatus === 'confirmed') {
        await assertNoConflict(connection, nextDate, Number(current.duration_minutes), Number(id))
      }
      await connection.execute(`UPDATE bookings SET scheduled_at=?,status=?,version=version+1,
        updated_at=GREATEST(UTC_TIMESTAMP(3),updated_at+INTERVAL 1 SECOND) WHERE id=?`, [nextDate, nextStatus, id])
      const action = reschedule ? 'rescheduled' : input.status && input.status !== current.status ? input.status : 'updated'
      await connection.execute(`INSERT INTO booking_events
        (booking_id,actor_id,action_name,old_status,new_status,old_scheduled_at,new_scheduled_at,note)
        VALUES (?,?,?,?,?,?,?,?)`, [id, actor.id, action, current.status, nextStatus,
        current.scheduled_at, nextDate, input.note || null])
      await audit(connection, actor.id, 'booking_' + action, 'bookings', Number(id), { status: nextStatus, rescheduled: reschedule })
      const [[saved]] = await connection.execute('SELECT id,booking_reference,customer_name,customer_phone,customer_email,service_type,scheduled_at,duration_minutes,status,customer_note,updated_at,version FROM bookings WHERE id=?', [id])
      return { ...saved, id: String(saved.id) }
  })
}

export async function deleteBookings(ids, actor) {
  const selected = Array.isArray(ids) ? ids.map(String) : []
  if (!selected.length || selected.length > 100 || selected.some(id => !validId(id) || id.length > 20) || new Set(selected).size !== selected.length) {
    throw new ApiError(400, 'INVALID_DELETE_SELECTION', 'Choose one or more valid bookings to delete.')
  }
  const db = database()
  await requireBookingSchema(db)
  const marks = selected.map(() => '?').join(',')
  return withScheduleTransaction(db, async connection => {
    const [rows] = await connection.execute(`SELECT id,status FROM bookings WHERE id IN (${marks}) ORDER BY id FOR UPDATE`, selected)
    if (rows.length !== selected.length) throw new ApiError(409, 'DELETE_TARGET_CHANGED', 'One or more bookings changed or were removed. Refresh the list and try again.')
    await connection.execute(`DELETE FROM booking_events WHERE booking_id IN (${marks})`, selected)
    const [deleted] = await connection.execute(`DELETE FROM bookings WHERE id IN (${marks})`, selected)
    if (Number(deleted.affectedRows) !== selected.length) throw new ApiError(409, 'DELETE_TARGET_CHANGED', 'The selected bookings changed before deletion. Refresh the list and try again.')
    for (const row of rows) await audit(connection, actor.id, 'booking_deleted', 'bookings', row.id, { previousStatus: row.status })
    return { deleted: Number(deleted.affectedRows) }
  })
}

export async function bookingHistory(id) {
  if (!validId(id)) throw new ApiError(400, 'INVALID_ID', 'Choose a valid appointment.')
  await requireBookingSchema()
  const [rows] = await database().execute(`SELECT e.id,e.action_name,e.old_status,e.new_status,e.old_scheduled_at,e.new_scheduled_at,e.note,e.created_at,
    COALESCE(u.username,u.display_name,'System') AS actor FROM booking_events e LEFT JOIN users u ON u.id=e.actor_id
    WHERE e.booking_id=? ORDER BY e.created_at,e.id`, [id])
  return rows
}

export async function bookingCalendar({ from, to }) {
  await requireBookingSchema()
  const [rows] = await database().execute(`SELECT id,booking_reference,customer_name,customer_phone,service_type,scheduled_at,duration_minutes,status
    FROM bookings WHERE scheduled_at>=? AND scheduled_at<? ORDER BY scheduled_at,id LIMIT 1000`, [toDbDate(from), toDbDate(to)])
  return rows.map(row => ({ ...row, id: String(row.id) }))
}

export async function publicAvailability({ from, to }) {
  await requireBookingSchema()
  const [rows] = await database().execute(`SELECT scheduled_at,duration_minutes FROM bookings
    WHERE status IN ('pending','confirmed') AND scheduled_at>=? AND scheduled_at<? ORDER BY scheduled_at LIMIT 2000`, [toDbDate(from), toDbDate(to)])
  return rows
}
