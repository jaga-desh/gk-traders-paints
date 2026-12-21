import { describe,expect,it } from 'vitest'
import { escapeCsvCell } from '../src/controllers/admin-exports.js'
import { loyaltyAdjustmentSchema,publicBookingSchema,loyaltyRegistrationSchema,managementSchemas } from '../src/validators/admin-management.js'

describe('booking and rewards input safeguards',()=>{
  it('requires an idempotency key, valid phone and half-hour duration for appointment requests',()=>{
    const valid={requestKey:'3f8a5cd5-33cf-4c70-9ac2-df727188b52b',name:'A Customer',phone:'+91 70104 99526',serviceType:'Paint consultation',scheduledAt:'2026-12-20T10:00:00+05:30',durationMinutes:60}
    expect(publicBookingSchema.safeParse(valid).success).toBe(true)
    expect(publicBookingSchema.safeParse({...valid,durationMinutes:45}).success).toBe(false)
    expect(publicBookingSchema.safeParse({...valid,phone:'no phone'}).success).toBe(false)
  })
  it('requires positive verified membership inputs and non-zero, bounded manual adjustments',()=>{
    const key='3f8a5cd5-33cf-4c70-9ac2-df727188b52b'
    expect(loyaltyRegistrationSchema.safeParse({name:'A Customer',phone:'+917010499526'}).success).toBe(true)
    expect(loyaltyAdjustmentSchema.safeParse({memberId:1,pointsDelta:25,requestKey:key,reason:'Verified receipt correction'}).success).toBe(true)
    expect(loyaltyAdjustmentSchema.safeParse({memberId:1,pointsDelta:0,requestKey:key,reason:'Invalid zero'}).success).toBe(false)
    expect(loyaltyAdjustmentSchema.safeParse({memberId:1,pointsDelta:25,requestKey:'bad',reason:'Valid reason'}).success).toBe(false)
  })
  it('accepts internal banner links and rejects unsafe CTA schemes before database verification',()=>{
    const banner={heading:'Store update',isEnabled:true,mediaAssetId:12,ctaPath:'/offers'}
    expect(managementSchemas.banners.safeParse(banner).success).toBe(true)
    expect(managementSchemas.banners.safeParse({...banner,mediaAssetId:null}).success).toBe(true)
    expect(managementSchemas.banners.safeParse({...banner,ctaPath:'javascript:alert(1)'}).success).toBe(false)
  })
})

describe('enquiry CSV formula safety',()=>{
  it('quotes fields and neutralizes spreadsheet formulas after leading whitespace',()=>{
    expect(escapeCsvCell('=2+2')).toBe('"\'=2+2"')
    expect(escapeCsvCell('  @SUM(A1:A2)')).toBe('"\'  @SUM(A1:A2)"')
    expect(escapeCsvCell('Name, "quoted"')).toBe('"Name, ""quoted"""')
    expect(escapeCsvCell('safe text')).toBe('"safe text"')
  })
})
