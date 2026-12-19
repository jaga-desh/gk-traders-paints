function Art({ children, box = '0 0 160 160', className = '', flip = false, stretch = false }) {
  return <svg viewBox={box} className={'paint-art ' + className + (flip ? ' mirrored' : '')}
    preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'} aria-hidden="true" focusable="false" fill="currentColor">
    {children}
  </svg>
}
export function BrushStroke(props) {
  return <Art box="0 0 340 30" stretch {...props}>
    <path d="M1 24Q93-9 288 5l-7 1 50 6-10 1 16 3-22-1 12 4Q177 5 8 29l4-4z" />
    <path d="M11 20Q157-9 333 12M44 26Q222 4 307 19" stroke="currentColor" strokeWidth="1.8" fill="none" />
  </Art>
}
export function PaintDrip(props) {
  return <Art box="0 0 400 96" stretch {...props}>
    <path d="M0 0h400v22q-19-12-30 4c-9 21-33 16-37 0q-17-18-30 0v31c0 24-26 24-26 0V34q-4-22-29-11c-19 8-27-24-49-4-19 22-30 6-46 6q-15 0-15 16v33c0 22-28 22-28 0V52c-3-25-25 9-35-21C63 0 39 40 0 22Z" />
  </Art>
}
export function PaintWave(props) {
  return <Art box="0 0 500 130" stretch {...props}>
    <path d="M0 36C160 200 298-100 500 40v90H0Z" />
    <path fill="var(--accent-2)" d="M0 75C175 228 356-46 500 42v88H0Z" />
  </Art>
}
export function ColourRibbon(props) {
  return <Art box="0 0 1440 110" stretch {...props}>
    <path fill="var(--color-tangerine)" d="M0 17C270-16 364 114 641 64S1050-22 1440 58V110H0Z" />
    <path fill="var(--color-sunshine)" d="M0 24C270-17 390 151 743 42Q1020-37 1440 65V110H0Z" />
    <path fill="var(--color-coral)" d="M0 62C230-12 363 138 737 61S1073 4 1440 56V110H0Z" />
    <path fill="var(--color-lavender)" d="M385 110C622 110 859-9 1103 41Q1300 95 1440 20V110Z" />
    <path fill="var(--color-sky)" d="M870 110C1011 34 1283 102 1440 5V110Z" />
    <path fill="var(--color-mint)" d="M1130 110Q1370 94 1440 18V110Z" />
    <path fill="currentColor" d="M0 65C274 5 425 156 758 74S1129 148 1440 52V110H0Z" />
  </Art>
}
export function CurvedSectionDivider(props) {
  return <Art box="0 0 500 56" stretch {...props}><path d="M0 55V18Q125-22 250 18T500 18V56Z" /></Art>
}
export function PaintSplash(props) {
  return <Art {...props}>
    <path d="M72 49C99 61 101 4 116 16s-24 45-6 50 40-18 43-2-31 5-39 24 35 31 24 43-33-30-49-20-4 39-18 37 5-36-15-43-35 31-44 17 31-21 28-36S2 77 8 59s36 14 46 6S20 26 36 14s17 26 36 35Z" />
    <circle cx="17" cy="36" r="6" /><circle cx="131" cy="39" r="4" /><circle cx="44" cy="137" r="5" />
  </Art>
}
export function OrganicBlob(props) {
  return <Art {...props}><path d="M74 8C128-12 174 68 145 118S9 172 8 100Q6 27 74 8Z" /></Art>
}
export function FloatingDroplets(props) {
  return <Art {...props}>
    <g className="float-dot"><ellipse cx="26" cy="35" rx="8" ry="12" transform="rotate(-30 26 35)" />
      <circle cx="42" cy="19" r="4" /><circle cx="138" cy="122" r="8" fill="var(--accent-2)" /></g>
    <path d="M130 39q20-23 21-7t-24 18Z" fill="var(--accent-2)" /><circle cx="30" cy="123" r="6" />
  </Art>
}
export function ColourDots(props) {
  return <Art box="0 0 100 20" {...props}>{['tangerine','sunshine','coral','lavender','sky','mint'].map((c,i) =>
    <circle key={c} cx={8 + i * 17} cy="10" r="6" fill={'var(--color-' + c + ')'} />)}</Art>
}
export function PaintSwatchPattern(props) {
  return <Art {...props}>
    {['mint','sky','lavender','coral','sunshine','tangerine'].map((color,i) =>
      <g key={color} transform={'rotate(' + (i * 17 - 42) + ' 80 125)'}>
        <rect x="60" y="15" width="40" height="124" rx="6" fill="white" stroke="#25252520" />
        {[0,1,2].map(j => <rect key={j} x="64" y={20 + j * 31} width="32" height="29"
          fill={'var(--color-' + color + ')'} opacity={1 - j * 0.27} />)}
      </g>)}
    <circle cx="80" cy="125" r="5" fill="var(--ink)" />
  </Art>
}
export function Rays(props) {
  return <Art box="0 0 76 76" {...props}>
    <path d="M6 34Q-3 31 7 7C11-3 22 2 19 12L10 32Q9 35 6 34M23 44Q18 41 24 34L47 14C58 6 65 20 55 26L29 43Q25 45 23 44M31 58Q29 53 39 52L65 49C76 48 76 62 66 62L37 61Q32 61 31 58" />
  </Art>
}
