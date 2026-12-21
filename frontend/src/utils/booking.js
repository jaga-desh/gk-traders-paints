export function bookingOverlaps(start,durationMinutes,appointment){
  const startAt=new Date(start).getTime()
  const endAt=startAt+Number(durationMinutes)*60_000
  const appointmentStart=new Date(appointment.scheduled_at).getTime()
  const appointmentEnd=appointmentStart+Number(appointment.duration_minutes)*60_000
  return Number.isFinite(startAt)&&Number.isFinite(appointmentStart)&&startAt<appointmentEnd&&endAt>appointmentStart
}

export function minimumBookingTime(now=Date.now()){
  const rounded=Math.ceil((now+60*60*1000)/(30*60*1000))*30*60*1000
  const date=new Date(rounded)
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}T${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`
}
