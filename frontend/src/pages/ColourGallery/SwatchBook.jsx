import { contrastText } from '../../utils/paletteStudio'
export default function SwatchBook({mode,items,onPick}) {
  if(!items.length)return null
  return <div className={'swatch-book swatch-book-'+mode} aria-label={mode+' swatch book preview'}>
    {items.slice(0,8).map((c,i)=><button key={c.id} className="swatch-book-card" style={{'--book-colour':c.hex,'--book-angle':(i-3.5)*8+'deg','--book-index':i,color:contrastText(c.hex)}} aria-label={'Preview swatch '+c.name+' '+c.hex} onClick={()=>onPick(c)}><span>{c.hex}</span></button>)}
  </div>
}
