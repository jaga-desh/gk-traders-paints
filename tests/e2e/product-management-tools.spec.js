import { test,expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'
import { defaultCatalogue } from '../../shared/digitalCatalogue.js'

const json=data=>({contentType:'application/json',body:JSON.stringify({ok:true,data})})
test('published shade associations lead to the same product from Colour Studio and the Visualizer',async({page})=>{
  const shade={slug:'isolated-shade',name:'Isolated swatch',brand:{name:'Fixture brand',slug:'fixture-brand'},hex:'#B1DCEE',family:'Blue'}
  await page.route('**/api/brands',route=>route.fulfill(json([shade.brand])))
  await page.route('**/api/colours**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path.endsWith('/products'))return route.fulfill(json({items:[{slug:'isolated-coating',name:'Isolated linked coating'}],total:1}))
    return route.fulfill(json(path.endsWith('/isolated-shade')?shade:{items:[shade],total:1}))
  })
  await page.goto('/colours')
  await page.getByRole('button',{name:'Preview verified shade Isolated swatch'}).click()
  const product=page.getByRole('link',{name:/Isolated linked coating/})
  await expect(product).toHaveAttribute('href','/products/isolated-coating')
  await page.goto('/visualizer')
  await page.getByRole('button',{name:'By brand',exact:true}).click()
  await page.getByRole('button',{name:/Isolated swatch/}).click()
  await expect(product).toHaveAttribute('href','/products/isolated-coating')
  await expect(product).toHaveAttribute('target','_blank')
  await page.getByRole('button',{name:'Digital palette',exact:true}).click()
  await page.locator('.rv-swatches button').first().click()
  await expect(product).toHaveCount(0)
})

test('calculator can select a published product beyond the first page without inventing missing prices',async({page})=>{
  await page.route('**/api/products?**',route=>{
    const second=new URL(route.request().url()).searchParams.get('page')==='2'
    const items=Array.from({length:second?1:48},(_,i)=>({id:String(second?49:i+1),name:second?'Isolated last product':'Isolated entry '+i,brand:{name:'Fixture brand'},category:{name:'Test'},sizes:['4L'],priceInr:null}))
    return route.fulfill(json({items,total:49}))
  })
  await page.goto('/calculator')
  await page.getByLabel('Published paint product').selectOption('49')
  await expect(page.getByLabel('Published paint product').locator('option:checked')).toContainText('Isolated last product')
  await expect(page.getByText(/Pack sizes: 4L.*Price: Not provided/)).toBeVisible()
})
async function signIn(page,path){
  await page.goto(path)
  await expect(page).toHaveURL('/admin/login')
  await page.getByLabel('Username',{exact:true}).fill('fixture.admin')
  await page.getByLabel('Password',{exact:true}).fill('BrowserFixtureOnly!123')
  await page.getByRole('button',{name:'Sign in securely'}).click()
  await expect(page).toHaveURL(path)
}
async function adminFixture(page,handler){
  await page.route('**/api/**',async route=>{
    const url=new URL(route.request().url()),path=url.pathname.slice(5)
    if(path==='auth/login')return route.fulfill(json({token:'isolated-browser-fixture-token'}))
    if(path==='admin')return route.fulfill(json({user:{id:'1',username:'fixture.admin',role:'admin'},permissions:['catalog:read','products:write','settings:write','media:write']}))
    if(path==='admin/products/options')return route.fulfill(json({brands:[{id:'1',name:'Asian Paints',slug:'asian-paints'}],categories:[{id:'1',name:'Interior paints',slug:'interior-paints'}]}))
    const response=await handler(path,route)
    if(response)return
    return route.fulfill(json({items:[],total:0,page:1,pageSize:20}))
  })
}

test('authorized CSV preview requires confirmation and imports drafts only',async({page})=>{
  let committed=null
  await adminFixture(page,async(path,route)=>{
    if(path==='admin/products/import/preview'){await route.fulfill(json({digest:'a'.repeat(64),valid:true,rows:[{row:2,name:'Isolated fixture paint',slug:'isolated-fixture',brand:'asian-paints',category:'interior-paints',errors:[],status:'draft'}]}));return true}
    if(path==='admin/products/import/commit'){committed=route.request().postDataJSON();await route.fulfill(json({imported:1,ids:['999'],status:'draft'}));return true}
  })
  await signIn(page,'/admin/products')
  await page.getByLabel('Product CSV').setInputFiles({name:'isolated-fixture.csv',mimeType:'text/csv',buffer:Buffer.from('name,slug,sku,brand_slug,category_slug,description,pack_sizes,price_inr,coverage,coverage_source,finish,surface_type\nIsolated fixture paint,isolated-fixture,,asian-paints,interior-paints,,,,,,,')})
  await page.getByRole('button',{name:'Validate and preview import'}).click()
  await expect(page.getByRole('cell',{name:'Valid · draft'})).toBeVisible()
  await mkdir('docs/screenshots/product-catalogue',{recursive:true})
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:950})
    const panel=page.locator('.product-import-panel')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    await panel.screenshot({path:`docs/screenshots/product-catalogue/fixture-import-${width}.png`,animations:'disabled'})
  }
  await expect(page.getByRole('button',{name:'Import as drafts'})).toBeDisabled()
  await page.getByRole('checkbox',{name:/I confirm these are authorized store products/}).check()
  await page.getByRole('button',{name:'Import as drafts'}).click()
  await expect(page.getByText('1 product imported as a draft.',{exact:false})).toBeVisible()
  expect(committed).toMatchObject({confirmed:true,digest:'a'.repeat(64)})
  expect(committed).not.toHaveProperty('status')
})

