import { FloatingDroplets, OrganicBlob, PaintSplash, PaintSwatchPattern } from './Patterns'
import { CategoryArt } from '../ui/Content'

export default function Illustration({ subject = 'swatches', splash = false }) {
  const Shape = splash ? PaintSplash : OrganicBlob
  return <div className="illustration" aria-hidden="true">
    <Shape className="art-shape" />
    {subject === 'swatches' ? <PaintSwatchPattern className="art-object" /> :
      subject === 'can' ? <img alt="" className="art-object art-can" loading="lazy" decoding="async"
        src="/images/colour-carnival.webp"
        srcSet="/images/colour-carnival-960.webp 960w, /images/colour-carnival.webp 1536w"
        sizes="(max-width: 760px) 90vw, 410px" /> :
        <CategoryArt slug={subject} />}
    <FloatingDroplets className="art-freckles" flip={splash} />
  </div>
}
