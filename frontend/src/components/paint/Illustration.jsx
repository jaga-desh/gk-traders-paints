import { FloatingDroplets, OrganicBlob, PaintSplash, PaintSwatchPattern } from './Patterns'
import { CategoryArt } from '../ui/Content'

export default function Illustration({ subject = 'swatches', splash = false }) {
  const Shape = splash ? PaintSplash : OrganicBlob
  return <div className="illustration" aria-hidden="true">
    <Shape className="art-shape" />
    {subject === 'swatches' ? <PaintSwatchPattern className="art-object" /> :
      subject === 'can' ? <img alt="" className="art-object art-can" src="/images/colour-carnival.webp" /> :
        <CategoryArt slug={subject} />}
    <FloatingDroplets className="art-freckles" flip={splash} />
  </div>
}
