import Illustration from '../../paint/Illustration'

export default function SceneFallback({ subject = 'can', image, alt = '', colour, levels }) {
  if (image) return <img className="scene-image" src={image} alt={alt} />
  if (levels) return <div className="level-fallback" aria-hidden="true">
    {levels.map((level,i) => <span key={i}><i style={{ height: level + '%', background: colour }} /></span>)}
  </div>
  if (subject === 'sphere') return <span className="ball-fallback" style={{ backgroundColor: colour }} />
  return <Illustration subject={subject} splash={subject === 'can'} />
}
