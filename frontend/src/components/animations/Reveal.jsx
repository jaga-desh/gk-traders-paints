import { motion, useReducedMotion } from 'framer-motion'

export default function Reveal({ children, scroll = false, className = '' }) {
  const reduced = useReducedMotion()
  const end = { y: 0, opacity: 1 }
  return <motion.div className={className} initial={reduced ? false : { y: scroll ? 14 : 7, opacity: 0.86 }}
    {...(scroll ? { whileInView: end, viewport: { once: true, amount: 0.06 } } : { animate: end })}
    transition={{ duration: reduced ? 0 : 0.36, ease: [0.2, 0.7, 0.2, 1] }}>
    {children}
  </motion.div>
}
