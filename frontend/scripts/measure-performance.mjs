import { chromium } from '@playwright/test'
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { performance } from 'node:perf_hooks'

const label=process.argv[2]
if(!['before','after','continuation-before','continuation-after'].includes(label))throw Error('Pass a supported measurement label')
const root=resolve(import.meta.dirname,'../..')
const output=join(root,'docs/performance')
const screenshots=join(root,'docs/screenshots/performance')
await mkdir(output,{recursive:true})
await mkdir(screenshots,{recursive:true})
const assets=await readdir(join(root,'frontend/dist/assets'))
const js=await Promise.all(assets.filter(name=>name.endsWith('.js')).map(async name=>{
  const bytes=await readFile(join(root,'frontend/dist/assets',name))
  return {name,bytes:bytes.length,gzipBytes:gzipSync(bytes).length}
}))
js.sort((a,b)=>b.bytes-a.bytes)
const browser=await chromium.launch({channel:'chrome',headless:true})
const base='http://127.0.0.1:4173'
const pages=[]
async function measure(path,width,height,shot=false){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'})
  const page=await context.newPage()
  const cdp=await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  await page.addInitScript(()=>{
    window.__perf={lcp:0,cls:0,shifts:[]}
    new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__perf.lcp=entry.startTime}).observe({type:'largest-contentful-paint',buffered:true})
    new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput){
      window.__perf.cls+=entry.value
      if(entry.value>.02)window.__perf.shifts.push({value:entry.value,sources:entry.sources?.map(source=>({selector:source.node?.className?.toString?.()?.slice(0,100)||source.node?.tagName,previousRect:source.previousRect,currentRect:source.currentRect}))})
    }}).observe({type:'layout-shift',buffered:true})
  })
  await page.goto(base+path,{waitUntil:'load'})
  await page.waitForTimeout(1600)
  const timings=await page.evaluate(()=>{
    const nav=performance.getEntriesByType('navigation')[0]
    const resources=performance.getEntriesByType('resource')
    return {
      lcpMs:window.__perf.lcp,cls:window.__perf.cls,shifts:window.__perf.shifts,
      domContentLoadedMs:nav.domContentLoadedEventEnd,loadMs:nav.loadEventEnd,
      transferBytes:resources.reduce((sum,item)=>sum+item.transferSize,nav.transferSize),
      jsTransferBytes:resources.filter(item=>new URL(item.name).pathname.endsWith('.js')).reduce((sum,item)=>sum+item.transferSize,0),
      resourceCount:resources.length,
      tfjsRequested:resources.some(item=>/tfjs|deeplab|group1-shard|\.wasm/.test(item.name))
    }
  })
  const metrics=await cdp.send('Performance.getMetrics')
  const heap=metrics.metrics.find(item=>item.name==='JSHeapUsedSize')?.value
  if(shot)await page.screenshot({path:join(screenshots,`${label}-${path==='/'?'home':path.slice(1)}-${width}.png`),fullPage:true,animations:'disabled'})
  pages.push({path,width,...timings,jsHeapBytes:heap})
  await context.close()
}
for(const path of ['/','/products','/catalogue','/visualizer'])await measure(path,390,844,path==='/'||path==='/visualizer')
await measure('/',1440,900,true)
const api={}
for(const path of ['/api/health/ready','/api/categories','/api/brands','/api/products','/api/catalogue/products']){
  const samples=[]
  for(let index=0;index<5;index++){
    const start=performance.now()
    const response=await fetch(base+path)
    await response.arrayBuffer()
    samples.push({ms:performance.now()-start,status:response.status})
  }
  samples.sort((a,b)=>a.ms-b.ms)
  api[path]={medianMs:samples[2].ms,status:samples[2].status}
}
let ai
{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'})
  const page=await context.newPage()
  const modelRequests=[]
  context.on('requestfinished',request=>{if(/deeplab|group1-shard|\.wasm/.test(request.url()))modelRequests.push(request)})
  await page.goto(base+'/visualizer',{waitUntil:'load'})
  await page.locator('input[type=file]').waitFor({state:'attached'})
  const before=await page.evaluate(()=>performance.getEntriesByType('resource').length)
  await page.evaluate(value=>{window.__perfStart=value},before)
  const start=performance.now()
  await page.locator('input[type=file]').setInputFiles(join(root,'frontend/public/images/visualizer/lounge.jpg'))
  try{
    await page.getByRole('button',{name:'Remove photo'}).waitFor({timeout:110000})
    const resources=await page.evaluate(()=>performance.getEntriesByType('resource').slice(window.__perfStart||0).map(item=>({name:item.name,bytes:item.transferSize})))
    const errors=await page.locator('.rv-error').allTextContents()
    const modelSizes=await Promise.all(modelRequests.map(async request=>({url:new URL(request.url()).pathname,bytes:(await request.sizes()).responseBodySize})))
    ai={wallDetectionMs:performance.now()-start,modelResourceBytes:modelSizes.reduce((sum,item)=>sum+item.bytes,0),modelResources:modelSizes,pageModelTransferBytes:resources.filter(item=>/deeplab|group1-shard|\.wasm/.test(item.name)).reduce((sum,item)=>sum+item.bytes,0),error:errors.join(' ').slice(0,160)||null}
  }catch(error){ai={wallDetectionMs:null,modelTransferBytes:null,error:error.message.slice(0,160)}}
  await context.close()
}
await browser.close()
const result={label,environment:{browser:'Playwright Chromium headless',viewport:'390x844 mobile and 1440x900 desktop',network:'local loopback',motion:'reduced',cache:'fresh browser context per page',sampleCount:1},bundle:{jsBytes:js.reduce((sum,item)=>sum+item.bytes,0),jsGzipBytes:js.reduce((sum,item)=>sum+item.gzipBytes,0),largest:js.slice(0,12)},pages,api,ai}
await writeFile(join(output,label+'.json'),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify({label,bundle:result.bundle,pages,api,ai}))
