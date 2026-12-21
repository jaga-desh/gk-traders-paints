import { describe, expect, it } from 'vitest'
import { canonicalCheckConstraints, canonicalTableDdl } from '../scripts/ddl-normalization.js'

describe('TiDB DDL normalization', () => {
  it('normalizes CHECK whitespace, parentheses, and equivalent inequality spellings', () => {
    const expected = 'CONSTRAINT `chk_inventory_target` CHECK ((`product_id` IS NULL != (`variant_id` IS NULL)))'
    const tidb = 'CONSTRAINT `chk_inventory_target` CHECK (((`product_id` is null) <> (`variant_id` is null)))'
    expect(canonicalCheckConstraints(expected)).toEqual(canonicalCheckConstraints(tidb))
  })

  it('does not hide a changed CHECK expression or name', () => {
    expect(canonicalCheckConstraints('CONSTRAINT `quantity_ok` CHECK (`qty` >= 0)'))
      .not.toEqual(canonicalCheckConstraints('CONSTRAINT `quantity_ok` CHECK (`qty` > 0)'))
    expect(canonicalCheckConstraints('CONSTRAINT `quantity_ok` CHECK (`qty` >= 0)'))
      .not.toEqual(canonicalCheckConstraints('CONSTRAINT `other_name` CHECK (`qty` >= 0)'))
    expect(canonicalCheckConstraints('CONSTRAINT `quantity_ok` CHECK (`qty` >= 0) ENFORCED'))
      .not.toEqual(canonicalCheckConstraints('CONSTRAINT `quantity_ok` CHECK (`qty` >= 0) NOT ENFORCED'))
  })

  it('recognizes the exact TiDB MOD-to-percent rendering for the booking duration check', () => {
    const source=canonicalCheckConstraints('CHECK (duration_minutes BETWEEN 30 AND 240 AND MOD(duration_minutes,30)=0)').map(item=>item.expression)
    const rendered=canonicalCheckConstraints('CONSTRAINT `bookings_chk_1` CHECK ((`duration_minutes` between 30 and 240 and (`duration_minutes` % 30) = 0))').map(item=>item.expression)
    expect(source).toEqual(rendered)
    const changed=canonicalCheckConstraints('CHECK (duration_minutes BETWEEN 30 AND 240 AND duration_minutes % 15 = 0)').map(item=>item.expression)
    expect(source).not.toEqual(changed)
  })

  it('ignores only CHECK rendering and generated AUTO_INCREMENT metadata in base DDL', () => {
    const baseline = 'CREATE TABLE `t` (`id` bigint NOT NULL AUTO_INCREMENT, `qty` int, PRIMARY KEY (`id`) /*T![clustered_index] CLUSTERED */, CONSTRAINT `ok` CHECK (`qty` >= 0)) ENGINE=InnoDB AUTO_INCREMENT=9'
    const rendered = 'CREATE TABLE `db`.`t` (`id` bigint NOT NULL AUTO_INCREMENT, `qty` int, PRIMARY KEY (`id`) /*T![clustered_index] CLUSTERED */, CONSTRAINT `ok` CHECK ((`qty`>=0))) ENGINE=InnoDB AUTO_INCREMENT=87'
    expect(canonicalTableDdl(baseline, 'db')).toBe(canonicalTableDdl(rendered, 'db'))
    expect(canonicalTableDdl(baseline, 'db')).not.toBe(canonicalTableDdl(rendered.replace('PRIMARY KEY (`id`)', 'PRIMARY KEY (`qty`)'), 'db'))
    expect(canonicalTableDdl(baseline, 'db')).not.toBe(canonicalTableDdl(rendered.replace('/*T![clustered_index] CLUSTERED */', ''), 'db'))
  })
})
