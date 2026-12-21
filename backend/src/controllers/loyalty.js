import { ApiError, success } from '../utils/http.js'
import { loyaltyAdjustmentSchema, loyaltyRedemptionSchema, loyaltyRulesSchema, loyaltyRegistrationSchema } from '../validators/admin-management.js'
import { adjustLoyaltyPoints, createLoyaltyRedemption, getLoyaltyRules, listPublicRewards, registerLoyaltyMember, saveLoyaltyRules, updateRedemption } from '../services/loyalty.js'

export async function publicRewards(req,res){
  try { success(res,await listPublicRewards()) }
  catch(error){
    if(['FEATURE_SCHEMA_UNAVAILABLE','DATABASE_UNAVAILABLE'].includes(error?.code))return success(res,{status:'unavailable',rewards:[],enrollmentAvailable:false})
    throw error
  }
}
export async function publicLoyaltyRegistration(req,res){
  const parsed=loyaltyRegistrationSchema.safeParse(req.body)
  if(!parsed.success)throw new ApiError(400,'INVALID_LOYALTY_REGISTRATION','Review the membership details and try again.')
  const digits=parsed.data.phone.replace(/\D/g,'')
  if(digits.length<7||digits.length>15)throw new ApiError(400,'INVALID_PHONE','Enter a valid phone number.')
  success(res,await registerLoyaltyMember(parsed.data),201)
}
export async function adminAdjustPoints(req,res){
  const parsed=loyaltyAdjustmentSchema.safeParse(req.body)
  if(!parsed.success)throw new ApiError(400,'INVALID_POINTS_ADJUSTMENT','Provide a member, non-zero points adjustment, unique request key and reason.')
  success(res,await adjustLoyaltyPoints(parsed.data,req.user))
}
export async function adminCreateRedemption(req,res){
  const parsed=loyaltyRedemptionSchema.safeParse(req.body)
  if(!parsed.success)throw new ApiError(400,'INVALID_REDEMPTION','Choose a member, active reward and unique request key.')
  success(res,await createLoyaltyRedemption(parsed.data,req.user),201)
}
export async function adminUpdateRedemption(req,res){
  if(!['fulfilled','cancelled'].includes(req.body?.status))throw new ApiError(400,'INVALID_REDEMPTION','Choose fulfilled or cancelled.')
  success(res,await updateRedemption(req.params.id,req.body.status,req.user))
}
export async function adminGetLoyaltyRules(req,res){success(res,await getLoyaltyRules())}
export async function adminSaveLoyaltyRules(req,res){
  const parsed=loyaltyRulesSchema.safeParse(req.body)
  if(!parsed.success)throw new ApiError(400,'INVALID_LOYALTY_RULE','Enter a valid points rule.')
  success(res,await saveLoyaltyRules(parsed.data,req.user))
}
