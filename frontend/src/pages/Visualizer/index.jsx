import { useCallback, useEffect, useRef, useState } from 'react'
import { ImagePlus, LoaderCircle, LockKeyhole, Sparkles, X } from 'lucide-react'
import { segmentRoomWalls } from '../../utils/roomSegmentation'
import { decodeRoom, readSample, sampleMask } from './photo'
import { expandWalls, protectFrames, referenceLight } from './paint'
import Editor from './Editor'
import './visualizer.css'

const samples = { studio:'Reading nook', lounge:'Sunlit lounge', living:'Living room' }

export default function Visualizer() {
  const fileInput = useRef(null)
  const job = useRef(null)
  const [room,setRoom] = useState(null)
  const [busy,setBusy] = useState('Opening studio…')
  const [error,setError] = useState('')
  const [dragging,setDragging] = useState(false)
  const load = useCallback(async ({sample, file, retry}) => {
    job.current?.abort()
    const controller = new AbortController()
    job.current = controller
    const {signal} = controller
    setError('')
    setBusy('Preparing photo…')
    try {
      const photo = retry || await (sample ? readSample(sample,signal) : decodeRoom(file))
      signal.throwIfAborted()
      const {source,canvas} = photo
      const {width,height} = source
      let mask
      try {
        setBusy('Loading wall detector…')
        const map = sample ? await sampleMask(sample,signal) : await segmentRoomWalls(canvas,signal,setBusy)
        signal.throwIfAborted()
        mask = protectFrames(source, expandWalls(map,width,height))
        if (!mask.some(Boolean)) throw new Error('No clear wall found. Select one by hand.')
      } catch (problem) {
        signal.throwIfAborted()
        setError(problem.message || 'Could not detect walls. Select an area by hand.')
        if (retry) return
        mask = new Uint8Array(width*height)
      }
      setRoom(prev => ({canvas,source,mask,light:referenceLight(source,mask),detected:mask.some(Boolean),
        sample:sample || retry?.sample, key:(prev?.key || 0)+1}))
    } catch (problem) {
      if (!signal.aborted) setError(problem.message || 'Unable to open this photo.')
    } finally {
      if (!signal.aborted) setBusy('')
    }
  },[])
  useEffect(() => {
    document.title = 'AI Room Colour Visualizer | G.K Traders Paints'
    load({sample:'studio'})
    return () => job.current?.abort()
  },[load])
  function choose(files) {
    setDragging(false)
    if (files.length === 1) load({file:files[0]})
    else if (files.length) setError('Choose one room photo at a time.')
  }
  function cancel() {
    job.current?.abort()
    setBusy('')
    setError('')
  }
  const examples = <div className="rv-samples">
    <strong>Try a sample</strong>
    {Object.entries(samples).map(([id,title]) => <button key={id} title={title} aria-label={title}
      aria-pressed={room?.sample===id} onClick={() => load({sample:id})}>
      <img src={'/images/visualizer/'+id+'.jpg'} width="72" height="48" alt=""/>
    </button>)}
    {room?.sample && <small>{room.sample === 'studio' ? 'AI mask · hand refined' : 'AI mask · unedited'}</small>}
    {room && !room.sample && <button onClick={() => {cancel();setRoom(null)}}><X size={16}/> Remove photo</button>}
  </div>
  return <section className={'rv-page'+(dragging?' rv-drag':'')}
    onDragOver={e => {e.preventDefault();setDragging(true)}}
    onDragLeave={e => {if(!e.currentTarget.contains(e.relatedTarget)) setDragging(false)}}
    onDrop={e => {e.preventDefault();choose(e.dataTransfer.files)}}>
    <div className="wrap">
      <div className="rv-head">
        <div>
          <p className="rv-kicker"><Sparkles size={16}/> Colour Carnival Studio</p>
          <h1>AI Room <span>Colour Visualizer</span></h1>
          <p>Try paint on your own walls. Compare shades in the light of your room.</p>
        </div>
        <button className="rv-upload" onClick={() => fileInput.current?.click()}>
          <ImagePlus size={26}/><span><b>Upload room photo</b><small>or drop a JPG, PNG or WebP · 8 MB max</small></span>
        </button>
        <input hidden type="file" aria-label="Room photo" ref={fileInput} accept="image/jpeg,image/png,image/webp"
          onChange={e => {choose(e.target.files);e.target.value=''}}/>
      </div>
      {error && <p className="rv-error" role="alert">{error}</p>}
      <div className="rv-workspace" aria-busy={!!busy}>
        {room ? <div inert={!!busy}><Editor key={room.key} room={room} detect={() => load({retry:room})}>{examples}</Editor></div> :
          <div className="rv-empty">{!busy && examples}</div>}
        {busy && <div className="rv-loading"><LoaderCircle size={32}/><p role="status">{busy}</p>
          <button onClick={cancel}>Cancel</button></div>}
      </div>
      <p className="rv-privacy"><LockKeyhole size={16}/> Photos stay in this tab. WhatsApp shares shade details only.</p>
    </div>
  </section>
}
