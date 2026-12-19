import { lazy, useState } from 'react'
import Illustration from '../paint/Illustration'
import SceneContainer from './SceneContainer'
import SceneFallback from './fallbacks/SceneFallback'
import StudioControls from './core/StudioControls'
import { colours } from './utils/options'

const category = lazy(() => import('./scenes/CategoryScene'))
const scenes = {
  categories: category, products: category,
  offers: lazy(() => import('./scenes/OfferScene')),
  contact: lazy(() => import('./scenes/ContactScene')),
  colours: lazy(() => import('./scenes/ColourStudioScene')),
  calculator: lazy(() => import('./scenes/CalculatorScene'))
}
const accents = {
  'interior-paints':'#fa3865', 'exterior-paints':'#369ce0', waterproofing:'#00bcb4',
  'wood-coatings':'#b6592f', 'metal-paints':'#8a5cd6', primer:'#65c097', putty:'#8ab9d6'
}

export default function PagePreview({ theme, subject, splash }) {
  const [selected,setSelected] = useState(colours[0])
  const [finish,setFinish] = useState('glossy')
  const [level,setLevel] = useState(0)
  const scene = scenes[theme]
  const artwork = <Illustration subject={subject} splash={splash} />
  if (!scene) return artwork
  const studio = theme === 'colours'
  const fill = theme === 'calculator'
  const tool = subject === 'brushes-and-tools' ? 'roller' : subject === 'wood-coatings' ? 'brush' : 'bucket'
  const props = studio ? { colour:selected[1], finish, onSelect:setSelected } :
    fill ? { levels:[level], colour:'#00b2a1' } : { tool, colour:accents[subject] }
  const label = studio ? selected[0] + ' · ' + finish + ' finish illustration' :
    fill ? 'Illustrative bucket filled to ' + level + '%' : 'Decorative paint illustration'
  return <div className="page-preview">
    <SceneContainer scene={scene} sceneProps={props} label={label} animate={!fill}
      studio={studio ? 'pastel' : theme === 'offers' ? 'glossy' : 'bright'}
      fallback={studio || fill ? <SceneFallback subject="sphere" {...props} /> : artwork} />
    {studio && <StudioControls selected={selected} onSelect={setSelected} finish={finish} onFinish={setFinish} />}
    {fill && <div className="fill-preview">
      <label htmlFor="fill-preview">Preview fill level</label><output htmlFor="fill-preview">{level}%</output>
      <input type="range" min="0" max="100" value={level} id="fill-preview" aria-valuetext={level + '%'}
        onChange={e => setLevel(Number(e.target.value))} />
      <small>Move the slider to try the illustration. Coverage estimates are still in development.</small>
    </div>}
  </div>
}
