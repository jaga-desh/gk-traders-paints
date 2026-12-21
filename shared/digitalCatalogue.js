export const defaultCatalogue = {
  enabled:true,title:'Digital Catalogue',subtitle:'A catalogue made for colour seekers.',coverAssetId:null,
  mode:'all',productIds:[],excludedIds:[],sections:[]
}

export function catalogueProductQuery(config, query) {
  if (!config.enabled || (config.mode === 'selected' && !config.productIds.length)) return null
  let ids = config.mode === 'selected' ? config.productIds.map(String) : query.ids || []
  if (config.mode === 'selected' && query.ids?.length) ids = ids.filter(id => query.ids.includes(id))
  if (config.mode === 'selected' && !ids.length) return null
  return { ...query,ids,excludedIds:config.excludedIds.map(String),catalogueOrder:config.productIds.map(String) }
}