test('catalogue manager saves drafts, orders selections, previews and explicitly publishes',async({page})=>{
  let state={version:0,draft:{...defaultCatalogue,productIds:['21','22']},published:defaultCatalogue}
  const changes=[]
  await adminFixture(page,async(path,route)=>{
    if(path==='admin/catalogue/config'){
      if(route.request().method()==='POST'){
        const input=route.request().postDataJSON();changes.push(input)
        state={version:state.version+1,draft:input.config,published:input.action==='publish'?input.config:state.published}
      }
      await route.fulfill(json(state));return true
    }
    if(path==='admin/products'){await route.fulfill(json({items:[{id:'21',name:'Isolated fixture A'},{id:'22',name:'Isolated fixture B'}],total:2}));return true}
    if(path==='admin/catalogue/preview'){
      const order=route.request().postDataJSON().config.productIds
      await route.fulfill(json({items:order.map(id=>({id,name:'Isolated fixture '+(id==='21'?'A':'B'),brand:{name:'Asian Paints'},category:{name:'Interior paints'}})),total:order.length}))
      return true
    }
  })
  await signIn(page,'/admin/catalogue')
  await page.getByLabel('Catalogue title',{exact:true}).fill('Isolated browser catalogue')
  await page.getByLabel('Product inclusion').selectOption('selected')
  await page.getByRole('button',{name:'Move product 22 up'}).click()
  await page.getByRole('button',{name:'Add catalogue section'}).click()
  await page.getByLabel('Section title').fill('Interior collection')
  await page.getByRole('combobox',{name:'Brand',exact:true}).selectOption('asian-paints')
  await page.getByText('Preview catalogue draft',{exact:true}).click()
  await expect(page.getByRole('heading',{name:'Isolated browser catalogue'})).toBeVisible()
  await expect(page.locator('.catalogue-admin-preview strong').first()).toHaveText('Isolated fixture B')
  await page.getByRole('button',{name:'Save catalogue draft'}).click()
  await expect(page.getByText('Catalogue draft saved.')).toBeVisible()
  expect(changes[0]).toMatchObject({action:'draft',config:{productIds:['22','21'],mode:'selected'}})
  await page.getByRole('button',{name:'Publish catalogue',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'Confirm catalogue publication'})).toBeVisible()
  await page.getByRole('button',{name:'Confirm catalogue publication',exact:true}).click()
  await expect(page.getByText('Catalogue published.',{exact:true})).toBeVisible()
  expect(changes[1].action).toBe('publish')
  await mkdir('docs/screenshots/product-catalogue',{recursive:true})
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:950})
    await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    expect(await page.locator('.catalogue-admin-panel .admin-table-scroll').evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true)
    await page.screenshot({path:`docs/screenshots/product-catalogue/fixture-catalogue-admin-${width}.png`,fullPage:true})
  }
})

test('admin previews the selected product data and explicitly confirms publication',async({page})=>{
  let submitted
  await adminFixture(page,async(path,route)=>{
    if(path==='admin/products'&&route.request().method()==='POST'){
      submitted=route.request().postDataJSON()
      await route.fulfill(json({id:'21',status:submitted.status}))
      return true
    }
  })
  await signIn(page,'/admin/products')
  await page.getByRole('button',{name:'New product',exact:true}).click()
  await page.getByLabel('Product name').fill('Isolated preview fixture')
  await page.getByLabel('Stable URL slug').fill('isolated-preview-fixture')
  await page.getByLabel('Category ID').selectOption('1')
  await page.getByLabel('Brand ID').selectOption('1')
  await page.getByLabel('Description',{exact:true}).fill('Browser test only')
  await page.getByLabel('Packaging sizes (one per line)').fill('1L\n4L')
  await page.getByLabel('Verified coverage').fill('Isolated coverage fixture')
  await page.getByLabel('Price in INR').fill('15.50')
  await page.getByLabel('Track stock',{exact:true}).check()
  await page.getByText('Preview product before publishing').click()
  await expect(page.getByText('Price: INR 15.50')).toBeVisible()
  await page.getByLabel('Publication status').selectOption('published')
  await page.getByRole('button',{name:'Save record',exact:true}).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(submitted).toBeUndefined()
  await page.getByRole('button',{name:'Confirm publish',exact:true}).click()
  await expect(page.getByText('Changes saved to the store database.')).toBeVisible()
  expect(submitted).toMatchObject({brandId:1,categoryId:1,status:'published',description:'Browser test only',priceInr:'15.50',coverage:'Isolated coverage fixture',packaging:['1L','4L'],stockTrackingEnabled:true})
})

test('product image upload links only after an authorized upload response',async({page})=>{
  let association
  await adminFixture(page,async(path,route)=>{
    if(path==='uploads'){
      expect(route.request().headers()['content-type']).toContain('multipart/form-data')
      await route.fulfill(json({id:'41'}))
      return true
    }
    if(path==='admin/media/41/associate'){
      association=route.request().postDataJSON()
      await route.fulfill(json({assetId:'41'}))
      return true
    }
  })
  await signIn(page,'/admin/media')
  const png=await sharp({create:{width:6,height:6,channels:3,background:'#E08245'}}).png().toBuffer()
  await page.getByLabel('Image file').setInputFiles({name:'isolated.png',mimeType:'image/png',buffer:png})
  await page.getByLabel('Content record ID (optional)').fill('21')
  await page.getByLabel('Alternative text').fill('Isolated image fixture')
  await page.getByLabel('Set as primary product image').check()
  await page.getByRole('button',{name:'Upload image'}).click()
  await expect(page.getByText('Image uploaded and associated with the selected content.')).toBeVisible()
  expect(association).toMatchObject({entityType:'product',entityId:21,isPrimary:true,altText:'Isolated image fixture'})
})
