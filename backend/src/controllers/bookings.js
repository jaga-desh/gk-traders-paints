import { z } from 'zod'
import { ApiError, success } from '../utils/http.js'
import { bookingCalendar, createBooking, publicAvailability, updateBooking, bookingHistory } from '../services/bookings.js'
import { managementSchemas, publicBookingSchema } from '../validators/admin-management.js'

const windowSchema=z.strictObject({from:z.iso.datetime({offset:true}),to:z.iso.datetime({offset:true})})
function parseWindow(query) {
  const parsed=windowSchema.safeParse(query)
  if(!parsed.success)throw new ApiError(400,'INVALID_DATE_RANGE','Provide a valid start and end date.')
  const from=new Date(parsed.data.from),to=new Date(parsed.data.to)
  if(to<=from||to-from>32*86400000)throw new ApiError(400,'INVALID_DATE_RANGE','Choose a date range of 32 days or less.')
  return {from,to}
}

export async function bookingSlots(req,res) {
  success(res,await publicAvailability(parseWindow(req.query)))
}
export async function createPublicBooking(req,res) {
  const parsed=publicBookingSchema.safeParse(req.body)
  if(!parsed.success)throw new ApiError(400,'INVALID_BOOKING','Review the appointment details and try again.')
  const start=new Date(parsed.data.scheduledAt)
  const now=Date.now()
  if(start.getTime()<now+60*60*1000||start.getTime()>now+180*86400000)throw new ApiError(422,'BOOKING_DATE_OUT_OF_RANGE','Choose an appointment at least one hour from now and within the next 180 days.')
  const result=await createBooking(parsed.data)
  success(res,result,result.duplicate?200:201)
}
export async function adminBookingsCalendar(req,res) {
  success(res,await bookingCalendar(parseWindow(req.query)))
}
export async function adminBookingUpdate(req,res) {
  const parsed=managementSchemas.bookings.safeParse(req.body)
  if(!parsed.success||!parsed.data.expectedUpdatedAt||(!parsed.data.status&&!parsed.data.scheduledAt))throw new ApiError(400,'INVALID_BOOKING_UPDATE','Choose a status or new appointment time and include the record version.')
  const scheduledAt=parsed.data.scheduledAt
  if(scheduledAt&&(new Date(scheduledAt).getTime()<Date.now()+60*60*1000||new Date(scheduledAt).getTime()>Date.now()+180*86400000))throw new ApiError(422,'BOOKING_DATE_OUT_OF_RANGE','Choose an appointment at least one hour from now and within the next 180 days.')
  success(res,await updateBooking(req.params.id,parsed.data,req.user))
}
export async function adminBookingHistory(req,res) { success(res,await bookingHistory(req.params.id)) }
