import { lazy, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import Logo from '../../ui/Logo'
import { Checkbox, Select } from '../../ui'
import SceneContainer from '../SceneContainer'
import SceneFallback from '../fallbacks/SceneFallback'
import StudioControls from '../core/StudioControls'
import ProductViewer3D from '../models/ProductViewer3D'
import { carnival, colours, finishes, presets } from '../utils/options'
import './showcase.css'

const ModelStage = lazy(() => import('./ModelStage'))
const scenes = {
  HomepageHeroScene: lazy(() => import('../scenes/HomepageHeroScene')),
  CategoryScene: lazy(() => import('../scenes/CategoryScene')),
  ColourStudioScene: lazy(() => import('../scenes/ColourStudioScene')),
  OfferScene: lazy(() => import('../scenes/OfferScene')),
  CalculatorScene: lazy(() => import('../scenes/CalculatorScene')),
  ContactScene: lazy(() => import('../scenes/ContactScene'))
}
const models = ['PaintBucket3D','PaintBrush3D','PaintRoller3D','LiquidPaint3D','PaintSplash3D',
  'PaintDroplets3D','ColourSphere3D','ColourSwatch3D','PaintFill3D','ProductViewer3D']
const names = [...models, ...Object.keys(scenes)]

function Range({ label, value, set, min = 0, max, step = 1, suffix = '' }) {
  return <label className="lab-range">{label}<output>{value}{suffix}</output>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      onChange={event => set(Number(event.target.value))} />
  </label>
}

const options = list => list.map(item => <option key={item}>{item}</option>)

function Preview({ model, setModel }) {
  const [selected,setSelected] = useState(colours[0])
  const [finish,setFinish] = useState('glossy')
  const [roughness,setRoughness] = useState(finishes.glossy.roughness)
  const [studio,setStudio] = useState('bright')
  const [quality,setQuality] = useState('auto')
  const [rotation,setRotation] = useState(0)
  const [speed,setSpeed] = useState(1)
  const [mobile,setMobile] = useState(false)
  const [staticOnly,setStatic] = useState(false)
  const [lid,setLid] = useState(false)
  const [label,setLabel] = useState(true)
  const [level,setLevel] = useState(58)
  const [multiple,setMultiple] = useState(false)
  const [variant,setVariant] = useState('multicolour')
  const [mode,setMode] = useState('fan')
  const [tool,setTool] = useState('bucket')
  const [url,setUrl] = useState()
  const [reset,setReset] = useState(0)
  const [status,setStatus] = useState('loading')
  const colour = selected[1]
  const palette = useMemo(() => [colour,...carnival.slice(1)],[colour])
  const levels = multiple ? [100,level] : [level]
  const filling = ['PaintFill3D','CalculatorScene'].includes(model)
  const swatches = ['ColourStudioScene','ColourSwatch3D'].includes(model)
  const viewer = model === 'ProductViewer3D'
  const hero = model === 'HomepageHeroScene'
  const subject = ({ PaintBrush3D:'wood-coatings', ContactScene:'wood-coatings', PaintRoller3D:'brushes-and-tools',
    ColourSwatch3D:'swatches', ColourStudioScene:'swatches', ColourSphere3D:'sphere' })[model] || 'can'
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) },[url])
  function changeFinish(next) {
    setFinish(next)
    setRoughness(finishes[next].roughness)
  }
  const props = { model, colour, palette, finish, levels, lid, label, variant, mode, tool, selected: colour,
    roughness, onSelect:setSelected }
  return <main className="lab wrap" id="main" tabIndex={-1}>
    <header><Logo /><span>Development · 3D studio</span></header>
    <div className="lab-content">
      <div className="lab-workspace">
        <div className="lab-title">
          <h1>{model}</h1>
          <button type="button" onClick={() => {setReset(reset+1); setRotation(0); setSpeed(1)}}><RotateCcw size={16} /> Reset</button>
        </div>
        <div className={'lab-preview ' + (mobile ? 'mobile-frame' : '')} data-preset={studio}>
          {viewer ? <ProductViewer3D key={reset} modelUrl={url} studio={studio} staticOnly={staticOnly} quality={quality}
            image="/icons/paint.svg" alt="Local file preview with the store mark as a placeholder" /> :
          <SceneContainer key={model + (staticOnly ? '-static' : '')} scene={scenes[model] || ModelStage} sceneProps={props}
            size={hero ? [8.6,5.8] : [5.35,5.35]} label={model + ' illustration'} onStatus={setStatus}
            fallback={<SceneFallback subject={subject} colour={colour} levels={filling ? levels : null} />}
            studio={studio} quality={quality} reset={reset} rotation={rotation} speed={speed} animate={!filling} staticOnly={staticOnly} />}
        </div>
        <div className="lab-meta">
          <span>{viewer ? 'Local model' : status === 'ready' ? 'Drag to rotate' : status === 'loading' ? 'Loading…' : 'Static preview'}</span>
          {filling ? <output aria-label="Fill levels">{levels.map(v => v + '%').join(' · ')}</output> :
            <span>{selected[0]} · {colour.toUpperCase()}</span>}
        </div>
        {swatches && <StudioControls selected={selected} onSelect={setSelected} />}
        <p className="lab-note">Illustrative models and finishes. No shop inventory or coverage claims.</p>
      </div>
      <aside aria-label="Preview controls">
        <Select label="Model" value={model} onChange={event => setModel(event.target.value)}>
          <optgroup label="Components">{options(models)}</optgroup>
          <optgroup label="Compositions">{options(Object.keys(scenes))}</optgroup>
        </Select>
        {viewer ? <label className="file-select">Open a self-contained GLB or glTF
          <input type="file" accept=".glb,.gltf" onChange={e => {
            const file = e.target.files?.[0]
            if (file) setUrl(URL.createObjectURL(file))
          }} />
        </label> : <>
          <div className="lab-pair">
            <label className="lab-colour">Paint colour<input type="color" value={colour}
              onChange={e => setSelected(['Custom',e.target.value])} /></label>
            <Select label="Finish" value={finish} onChange={e => changeFinish(e.target.value)}>{options(Object.keys(finishes))}</Select>
          </div>
          {model === 'PaintBucket3D' && <div className="lab-pair">
            <Checkbox label="Lid" checked={lid} onChange={e => setLid(e.target.checked)} />
            <Checkbox label="Label" checked={label} onChange={e => setLabel(e.target.checked)} />
          </div>}
          {model === 'PaintSplash3D' && <Select label="Splash" value={variant} onChange={e => setVariant(e.target.value)}>
            {options(['circular','upward','side','curved','multicolour'])}</Select>}
          {model === 'ColourSwatch3D' && <Select label="Arrangement" value={mode} onChange={e => setMode(e.target.value)}>
            {options(['fan','grid','spectrum','stack'])}</Select>}
          {model === 'CategoryScene' && <Select label="Tool" value={tool} onChange={e => setTool(e.target.value)}>
            {options(['bucket','roller','brush','swatches'])}</Select>}
          {['ColourSphere3D','ColourStudioScene'].includes(model) &&
            <Range label="Roughness" value={roughness} set={setRoughness} max={1} step={.01} />}
          {filling && <>
            <Range label="Fill" value={level} set={setLevel} max={100} suffix="%" />
            <Checkbox label="Two buckets" checked={multiple} onChange={e => setMultiple(e.target.checked)} />
          </>}
          <Range label="Animation speed" value={speed} set={setSpeed} max={2} step={.1} suffix="×" />
          <Range label="Rotation" value={rotation} set={setRotation} min={-180} max={180} suffix="°" />
        </>}
        <Select label="Lighting" value={studio} onChange={e => setStudio(e.target.value)}>
          {Object.entries(presets).map(([id,preset]) => <option key={id} value={id}>{preset.name}</option>)}</Select>
        <Select label="Rendering quality" value={quality} onChange={e => setQuality(e.target.value)}>
          {options(['auto','low','high'])}</Select>
        <Checkbox label="Mobile preview" checked={mobile} onChange={e => setMobile(e.target.checked)} />
        <Checkbox label="Static fallback" checked={staticOnly} onChange={e => setStatic(e.target.checked)} />
      </aside>
    </div>
  </main>
}

export default function Showcase() {
  const [params,setParams] = useSearchParams()
  const model = names.find(name => name === params.get('model')) || models[0]
  return <Preview model={model} setModel={next => setParams({model:next}, { replace:true })} />
}
