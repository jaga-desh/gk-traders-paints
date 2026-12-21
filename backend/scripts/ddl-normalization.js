function matchingParenEnd(source, open) {
  let depth = 0
  let quote = null
  for (let i = open; i < source.length; i++) {
    const ch = source[i]
    if (quote) {
      if (ch === quote && source[i + 1] === quote) { i++; continue }
      if (ch === quote && source[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '`' || ch === "'" || ch === '"') { quote = ch; continue }
    if (ch === '(') depth++
    else if (ch === ')' && --depth === 0) return i + 1
  }
  throw new Error('Unbalanced SQL definition.')
}

function stripCheckClauses(sql) {
  let source = String(sql)
  const re = /,\s*CONSTRAINT\s+`?([A-Za-z0-9_]+)`?\s+CHECK\s*\(/ig
  let match
  while ((match = re.exec(source))) {
    const open = source.indexOf('(', match.index + match[0].length - 1)
    const end = matchingParenEnd(source, open)
    source = source.slice(0, match.index) + source.slice(end)
    re.lastIndex = match.index
  }
  return source
}

export function canonicalTableDdl(sql, targetSchema) {
  const schemaPrefix = targetSchema ? new RegExp('`' + String(targetSchema).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '`\\s*\\.\\s*', 'g') : null
  return stripCheckClauses(sql)
    .replace(schemaPrefix || /$^/, '')
    .replace(/AUTO_INCREMENT\s*=\s*\d+/gi, 'AUTO_INCREMENT=<generated>')
    .replace(/\s+/g, ' ')
    .replace(/\s*([(),])\s*/g, '$1')
    .replace(/\s*=\s*/g, '=')
    .trim().toLowerCase()
}

function normalizeCheckExpression(expression) {
  let value = String(expression).trim().toLowerCase().replace(/`/g, '').replace(/\s+/g, ' ')
  value = value.replace(/<>|!=/g, '!=')
  value = value.replace(/\bmod\s*\(\s*([a-z_][a-z0-9_$.]*)\s*,\s*(\d+)\s*\)/gi, '$1 % $2')
  value = value.replace(/\s*%\s*/g, ' % ')
  value = value.replace(/\(\s*([a-z_][a-z0-9_$.]*\s*%\s*\d+)\s*\)/gi, '$1')
  value = value.replace(/\(([a-z0-9_$.]+\s+is\s+null)\)/gi, '$1')
  value = value.replace(/\s*(>=|<=|!=|=|>|<)\s*/g, ' $1 ').replace(/\s*([(),])\s*/g, '$1').replace(/([a-z0-9_$.])(!=|>=|<=|=|>|<)/gi, '$1 $2').replace(/(!=|>=|<=|=|>|<)([a-z0-9_$.])/gi, '$1 $2').replace(/\s+/g, ' ').trim()
  let changed = true
  while (changed && value.startsWith('(') && value.endsWith(')')) {
    try { changed = matchingParenEnd(value, 0) === value.length; if (changed) value = value.slice(1, -1) } catch { changed = false }
  }
  return value
}

export function canonicalCheckConstraints(sql) {
  const source = String(sql)
  const results = []
  const re = /(?:CONSTRAINT\s+`?([A-Za-z0-9_]+)`?\s+)?CHECK\s*\(/ig
  let match
  while ((match = re.exec(source))) {
    const open = source.indexOf('(', match.index + match[0].length - 1)
    const end = matchingParenEnd(source, open)
    const tail = source.slice(end, source.indexOf(',', end) < 0 ? source.length : source.indexOf(',', end))
    const enforcement = /\bNOT\s+ENFORCED\b/i.test(tail) ? 'not-enforced' : /\bENFORCED\b/i.test(tail) ? 'enforced' : 'unspecified'
    results.push({ name: (match[1] || '').toLowerCase(), expression: normalizeCheckExpression(source.slice(open, end)), enforcement })
    re.lastIndex = end
  }
  return results.sort((a, b) => a.name.localeCompare(b.name) || a.expression.localeCompare(b.expression))
}
