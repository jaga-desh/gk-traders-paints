import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'

const output = 'docs/screenshots/room-visualizer'
const assets = 'frontend/public/images/visualizer/'
mkdirSync(output,{recursive:true})
const preview = page => page.locator('.rv-frame canvas').first()
const button = (page,name) => page.getByRole('button',{name,exact:true})
const pick = page => page.locator('input[type=file]')
const open = async page => {
  await page.goto('/visualizer')
  await expect(preview(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function stats(page, regions) {
  return page.locator('.rv-frame').evaluate((el,regions) => {
    const [painted,original] = [...el.querySelectorAll('canvas')].map(canvas => canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height))
    const result = {}
    for (const [name,[x,y,w,h]] of Object.entries(regions)) {
      let count = 0
      for (let j=y;j<y+h;j++) for (let i=x;i<x+w;i++) {
        const n = (j*original.width+i)*4
        if ([0,1,2].some(c=>original.data[n+c]!==painted.data[n+c])) count++
      }
      result[name] = count / (w*h)
    }
    return result
  },regions)
}

const samples = {
  studio:{ wall:[345,155,110,225], furniture:[504,440,141,83], floor:[830,760,330,60], artwork:[600,60,210,300] },
  lounge:{ wall:[40,40,260,156], furniture:[1180,600,90,108], floor:[442,721,355,80], artwork:[360,88,307,218] }
}
for (const [name,regions] of Object.entries(samples)) {
  test('local DeepLab inference and pixel checks on '+name, async ({page,context}) => {
    test.setTimeout(100000)
    const errors=[], requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    context.on('request',req => requests.push({url:req.url(),method:req.method()}))
    await open(page)
    if(name==='studio') {
      await pick(page).setInputFiles(assets+name+'.jpg')
    } else {
      await page.evaluate(async () => {
        const file = new File([await (await fetch('/images/visualizer/lounge.jpg')).blob()],'private-room.jpg',{type:'image/jpeg'})
        const dataTransfer = new DataTransfer()
        dataTransfer.items.add(file)
        document.querySelector('.rv-page').dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}))
      })
    }
    await expect(page.getByText('Detecting walls…')).toBeVisible({timeout:40000})
    await expect(button(page,'Remove photo')).toBeVisible({timeout:55000})
    await expect(page.locator('.rv-error')).toHaveCount(0)
    expect(requests.some(r=>r.url.endsWith('group1-shard3of3'))).toBeTruthy()
    expect(requests.filter(r=>r.method!=='GET'||!/^https?:\/\/(localhost|127\.0\.0\.1):\d+\//.test(r.url)||r.url.includes('private-room'))).toEqual([])
    const metrics = await stats(page,{...regions,all:[0,0,1280,840]})
    console.log(name,JSON.stringify(metrics))
    expect(metrics.wall).toBeGreaterThan(.9)
    expect(metrics.furniture).toBeLessThan(.05)
    expect(metrics.floor).toBeLessThan(.05)
    expect(metrics.artwork).toBeLessThan(.15)
    expect(metrics.all).toBeGreaterThan(.1)
    expect(metrics.all).toBeLessThan(.8)
    await page.getByRole('slider',{name:'Before and after'}).press('Home')
    await page.locator('.rv-frame').screenshot({path:output+'/'+name+'-inference.png'})
    if (name==='lounge') {
      await button(page,'Outline').click()
      const canvas = page.locator('.rv-edit')
      const box = await canvas.boundingBox()
      for (const [x,y] of [[347,76],[684,76],[686,412],[350,413]]) {
        await canvas.click({position:{x:x*box.width/1280,y:y*box.height/840}})
      }
      await button(page,'Erase inside').click()
      const corrected = await stats(page,regions)
      expect(corrected.artwork).toBe(0)
      expect(corrected.wall).toBe(metrics.wall)
      await page.locator('.rv-frame').screenshot({path:output+'/lounge-corrected.png'})
    }
    const [download] = await Promise.all([page.waitForEvent('download'),button(page,'Save PNG').click()])
    const png=sharp(await download.path())
    const meta = await png.metadata()
    expect([meta.width,meta.height,meta.format,meta.exif]).toEqual([1280,840,'png',undefined])
    const [left,top]=regions.wall
    const pixel = await png.extract({left,top,width:1,height:1}).removeAlpha().raw().toBuffer()
    expect(pixel[1]).toBeGreaterThan(pixel[0]+40)
    await button(page,'Remove photo').click()
    await expect(preview(page)).toHaveCount(0)
    expect(errors).toEqual([])
  })
}

test('editor corrects masks and keeps wall colours independent through history and reset', async ({page})=>{
  await open(page)
  const region = { patch:[370,240,10,10], other:[890,130,10,10] }
  const rgb = () => preview(page).evaluate(c => [...c.getContext('2d').getImageData(370,240,1,1).data])
  const teal = await rgb()
  const move = async (x,y) => {
    const canvas=page.locator('.rv-edit')
    const box=await canvas.boundingBox()
    await canvas.click({position:{x:x*box.width/1280,y:y*box.height/840}})
  }
  await button(page,'Erase').click()
  await move(375,245)
  expect((await stats(page,region)).patch).toBe(0)
  await button(page,'Brush').click()
  await move(375,245)
  expect(await rgb()).toEqual(teal)
  await button(page,'Add wall').click()
  for(const [x,y] of [[350,205],[460,205],[460,300],[350,300]])await move(x,y)
  await button(page,'Fill outline').click()
  const clay=await rgb()
  expect(clay[0]).toBeGreaterThan(clay[1])
  await button(page,'Undo').click()
  expect(await rgb()).toEqual(teal)
  await button(page,'Redo').click()
  expect(await rgb()).toEqual(clay)
  await button(page,'Wall 1').click()
  await page.getByRole('button',{name:/Lavender ·/}).click()
  expect(await rgb()).toEqual(clay)
  await button(page,'Reset preview').click()
  expect(await rgb()).toEqual(teal)
  await expect(button(page,'Wall 2')).toHaveCount(0)
})

test('responsive preview, private file validation and catalogue/WhatsApp integration', async ({page})=>{
  const json = data => ({json:{ok:true,data}})
  const brand = {name:'Fixture Paints',slug:'fixture'}
  await page.route('**/api/settings',route=>route.fulfill(json({business:{whatsapp:'917010499526',whatsappEnabled:true}})))
  await page.route('**/api/brands',route=>route.fulfill(json([brand])))
  await page.route('**/api/colours?**',route=>{
    const found = new URL(route.request().url()).searchParams.get('brand')==='fixture'
    return route.fulfill(json({items:found?[{slug:'sea',hex:'#508876',code:'F-01',name:'Sea & Salt',brand}]:[],total:Number(found)}))
  })
  await open(page)
  for(const [width,height] of [[1440,1050],[768,1024],[320,760],[390,844]]){
    await page.setViewportSize({width,height})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({path:output+'/'+width+'.png',fullPage:width<1000})
  }
  await pick(page).setInputFiles({name:'fake.jpg',mimeType:'image/jpeg',buffer:Buffer.from('<svg/>')})
  await expect(page.getByRole('alert')).toContainText('valid JPEG')
  await expect(preview(page)).toBeVisible()
  await button(page,'By brand').click()
  await expect(page.getByText(/No verified shades/)).toBeVisible()
  await page.getByLabel('Paint brand').selectOption('fixture')
  await page.getByRole('button',{name:/Sea & Salt/}).click()
  const link = new URL(await page.locator('.rv-panel .whatsapp').getAttribute('href'))
  expect(link.pathname).toBe('/917010499526')
  expect(link.searchParams.get('text')).toContain('Fixture Paints Sea & Salt F-01 #508876')
  expect(link.searchParams.get('text')).not.toContain('fake.jpg')
})
