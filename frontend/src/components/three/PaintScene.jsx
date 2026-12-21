import { useRef } from 'react'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function resetTilt(element) {
  if (!element) return
  element.classList.remove('is-interacting')
  element.style.setProperty('--hero-tilt-x', '0deg')
  element.style.setProperty('--hero-tilt-y', '0deg')
  element.style.setProperty('--hero-shift-x', '0px')
  element.style.setProperty('--hero-shift-y', '0px')
}

export default function PaintScene() {
  const art = useRef(null)

  function move(event) {
    if (!art.current || prefersReducedMotion()) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1))
    const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1))
    art.current.classList.add('is-interacting')
    art.current.style.setProperty('--hero-tilt-x', `${(-y * 3.5).toFixed(2)}deg`)
    art.current.style.setProperty('--hero-tilt-y', `${(x * 5).toFixed(2)}deg`)
    art.current.style.setProperty('--hero-shift-x', `${(x * 4).toFixed(1)}px`)
    art.current.style.setProperty('--hero-shift-y', `${(y * 3).toFixed(1)}px`)
  }

  function down(event) {
    if (event.pointerType !== 'touch' || prefersReducedMotion()) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    move(event)
  }

  function release(event) {
    if (event.pointerType === 'touch') resetTilt(art.current)
  }

  return <div className="paint-scene" onPointerMove={move} onPointerDown={down}
    onPointerUp={release} onPointerCancel={() => resetTilt(art.current)}
    onPointerLeave={() => resetTilt(art.current)}>
    <div className="hero-illustration-float">
      <div className="hero-illustration-enter">
        <div className="hero-illustration-tilt" ref={art}>
          <img width="1536" height="1024" fetchPriority="high" decoding="async" draggable="false"
            src="/images/colour-carnival.webp"
            srcSet="/images/colour-carnival-960.webp 960w, /images/colour-carnival.webp 1536w"
            sizes="(max-width: 820px) min(98vw, 470px), (max-width: 1120px) 52vw, 55vw"
            alt="G.K. Traders Paints branded paint bucket surrounded by vibrant orange, pink, yellow, purple and teal paint splashes" />
        </div>
      </div>
    </div>
  </div>
}
