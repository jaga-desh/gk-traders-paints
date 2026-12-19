import { Link } from 'react-router-dom'

export default function Logo({ monochrome = false, compact = false, onClick }) {
  return (
    <Link to="/" onClick={onClick} aria-label="G.K Traders Paints home"
      className={'logo' + (monochrome ? ' mono' : '') + (compact ? ' compact' : '')}>
      <img src={monochrome ? '/icons/paint-mono.svg' : '/icons/paint.svg'} alt="" width="46" height="50" />
      <span>G.K TRADERS<small>PAINTS</small></span>
    </Link>
  )
}
