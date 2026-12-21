import { describe,it,expect } from 'vitest'
import { recoveryTarget,verifyRecoveryIdentity,isRestoredApplicationSchema } from '../scripts/tidb-recovery-identity.js'

const valid={host:recoveryTarget.host,port:4000,user:recoveryTarget.user,
  authenticatedAccount:recoveryTarget.user+'@%',serverVersion:'8.0.11-TiDB-v8.5.3-serverless',
  tlsAuthorized:true,cipher:'TLS_AES_128_GCM_SHA256'}

describe('TiDB snapshot recovery instance guard',()=>{
  it('accepts the pinned recovery cluster even when restored production schema names exist',()=>{
    const schemas=['gk_test_tidb_20261219','gk_traders_paints']
    expect(schemas).toContain('gk_traders_paints')
    expect(verifyRecoveryIdentity(valid)).toMatchObject({verified:true,instanceId:recoveryTarget.instanceId})
  })
  it('rejects the verified production cluster-prefixed account',()=>{
    expect(verifyRecoveryIdentity({...valid,user:recoveryTarget.productionUser,
      authenticatedAccount:recoveryTarget.productionUser+'@%'})).toEqual({verified:false,reason:'RECOVERY_INSTANCE_IDENTITY_MISMATCH'})
  })
  it('rejects a hostname mismatch even when schema names match',()=>{
    expect(verifyRecoveryIdentity({...valid,host:'production-gateway.tidbcloud.com'}).verified).toBe(false)
  })
  it('fails closed when independent account or TLS evidence is missing',()=>{
    expect(verifyRecoveryIdentity({...valid,authenticatedAccount:'',tlsAuthorized:false}).verified).toBe(false)
  })
  it('recognizes the restored application schema by all 44 expected table names',()=>{
    const tableNames='admin_role_permissions admin_sessions admins audit_logs blog_categories blog_posts bookings brands business_settings categories colour_collection_items colour_collections colour_palettes colour_products colours comparison_gallery customers enquiries enquiry_internal_notes inventory_adjustments loyalty_accounts loyalty_transactions media_asset_links media_assets media_chunks offer_brands offer_categories offer_products offers palette_colours phase12_schema_reconciliations phase13_admin_migrations product_documents product_images product_packaging_sizes product_sizes product_variants products rewards roles schema_migrations users visualizer_uploads website_settings'.split(' ')
    expect(isRestoredApplicationSchema({schema:'gk_traders_paints',tableNames})).toBe(true)
    expect(isRestoredApplicationSchema({schema:'gk_test_tidb_20261219',tableNames})).toBe(false)
  })
  it('rejects a same-sized schema when any baseline table differs',()=>{
    const tableNames=Array.from({length:44},(_,index)=>`table_${index}`)
    expect(isRestoredApplicationSchema({schema:'gk_traders_paints',tableNames})).toBe(false)
  })
})
