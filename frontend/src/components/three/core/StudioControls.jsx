import { useId } from 'react'
import { colours, finishes } from '../utils/options'

export default function StudioControls({ selected, onSelect, finish, onFinish, items = colours }) {
  const finishId = useId()
  return <div className="studio-controls">
    <div role="group" aria-label="Illustrative colours" className="colour-buttons">
      {items.map(([name,hex]) => <button type="button" key={name} aria-label={name + ' ' + hex}
        aria-pressed={selected[1].toLowerCase() === hex.toLowerCase()} onClick={() => onSelect([name,hex])}>
        <span style={{ background: hex }} />
      </button>)}
    </div>
    <output aria-live="polite">{selected[0]} · {selected[1].toUpperCase()}</output>
    {onFinish && <><label htmlFor={finishId}>Finish</label><select id={finishId} value={finish} onChange={e => onFinish(e.target.value)}>
      {Object.keys(finishes).map(value => <option key={value}>{value}</option>)}
    </select></>}
    <small>Illustrative preview. Check a physical sample for the actual colour and finish.</small>
  </div>
}
