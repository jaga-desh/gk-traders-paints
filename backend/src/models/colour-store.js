// All values are bound parameters; only allowlisted sort clauses are interpolated.
const fields = `c.slug,c.name,c.code,c.hex_value,c.family,c.finish,b.name AS brand_name,b.slug AS brand_slug`
const publicFrom = `FROM colours c JOIN brands b ON b.id=c.brand_id AND b.status='active' WHERE c.status='published' AND c.slug IS NOT NULL AND c.hex_value REGEXP '^#[0-9a-fA-F]{6}$'`
const sorts = {'name-asc':'c.name ASC,c.id ASC','name-desc':'c.name DESC,c.id DESC',newest:'c.created_at DESC,c.id DESC'}
const shade = row => ({slug:row.slug,name:row.name,code:row.code,hex:row.hex_value.toUpperCase(),family:row.family,finish:row.finish,brand:{name:row.brand_name,slug:row.brand_slug},source:'Verified manufacturer shade'})
export function colourStore(rows) {
  async function colour(slug) {
    const [item] = await rows(`SELECT ${fields} ${publicFrom} AND c.slug=?`,[slug])
    return item ? shade(item) : null
  }
  return {
    async colours(query) {
      let where=publicFrom; const params=[]
      if(query.q){const pattern='%'+query.q+'%';where+=' AND (c.name LIKE ? OR c.code LIKE ? OR c.hex_value LIKE ? OR b.name LIKE ?)';params.push(pattern,pattern,pattern,pattern)}
      for(const [key,column] of [['family','c.family'],['brand','b.slug'],['finish','c.finish']])if(query[key]){where+=` AND ${column}=?`;params.push(query[key])}
      const [count]=await rows(`SELECT COUNT(*) AS total ${where}`,params)
      const items=await rows(`SELECT ${fields} ${where} ORDER BY ${sorts[query.sort]||sorts['name-asc']} LIMIT ? OFFSET ?`,[...params,query.pageSize,(query.page-1)*query.pageSize])
      return {items:items.map(shade),total:Number(count.total),page:query.page,pageSize:query.pageSize}
    },
    colour,
    async colourProducts(slug,query){
      const where=`FROM colour_products cp JOIN colours c ON cp.colour_id=c.id AND c.status='published' JOIN brands cb ON cb.id=c.brand_id AND cb.status='active' JOIN products p ON p.id=cp.product_id AND p.status='published' JOIN brands b ON p.brand_id=b.id AND b.status='active' JOIN categories ca ON p.category_id=ca.id AND ca.status='active' WHERE c.slug=?`
      const [count]=await rows(`SELECT COUNT(*) AS total ${where}`,[slug])
      const items=await rows(`SELECT p.slug,p.name,b.name AS brand_name ${where} ORDER BY p.name,p.id LIMIT ? OFFSET ?`,[slug,query.pageSize,(query.page-1)*query.pageSize])
      return {items,total:Number(count.total),page:query.page,pageSize:query.pageSize}
    },
    async palettes(query){
      let where="FROM colour_palettes WHERE status='published'";const params=[]
      if(query.q){where+=' AND name LIKE ?';params.push('%'+query.q+'%')}
      const [count]=await rows(`SELECT COUNT(*) AS total ${where}`,params)
      const items=await rows(`SELECT slug,name ${where} ORDER BY ${query.sort==='name-desc'?'name DESC,id DESC':query.sort==='newest'?'created_at DESC,id DESC':'name ASC,id ASC'} LIMIT ? OFFSET ?`,[...params,query.pageSize,(query.page-1)*query.pageSize])
      return {items,total:Number(count.total),page:query.page,pageSize:query.pageSize}
    },
    async palette(slug){
      const [item]=await rows("SELECT id,slug,name FROM colour_palettes WHERE slug=? AND status='published'",[slug]);if(!item)return null
      const items=await rows(`SELECT ${fields} FROM palette_colours pc JOIN colours c ON c.id=pc.colour_id JOIN brands b ON b.id=c.brand_id AND b.status='active' WHERE pc.palette_id=? AND c.status='published' AND c.slug IS NOT NULL AND c.hex_value REGEXP '^#[0-9a-fA-F]{6}$' ORDER BY pc.position_index LIMIT 100`,[item.id])
      return {slug:item.slug,name:item.name,colours:items.map(shade)}
    }
  }
}
