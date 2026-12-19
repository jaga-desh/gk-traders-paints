import { lazy, useEffect, useRef, useState } from 'react'
import { Minus, Plus, RotateCcw, RotateCw, RefreshCcw } from 'lucide-react'
import { IconButton } from '../../ui'
import { useScene } from '../../../hooks/useScene'
import SceneContainer from '../SceneContainer'
import SceneLoader from '../fallbacks/SceneLoader'
import SceneFallback from '../fallbacks/SceneFallback'

const VerifiedModel = lazy(() => import('./VerifiedModel'))

function disposeModel(model) {
  const resources = new Set()
  model.traverse(node => {
    if (node.geometry) resources.add(node.geometry)
    if (node.skeleton) resources.add(node.skeleton)
    for (const material of [node.material].flat().filter(Boolean)) {
      resources.add(material)
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value)
    }
  })
  for (const resource of resources) {
    resource.dispose()
    if (resource.isTexture) resource.image?.close?.()
  }
}

function Viewer({ modelUrl, image, alt = 'Product preview', staticOnly, ...options }) {
  const host = useRef(null)
  const { enabled } = useScene(host, staticOnly || !modelUrl)
  const [model, setModel] = useState(null)
  const [error, setError] = useState(false)
  const [zoom,setZoom] = useState(1)
  const [yaw,setYaw] = useState(0)
  const [reset,setReset] = useState(0)
  const [status,setStatus] = useState('loading')
  useEffect(() => {
    if (!enabled) return
    let dead = false
    let object
    const controller = new AbortController()
    async function load() {
      const [{ GLTFLoader }, { LoadingManager }] = await Promise.all([
        import('three/addons/loaders/GLTFLoader.js'), import('three')
      ])
      const response = await fetch(modelUrl, { signal: controller.signal })
      if (!response.ok) throw new Error('Model unavailable')
      const data = await response.arrayBuffer()
      const local = modelUrl.startsWith('blob:')
      const manager = new LoadingManager()
      if (local) manager.setURLModifier(url => {
        if (!/^(data|blob):/.test(url)) throw new Error('Local previews require embedded resources')
        return url
      })
      const base = local ? '' : new URL('.',response.url).href
      const { scene } = await new GLTFLoader(manager).parseAsync(data,base)
      if (dead) { if (scene) disposeModel(scene); return }
      object = scene
      if (!scene?.getObjectByProperty('isMesh',true)) throw new Error('No mesh in scene')
      setModel(scene)
    }
    load().catch(() => { if (!dead) setError(true) })
    return () => {
      dead = true
      controller.abort()
      if (object) disposeModel(object)
    }
  },[enabled,modelUrl])
  const fallback = image ? <SceneFallback image={image} alt={alt} /> : <p className="viewer-empty">No product image available.</p>
  const failed = error || status === 'error'
  return <section ref={host} className="product-viewer" aria-label={alt}>
    {enabled && model && !failed ?
      <SceneContainer scene={VerifiedModel} sceneProps={{ model }} label={alt} fallback={fallback} rotation={yaw}
        zoom={zoom} reset={reset} speed={0} onStatus={setStatus} {...options} /> :
      <div className="viewer-cover">{fallback}{enabled && !failed && <SceneLoader />}</div>}
    {failed && <p role="status">3D view unavailable.</p>}
    {enabled && model && status === 'ready' && <div className="viewer-controls">
      <IconButton label="Turn left" onClick={() => setYaw(yaw-20)}><RotateCcw size={18} /></IconButton>
      <IconButton label="Zoom out" disabled={zoom <= .6} onClick={() => setZoom(Math.max(.6, zoom-.2))}><Minus size={18} /></IconButton>
      <IconButton label="Reset camera" onClick={() => { setZoom(1); setYaw(0); setReset(reset+1) }}><RefreshCcw size={18} /></IconButton>
      <IconButton label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(Math.min(2, zoom+.2))}><Plus size={18} /></IconButton>
      <IconButton label="Turn right" onClick={() => setYaw(yaw+20)}><RotateCw size={18} /></IconButton>
    </div>}
  </section>
}
export default function ProductViewer3D(props) {
  return <Viewer key={props.modelUrl} {...props} />
}
