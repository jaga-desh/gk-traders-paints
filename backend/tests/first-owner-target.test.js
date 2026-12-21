import { describe,expect,it } from 'vitest'
import { assertCloudFirstOwnerTarget } from '../scripts/first-owner-target.js'

const production={DB_HOST:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',DB_PORT:4000,DB_NAME:'gk_traders_paints',DB_USER:'2suzMtMcdCXCuYG.gk_app',DB_TLS:'true'}

describe('cloud first-owner target guard',()=>{
  it('accepts only the restricted production runtime identity',()=>{
    expect(()=>assertCloudFirstOwnerTarget(production)).not.toThrow()
    expect(()=>assertCloudFirstOwnerTarget({...production,DB_USER:'2ruqCp8ub6sfqC2.gk_app'})).toThrow()
    expect(()=>assertCloudFirstOwnerTarget({...production,DB_USER:'2suzMtMcdCXCuYG.root'})).toThrow()
    expect(()=>assertCloudFirstOwnerTarget({...production,DB_TLS:'false'})).toThrow()
    expect(()=>assertCloudFirstOwnerTarget({...production,DB_NAME:'gk_restore_rehearsal_20261220'})).toThrow()
  })
})
