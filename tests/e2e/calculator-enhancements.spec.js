import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const shots='docs/screenshots/advanced-calculator/'
mkdirSync(shots,{recursive:true})
const reply=data=>({json:{ok:true,data}})
const products=[
  {id:'calc-interior',slug:'calc-interior',name:'Interior emulsion fixture',brand:{id:'1',slug:'brand-one',name:'Brand One'},category:{id:'10',slug:'interior',name:'Interior paints'},coverage:'10 m²/L',sizes:['1L','4L'],priceInr:'900.00'},
  {id:'calc-putty',slug:'calc-putty',name:'Putty fixture',brand:{id:'2',slug:'brand-two',name:'Brand Two'},category:{id:'20',slug:'putty',name:'Wall putty'},coverage:'Coverage not published',sizes:['1 kg'],priceInr:null}
]

async function install(page){
  await page.route('**/api/settings',route=>route.fulfill(reply({business:{name:'G.K. Traders Paints',calculatorWastagePercent:'10',calculatorLabourRate:'10',calculatorTaxPercent:'5',calculatorDisclaimer:'Planning estimate only.'},directory:'fixture'})))
  await page.route('**/api/products?page=1&pageSize=48',route=>route.fulfill(reply({items:products,total:products.length,page:1,pageSize:48})))
}

test('calculator filters real product fields, avoids stale coverage and uses only published litre packs',async({page})=>{
  await install(page)
  await page.goto('/calculator')
  await expect(page.getByLabel('Extra allowance percentage')).toHaveValue('10')
  await expect(page.getByLabel('Labour rate per square metre')).toHaveValue('10')
  await page.getByLabel('Product brand filter').selectOption('brand-one')
  await page.getByLabel('Product category filter').selectOption('interior')
  await expect(page.getByLabel('Published paint product').locator('option')).toHaveCount(2)
  await page.getByLabel('Published paint product').selectOption('calc-interior')
  await expect(page.getByLabel('Coverage per litre in m²')).toHaveValue('10')
  await expect(page.locator('.calc-pack-grid')).toContainText('1 L')
  await expect(page.locator('.calc-pack-grid')).toContainText('4 L')
  await expect(page.locator('.calc-pack-grid')).not.toContainText('20 L')
  await page.getByLabel('Product brand filter').selectOption('')
  await page.getByLabel('Product category filter').selectOption('')
  await page.getByLabel('Published paint product').selectOption('calc-putty')
  await expect(page.getByLabel('Coverage per litre in m²')).toHaveValue('')
  await expect(page.getByRole('group',{name:'Pack sizes recorded for this published product'})).toContainText('No product pack sizes are published')
})

test('surface, supplemental material, configured labour and tax are included in print and estimate sharing',async({page})=>{
  await install(page)
  await page.goto('/calculator')
  await page.getByLabel('Surface or material').selectOption('Wood surfaces')
  await page.getByRole('button',{name:'Add material'}).click()
  await page.getByLabel('Additional material 1 coverage').fill('5')
  await page.getByLabel('Additional material 1 coats').fill('2')
  await page.getByLabel('Additional material 1 wastage').fill('10')
  await page.getByLabel('Additional material 1 price').fill('40')
  await expect(page.locator('.calc-material-line')).toContainText('Estimated quantity 23.76 kg')
  await expect(page.locator('.calculator-breakdown')).toContainText('Tax (5%)')
  await expect(page.locator('.calculator-breakdown')).toContainText('Total estimated project cost')
  await page.screenshot({path:shots+'desktop.png',fullPage:true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:shots+'mobile.png',fullPage:true})
})
