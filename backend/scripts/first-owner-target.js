export function assertCloudFirstOwnerTarget(config){
  if(config.DB_TLS!=='true'||config.DB_HOST!=='gateway01.ap-southeast-1.prod.aws.tidbcloud.com'||
    Number(config.DB_PORT)!==4000||config.DB_NAME!=='gk_traders_paints'||
    !/^2suzMtMcdCXCuYG\.gk_app$/.test(config.DB_USER)){
    throw new Error('Unexpected production cloud owner target.')
  }
}
