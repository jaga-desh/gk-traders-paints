import { randomBytes, randomUUID } from 'node:crypto'
import { database, withTransaction } from '../config/database.js'
import { ApiError } from '../utils/http.js'
import { audit, requireFeatureSchema } from '../models/admin-store.js'

const code = () => randomBytes(10).toString('hex').toUpperCase()

export async function listPublicRewards() {
  await requireFeatureSchema()
  const [rewards] = await database().execute(`SELECT id,name,description,points_cost AS pointsCost
    FROM loyalty_rewards WHERE status='active' ORDER BY points_cost,name LIMIT 50`)
  return { rewards, enrollmentAvailable:true }
}

export async function registerLoyaltyMember(input) {
  await requireFeatureSchema()
  const normalizedPhone='+'+input.phone.replace(/\D/g,'')
  return withTransaction(database(),async connection=>{
    const membershipCode=code()
    try {
      const [result]=await connection.execute(`INSERT INTO loyalty_members(membership_code,full_name,phone,email)
        VALUES (?,?,?,?)`,[membershipCode,input.name,normalizedPhone,input.email||null])
      await audit(connection,null,'loyalty_member_registered','loyalty_members',result.insertId,{membershipCode})
      return {membershipCode,pointsBalance:0,status:'active'}
    } catch(error) {
      if(error.code==='ER_DUP_ENTRY')throw new ApiError(409,'LOYALTY_MEMBER_EXISTS','A membership is already registered for this phone number.')
      throw error
    }
  })
}

