import { lazy } from 'react'
import SceneContainer from './SceneContainer'

const Hero = lazy(() => import('./scenes/HomepageHeroScene'))

export default function PaintScene() {
  return <SceneContainer className="paint-scene" liveClassName="droplets" scene={Hero} size={[8.6,5.8]}
    fallback={<img width="1536" height="1024" fetchPriority="high" draggable="false"
      src="/images/colour-carnival.webp"
      srcSet="/images/colour-carnival-960.webp 960w, /images/colour-carnival.webp 1536w"
      sizes="(max-width: 760px) 100vw, 700px" alt="" />} />
}
