import { describe,it,expect } from 'vitest'
import { orderRowsByReferences } from '../scripts/restore-order.js'

describe('verified backup foreign-key restore ordering',()=>{
 it('places referenced role rows before alphabetically earlier admin permissions',()=>{
  const tableInventory=[{table:'admin_role_permissions',createTableSql:'CONSTRAINT `fk` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)'},{table:'roles',createTableSql:'PRIMARY KEY (`id`)'}]
  const result=orderRowsByReferences({tableInventory,rowsByTable:{admin_role_permissions:[{role_id:7}],roles:[{id:7}]}})
  expect(Object.keys(result)).toEqual(['roles','admin_role_permissions'])
  expect(result.roles).toHaveLength(1)
 })
 it('validates references to unique keys such as roles.role_key',()=>{
  const tableInventory=[{table:'admins',createTableSql:'CONSTRAINT `fk_admin_role` FOREIGN KEY (`role_key`) REFERENCES `roles` (`role_key`)'},{table:'roles',createTableSql:'UNIQUE KEY `role_key` (`role_key`)'}]
  const result=orderRowsByReferences({tableInventory,rowsByTable:{admins:[{role_key:'owner'}],roles:[{role_key:'owner'}]}})
  expect(Object.keys(result)).toEqual(['roles','admins'])
  expect(()=>orderRowsByReferences({tableInventory,rowsByTable:{admins:[{role_key:'unknown'}],roles:[{role_key:'owner'}]}})).toThrow(/Missing parent record/)
 })
 it('rejects missing parent records without inventing them',()=>{
  const tableInventory=[{table:'child',createTableSql:'CONSTRAINT `fk` FOREIGN KEY (`parent_id`) REFERENCES `parent` (`id`)'},{table:'parent',createTableSql:'PRIMARY KEY (`id`)'}]
  expect(()=>orderRowsByReferences({tableInventory,rowsByTable:{child:[{parent_id:4}],parent:[]}})).toThrow(/Missing parent record/)
 })
 it('orders self references and refuses self-reference cycles',()=>{
  const tableInventory=[{table:'users',createTableSql:'CONSTRAINT `fk` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)'}]
  expect(orderRowsByReferences({tableInventory,rowsByTable:{users:[{id:2,created_by:1},{id:1,created_by:null}]}}).users.map(row=>row.id)).toEqual([1,2])
  expect(()=>orderRowsByReferences({tableInventory,rowsByTable:{users:[{id:1,created_by:2},{id:2,created_by:1}]}})).toThrow(/cycle/)
 })
})
