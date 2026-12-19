// Quantities use integer thousandths throughout arithmetic.
export function stockChange(previous, quantity, mode) {
  const parse = value => {
    if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(String(value))) throw new RangeError('Invalid stock quantity.')
    const [whole,fraction=''] = String(value).split('.')
    return BigInt(whole)*1000n+BigInt(fraction.padEnd(3,'0'))
  }
  if (!['set','increase','decrease'].includes(mode)) throw new RangeError('Invalid adjustment mode.')
  if (previous===null && mode!=='set') throw new RangeError('Opening stock is unknown.')
  const before=previous===null?0n:parse(previous), amount=parse(quantity)
  const after=mode==='set'?amount:mode==='increase'?before+amount:before-amount
  if (after<0n || after>999999999999n) throw new RangeError('Stock is outside the supported range.')
  const format=value=>`${value<0n?'-':''}${(value<0n?-value:value)/1000n}.${String((value<0n?-value:value)%1000n).padStart(3,'0')}`
  return {previous:previous===null?null:format(before),adjustment:format(after-before),next:format(after)}
}