export async function adjustLoyaltyPoints(input,actor) {
  await requireFeatureSchema()
  return withTransaction(database(),async connection=>{
    const [replayed]=await connection.execute('SELECT id,member_id,points_delta,reason FROM loyalty_transactions WHERE request_key=? LIMIT 1 FOR UPDATE',[input.requestKey])
    if(replayed.length){
      if(String(replayed[0].member_id)!==String(input.memberId)||BigInt(replayed[0].points_delta)!==BigInt(input.pointsDelta)||replayed[0].reason!==input.reason)throw new ApiError(409,'LOYALTY_REQUEST_KEY_REUSED','This transaction key was already used for a different points adjustment.')
      return {id:String(replayed[0].id),memberId:String(replayed[0].member_id),pointsDelta:Number(replayed[0].points_delta),duplicate:true}
    }
    const [[member]]=await connection.execute('SELECT id,status,points_balance FROM loyalty_members WHERE id=? FOR UPDATE',[input.memberId])
    if(!member||member.status!=='active')throw new ApiError(404,'LOYALTY_MEMBER_UNAVAILABLE','Choose an active loyalty member.')
    const delta=BigInt(input.pointsDelta),balance=BigInt(member.points_balance)
    if(balance+delta<0n)throw new ApiError(422,'LOYALTY_BALANCE_TOO_LOW','The adjustment cannot make the points balance negative.')
    if(balance+delta>18446744073709551615n)throw new ApiError(422,'LOYALTY_BALANCE_LIMIT','The points balance is at its storage limit.')
    await connection.execute('UPDATE loyalty_members SET points_balance=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[(balance+delta).toString(),member.id])
    const [result]=await connection.execute(`INSERT INTO loyalty_transactions
      (member_id,request_key,kind,points_delta,actor_id,reason) VALUES (?,?,'adjustment',?,?,?)`,
    [member.id,input.requestKey,String(delta),actor.id,input.reason])
    await audit(connection,actor.id,'loyalty_points_adjusted','loyalty_members',member.id,{delta:String(delta),reason:input.reason})
    return {id:String(result.insertId),memberId:String(member.id),pointsDelta:Number(delta),balance:String(balance+delta),duplicate:false}
  })
}

export async function createLoyaltyRedemption(input,actor) {
  await requireFeatureSchema()
  return withTransaction(database(),async connection=>{
    const [replayed]=await connection.execute('SELECT id,member_id,reward_id,points_spent,status FROM loyalty_redemptions WHERE request_key=? LIMIT 1 FOR UPDATE',[input.requestKey])
    if(replayed.length){
      if(String(replayed[0].member_id)!==String(input.memberId)||String(replayed[0].reward_id)!==String(input.rewardId))throw new ApiError(409,'LOYALTY_REQUEST_KEY_REUSED','This redemption key was already used for a different request.')
      return {...replayed[0],id:String(replayed[0].id),duplicate:true}
    }
    const [[member]]=await connection.execute('SELECT id,status,points_balance FROM loyalty_members WHERE id=? FOR UPDATE',[input.memberId])
    if(!member||member.status!=='active')throw new ApiError(404,'LOYALTY_MEMBER_UNAVAILABLE','Choose an active loyalty member.')
    const [[reward]]=await connection.execute("SELECT id,points_cost FROM loyalty_rewards WHERE id=? AND status='active' FOR UPDATE",[input.rewardId])
    if(!reward)throw new ApiError(404,'LOYALTY_REWARD_UNAVAILABLE','Choose an active reward.')
    const balance=BigInt(member.points_balance),cost=BigInt(reward.points_cost)
    if(balance<cost)throw new ApiError(422,'LOYALTY_POINTS_INSUFFICIENT','This member does not have enough points for that reward.')
    const [redemption]=await connection.execute(`INSERT INTO loyalty_redemptions
      (member_id,reward_id,request_key,points_spent,created_by) VALUES (?,?,?,?,?)`,[member.id,input.rewardId,input.requestKey,cost.toString(),actor.id])
    await connection.execute('UPDATE loyalty_members SET points_balance=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[(balance-cost).toString(),member.id])
    await connection.execute(`INSERT INTO loyalty_transactions(member_id,redemption_id,request_key,kind,points_delta,actor_id,reason)
      VALUES (?,?,?,'redeem',?,?,?)`,[member.id,redemption.insertId,randomUUID(),(-cost).toString(),actor.id,'Reward redemption'])
    await audit(connection,actor.id,'loyalty_reward_redeemed','loyalty_redemptions',redemption.insertId,{memberId:String(member.id),rewardId:String(input.rewardId),points:cost.toString()})
    return {id:String(redemption.insertId),memberId:String(member.id),rewardId:String(input.rewardId),pointsSpent:Number(cost),status:'pending',duplicate:false}
  })
}

export async function updateRedemption(id,status,actor) {
  if(!/^[1-9]\d*$/.test(String(id))||!['fulfilled','cancelled'].includes(status))throw new ApiError(400,'INVALID_REDEMPTION','Choose a valid redemption action.')
  await requireFeatureSchema()
  return withTransaction(database(),async connection=>{
    const [[redemption]]=await connection.execute('SELECT * FROM loyalty_redemptions WHERE id=? FOR UPDATE',[id])
    if(!redemption)throw new ApiError(404,'REDEMPTION_NOT_FOUND','This reward redemption is unavailable.')
    if(redemption.status!=='pending')throw new ApiError(409,'REDEMPTION_ALREADY_FINAL','This redemption has already been finalized.')
    if(status==='cancelled'){
      const [[member]]=await connection.execute('SELECT points_balance FROM loyalty_members WHERE id=? FOR UPDATE',[redemption.member_id])
      const balance=BigInt(member.points_balance)+BigInt(redemption.points_spent)
      await connection.execute('UPDATE loyalty_members SET points_balance=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[balance.toString(),redemption.member_id])
      await connection.execute(`INSERT INTO loyalty_transactions(member_id,redemption_id,request_key,kind,points_delta,actor_id,reason)
        VALUES (?,?,?,'refund',?,?,?)`,[redemption.member_id,redemption.id,randomUUID(),String(redemption.points_spent),actor.id,'Cancelled reward redemption'])
    }
    await connection.execute('UPDATE loyalty_redemptions SET status=?,fulfilled_by=?,updated_at=UTC_TIMESTAMP(3) WHERE id=?',[status,actor.id,id])
    await audit(connection,actor.id,'loyalty_redemption_'+status,'loyalty_redemptions',Number(id),{})
    return {id:String(id),status}
  })
}

export async function getLoyaltyRules() {
  await requireFeatureSchema()
  const [[rules]] = await database().execute('SELECT points_per_1000_inr AS pointsPer1000Inr,minimum_purchase_inr AS minimumPurchaseInr,enabled,requires_verified_purchase AS requiresVerifiedPurchase FROM loyalty_rules WHERE id=1')
  return {...rules,accrualAvailable:false,accrualReason:'Points cannot be awarded until a verified purchase source is integrated.'}
}

export async function saveLoyaltyRules(input,actor) {
  await requireFeatureSchema()
  return withTransaction(database(),async connection=>{
    await connection.execute(`UPDATE loyalty_rules SET points_per_1000_inr=?,minimum_purchase_inr=?,enabled=?,requires_verified_purchase=1,updated_by=? WHERE id=1`,
      [input.pointsPer1000Inr,input.minimumPurchaseInr,Number(input.enabled),actor.id])
    await audit(connection,actor.id,'loyalty_rules_updated','loyalty_rules',1,{enabled:input.enabled,requiresVerifiedPurchase:true})
    return {pointsPer1000Inr:input.pointsPer1000Inr,minimumPurchaseInr:input.minimumPurchaseInr,enabled:input.enabled,
      requiresVerifiedPurchase:true,accrualAvailable:false,accrualReason:'Points cannot be awarded until a verified purchase source is integrated.'}
  })
}
