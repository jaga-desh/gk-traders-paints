export function planExistingMigration010Tables({existingFeatureTables,expectedLegacyTables,verifiedLegacyTables}){
  const expectedLegacy=new Set(expectedLegacyTables)
  const verifiedLegacy=new Set(verifiedLegacyTables)
  const existing=new Set(existingFeatureTables)
  const legacyToArchive=[]
  const conflicts=[]
  for(const table of [...new Set(existingFeatureTables)].sort()){
    if(expectedLegacy.has(table)&&verifiedLegacy.has(table))legacyToArchive.push(table)
    else if(expectedLegacy.has(table))conflicts.push({table,kind:'legacy-shape-not-verified'})
    else conflicts.push({table,kind:'untracked-migration-feature-table'})
  }
  for(const table of expectedLegacyTables)if(!existing.has(table))conflicts.push({table,kind:'expected-legacy-table-missing'})
  return {legacyToArchive,conflicts}
}
