import { z } from 'zod'

const text = max => z.string().trim().min(1).max(max)
const optional = max => z.string().trim().max(max).optional().transform(value => value || undefined)
const id = z.string().regex(/^[1-9]\d{0,19}$/)
const quantity = z.number().finite().min(0).max(1_000_000)
const email = z.email().max(254)
const phone = z.string().trim().regex(/^\+?[\d ()-]{7,25}$/).refine(value => /^[1-9]\d{6,14}$/.test(value.replace(/\D/g, '')))
const colour = z.object({
  name: optional(140), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  family: optional(100), palette: optional(100), shadeCode: optional(100), verified: z.boolean().optional()
}).strict()
const product = z.object({
  id, name: optional(180), brand: optional(140), category: optional(140),
  size: optional(80), variant: optional(140), colour: optional(140)
}).strict()
const estimate = z.object({
  name: optional(100), mode: optional(40), rooms: z.number().int().min(0).max(100).optional(),
  length: quantity.optional(), width: quantity.optional(), height: quantity.optional(),
  grossArea: quantity.optional(), deductionArea: quantity.optional(), netArea: quantity.optional(),
  paintLitres: quantity.optional(), primerLitres: quantity.optional(), coverage: quantity.optional(),
  coats: z.number().int().min(1).max(20).optional(), packaging: optional(300),
  estimatedCost: z.number().finite().min(0).max(100_000_000).optional(), notes: optional(500)
}).strict()
const offer = z.object({ id, title: optional(180), product: optional(180), brand: optional(140), coupon: optional(80), validity: optional(120) }).strict()
const project = z.object({
  productName: optional(180), brand: optional(140), category: optional(140),
  colourName: optional(140), colourHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  paintLitres: quantity.optional(), primerLitres: quantity.optional(),
  budget: z.number().finite().min(0).max(100_000_000).optional()
}).strict()

export const enquiryTypes = [
  'general','product','quotation','colour','calculator','offer','waterproofing','bulk','painter','other'
]

export const enquirySchema = z.object({
  requestKey: z.uuid(), name: text(120), contactMethod: z.enum(['phone','email','whatsapp']),
  phone: phone.optional(), email: email.optional(), alternativeContact: optional(254),
  preferredContactTime: optional(120), type: z.enum(enquiryTypes), message: text(2000),
  projectDetails: optional(2000), project: project.optional(), product: product.optional(), colour: colour.optional(),
  estimate: estimate.optional(), offer: offer.optional(), website: z.literal('').optional()
}).strict().superRefine((value, context) => {
  if (value.contactMethod === 'email' && !value.email) context.addIssue({ code: 'custom', path: ['email'], message: 'Email is required for email contact.' })
  if (value.contactMethod !== 'email' && !value.phone) context.addIssue({ code: 'custom', path: ['phone'], message: 'Phone number is required for phone or WhatsApp contact.' })
})
