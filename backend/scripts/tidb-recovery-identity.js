export const recoveryTarget=Object.freeze({
  instance:'gk-restore-test-20261220',instanceId:'10099920756668646761',
  host:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',port:4000,user:'2ruqCp8ub6sfqC2.root',
  productionInstance:'gk-traders-paints',productionInstanceId:'10442833085657937003',productionUser:'2suzMtMcdCXCuYG.root'
})

export function verifyRecoveryIdentity({host,port,user,authenticatedAccount,serverVersion,tlsAuthorized,cipher}){
  if(host!==recoveryTarget.host||Number(port)!==recoveryTarget.port||user!==recoveryTarget.user||
     user===recoveryTarget.productionUser||!String(authenticatedAccount||'').startsWith(recoveryTarget.user+'@')||
     !String(serverVersion||'').includes('TiDB')||tlsAuthorized!==true||!cipher){
    return {verified:false,reason:'RECOVERY_INSTANCE_IDENTITY_MISMATCH'}
  }
  return {verified:true,instance:recoveryTarget.instance,instanceId:recoveryTarget.instanceId,independentIdSource:'owner-verified Connect endpoint and cluster-prefixed authenticated root identity'}
}

export function isRestoredApplicationSchema({schema,tableNames}){
  const expected=['admin_role_permissions','admin_sessions','admins','audit_logs','blog_categories','blog_posts','bookings','brands','business_settings','categories','colour_collection_items','colour_collections','colour_palettes','colour_products','colours','comparison_gallery','customers','enquiries','enquiry_internal_notes','inventory_adjustments','loyalty_accounts','loyalty_transactions','media_asset_links','media_assets','media_chunks','offer_brands','offer_categories','offer_products','offers','palette_colours','phase12_schema_reconciliations','phase13_admin_migrations','product_documents','product_images','product_packaging_sizes','product_sizes','product_variants','products','rewards','roles','schema_migrations','users','visualizer_uploads','website_settings'].sort()
  const actual=Array.isArray(tableNames)?tableNames.slice().sort():[]
  return schema==='gk_traders_paints'&&actual.length===44&&actual.every((name,index)=>name===expected[index])
}
