import { describe,expect,it } from 'vitest'
import { bookingOverlaps,minimumBookingTime } from './booking'

describe('booking time helpers',()=>{
  it('detects partial and full appointment overlaps but allows touching endpoints',()=>{
    const appointment={scheduled_at:'2026-12-20T10:00:00.000Z',duration_minutes:60}
    expect(bookingOverlaps('2026-12-20T09:30:00.000Z',60,appointment)).toBe(true)
    expect(bookingOverlaps('2026-12-20T10:15:00.000Z',30,appointment)).toBe(true)
    expect(bookingOverlaps('2026-12-20T11:00:00.000Z',30,appointment)).toBe(false)
  })
  it('rounds the minimum appointment time up to the next half-hour after the lead time',()=>{
    const now=new Date(2026,11,19,10,20,45).getTime()
    expect(minimumBookingTime(now)).toBe('2026-12-19T11:30')
  })
})
