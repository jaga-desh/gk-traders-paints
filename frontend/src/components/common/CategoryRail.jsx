import { useRef } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { CategoryCard, SectionHeading, IconButton } from '../ui'
import { categories } from '../../utils/catalogue'

export default function CategoryRail() {
  const rail = useRef(null)
  function move(step) {
    const el = rail.current
    const distance = el.children[1].offsetLeft - el.children[0].offsetLeft
    const end = el.scrollWidth - el.clientWidth
    let left = el.scrollLeft + step * distance
    if (step > 0 && el.scrollLeft >= end - 2) left = 0
    if (step < 0 && el.scrollLeft <= 2) left = end
    el.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  return (
    <section className="wrap categories" aria-label="Product categories">
      <div className="flex items-center justify-between gap-3">
        <SectionHeading>Shop by category</SectionHeading>
        <div className="flex gap-2.5">
          <IconButton label="Previous categories" onClick={() => move(-1)}><ArrowLeft size={20} /></IconButton>
          <IconButton label="Next categories" onClick={() => move(1)}><ArrowRight size={20} /></IconButton>
        </div>
      </div>
      <div ref={rail} className="rail">
        {categories.map(category => <CategoryCard category={category} key={category.slug} />)}
      </div>
    </section>
  )
}
