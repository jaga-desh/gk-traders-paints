import { enquirySchema } from '../validators/enquiry.js'
import { success } from '../utils/http.js'

export async function createEnquiry(req, res) {
  const input = enquirySchema.parse(req.body)
  const confirmation = await req.app.locals.store.createEnquiry(input)
  success(res, confirmation, confirmation.duplicate ? 200 : 201)
}
