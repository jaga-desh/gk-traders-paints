import { lazy, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BookOpen, Brush, Calculator, MessageCircle, Palette, Phone, Sparkles, SwatchBook, Wrench } from 'lucide-react'
import { categories, brands } from '../../utils/catalogue'
import { brandAnchor } from '../../utils/navigation'
import { colours } from '../../components/three/utils/options'
import SceneContainer from '../../components/three/SceneContainer'
import SceneFallback from '../../components/three/fallbacks/SceneFallback'
import StudioControls from '../../components/three/core/StudioControls'
import Reveal from '../../components/animations/Reveal'
import { Breadcrumbs, CategoryArt, OutlineButton, PrimaryButton, SectionHeading } from '../../components/ui'
import { BrushStroke, ColourRibbon } from '../../components/paint/Patterns'
import BusinessInformation from '../../components/layout/BusinessInformation'
import { WhatsApp } from '../../components/layout/Contacts'
import { useBusiness } from '../../context/Business'
import { AboutPaintArtwork, FinalPaintArtwork, HeroPaintArtwork, MissionArtwork, VisionArtwork } from './Artwork'
import './about.css'

const AboutHeroScene = lazy(() => import('../../components/three/scenes/AboutHeroScene'))
const ColourStudioScene = lazy(() => import('../../components/three/scenes/ColourStudioScene'))

const categoryDescriptions = {
  'interior-paints': 'Explore paint options for walls and interior surfaces.',
  'exterior-paints': 'Browse coatings intended for outdoor surfaces.',
  waterproofing: 'Discover products for moisture-related projects.',
  'wood-coatings': 'Explore finishes for wood surfaces and projects.',
  'metal-paints': 'Find coatings and preparation products for metal.',
  putty: 'Start with products used to prepare a painting surface.',
  primer: 'Explore base coats and preparation options.',
  'brushes-and-tools': 'Choose the tools used to apply and finish paint.'
}

const categoryColours = ['#FF7295', '#62C9F5', '#78DFC0', '#E8B66D', '#A78BFA', '#FFF0D2', '#8AD9B9', '#FFD43B']

const purposePoints = [
  ['Explore paint categories', SwatchBook], ['Discover colour combinations', Palette],
  ['Understand project requirements', BookOpen], ['Estimate paint quantities', Calculator],
  ['Prepare a product enquiry', MessageCircle], ['Find a useful next step', ArrowUpRight]
]

const journey = [
  { title: 'Discover Colours', detail: 'Try an illustrative colour starting point.', to: '/colours', icon: Palette },
  { title: 'Explore Paint Products', detail: 'Browse product and preparation categories.', to: '/products', icon: SwatchBook },
  { title: 'Calculate Paint Requirements', detail: 'Use the project calculator to plan an estimate.', to: '/calculator', icon: Calculator },
  { title: 'Submit Your Enquiry', detail: 'Share a product or project question.', to: '/contact', icon: MessageCircle },
  { title: 'Connect With the Store', detail: 'See the public contact options currently available.', to: '/contact', icon: Phone }
]

const values = [
  ['Product Awareness', 'Explore categories and available product information.', SwatchBook],
  ['Colour Creativity', 'Find an illustrative place to begin exploring colour.', Palette],
  ['Customer Focus', 'Keep useful project information easy to find.', Sparkles],
  ['Clear Communication', 'Make the next enquiry step clear.', MessageCircle],
  ['Practical Painting Guidance', 'Explore preparation, quantities and tools.', Wrench],
  ['Convenient Digital Access', 'Reach store information and useful pages online.', ArrowUpRight]
]

const solutionLinks = [
  { title: 'Interior painting products', detail: 'Paint choices for interior projects.', to: '/categories/interior-paints', slug: 'interior-paints' },
  { title: 'Exterior painting products', detail: 'Explore products for exterior surfaces.', to: '/categories/exterior-paints', slug: 'exterior-paints' },
  { title: 'Waterproofing products', detail: 'Browse moisture-related product categories.', to: '/categories/waterproofing', slug: 'waterproofing' },
  { title: 'Wood and metal coatings', detail: 'Explore separate coating categories for each surface.', to: '/categories/wood-coatings', slug: 'wood-coatings', secondary: ['/categories/metal-paints', 'Metal Paints'] },
  { title: 'Surface preparation', detail: 'Browse putty and primer categories.', to: '/categories/putty', slug: 'putty', secondary: ['/categories/primer', 'Primer'] },
  { title: 'Painting tools', detail: 'Explore brushes, rollers and other tools.', to: '/categories/brushes-and-tools', slug: 'brushes-and-tools' }
]

function AboutColourExperience() {
  const [selected, setSelected] = useState(colours[0])
  const [finish, setFinish] = useState('glossy')
  const sceneProps = { colour: selected[1], finish, items: colours }
  return <section className="about-colour" aria-labelledby="about-colour-title">
    <div className="about-colour-ribbon" aria-hidden="true"><ColourRibbon /></div>
    <div className="wrap about-colour-grid">
      <div className="about-colour-copy">
        <p className="eyebrow">A little colour, a lot to explore</p>
        <SectionHeading id="about-colour-title">Find a shade that feels like you.</SectionHeading>
        <p>Choose an illustrative colour, change the finish and rotate the sample with a pointer or touch drag.</p>
        <StudioControls selected={selected} onSelect={setSelected} finish={finish} onFinish={setFinish} items={colours} />
        <Link className="pill primary about-colour-link" to="/colours">Explore the Colour Gallery <ArrowRight size={18} /></Link>
        <Link className="text-link" to={'/colours?hex='+encodeURIComponent(selected[1])}>Open selected shade in studio</Link>
      </div>
      <div className="about-colour-stage">
        <SceneContainer className="about-colour-scene" scene={ColourStudioScene} studio="pastel" quality="auto"
          size={[5.4, 5.1]} label={selected[0] + ' ' + finish + ' illustrative colour sphere and swatches'}
          sceneProps={sceneProps} fallback={<SceneFallback subject="sphere" colour={selected[1]} />} />
        <p>Illustrative colour and material preview. Physical paint may appear different; check a sample before choosing a colour.</p>
      </div>
    </div>
  </section>
}

function BusinessContactActions() {
  return <div className="about-business-journey-actions">
    <Link className="pill outlined" to="/calculator">Paint Calculator <ArrowRight size={17} /></Link>
    <Link className="pill outlined" to="/colours">Colour Gallery <ArrowRight size={17} /></Link>
    <Link className="pill outlined" to="/booking">Painter Booking <ArrowUpRight size={17} /></Link>
    <Link className="pill primary" to="/contact">Contact Us <ArrowRight size={17} /></Link>
    <p>Painter booking is still in development. Online appointments are not being scheduled.</p>
  </div>
}

export default function About() {
  useEffect(() => {
    document.title = 'About Us | G.K Traders Paints'
    let description = document.querySelector('meta[name="description"]')
    const created = !description
    if (!description) {
      description = document.createElement('meta')
      description.name = 'description'
      document.head.append(description)
    }
    const previous = description.content
    description.content = 'Explore G.K Traders Paints, paint categories, colour inspiration and painting solutions for your next project.'
    return () => {
      if (created) description.remove()
      else description.content = previous
    }
  }, [])

  return <div className="about-page">
    <section className="about-hero" aria-labelledby="about-hero-title">
      <div className="wrap about-hero-grid">
        <div className="about-hero-copy">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />
          <p className="eyebrow about-eyebrow"><span aria-hidden="true" />About G.K Traders Paints</p>
          <h1 id="about-hero-title" className="display-heading">More Than Paint.<br /><span>A World of <span className="about-world">Colour<BrushStroke className="about-title-stroke" /></span>.</span></h1>
          <p className="about-hero-description">Discover paint products, inspiring colours and practical painting solutions for your next project.</p>
          <div className="about-hero-actions">
            <PrimaryButton to="/products">Explore Our Products <ArrowRight size={19} /></PrimaryButton>
            <OutlineButton to="/contact">Get in Touch <ArrowUpRight size={18} /></OutlineButton>
          </div>
          <p className="about-hero-note"><Sparkles size={16} aria-hidden="true" /> Explore a useful next step for your project.</p>
        </div>
        <div className="about-hero-stage">
          <div className="about-hero-orbit about-orbit-one" aria-hidden="true" />
          <div className="about-hero-orbit about-orbit-two" aria-hidden="true" />
          <SceneContainer className="about-hero-scene" scene={AboutHeroScene} studio="bright" quality="auto"
            camera={[0, 0, 10]} size={[8, 6.2]} label="Illustrative paint bucket, brush, roller and colourful paint ribbons"
            fallback={<HeroPaintArtwork />} />
          <div className="about-hero-sticker" aria-hidden="true"><span>Colour</span><strong>for every<br />project</strong><i /></div>
        </div>
      </div>
      <span className="about-hero-drip about-drip-left" aria-hidden="true" />
      <span className="about-hero-drip about-drip-right" aria-hidden="true" />
    </section>

    <Reveal scroll><section className="about-who" aria-labelledby="about-who-title">
      <div className="wrap about-who-grid">
        <div className="about-who-art"><AboutPaintArtwork /><span className="about-art-caption"><Brush size={18} aria-hidden="true" /> Paint, colour and practical project ideas</span></div>
        <div className="about-who-copy">
          <p className="eyebrow">Who we are</p>
          <SectionHeading id="about-who-title">A helpful place to start your paint project.</SectionHeading>
          <p>G.K Traders Paints is a paint retail business focused on helping customers discover suitable paint products, colours and painting solutions. Product categories cover interior and exterior paints, waterproofing, wood coatings, metal paints, putty, primers and painting tools.</p>
          <p>Through this digital platform, customers can explore paint categories, discover colour combinations, estimate paint requirements and connect with the store for product enquiries.</p>
          <Link className="about-text-link" to="/products">Browse product categories <ArrowRight size={17} /></Link>
        </div>
      </div>
    </section></Reveal>

    <Reveal scroll><section className="about-purpose" aria-labelledby="about-purpose-title">
      <div className="about-purpose-ribbon" aria-hidden="true"><ColourRibbon /></div>
      <div className="wrap about-purpose-content">
        <div className="about-purpose-heading"><p className="eyebrow">Our purpose</p><SectionHeading id="about-purpose-title">Making Colour Discovery Simpler.</SectionHeading>
          <p>We want to make it easier to explore choices, understand project needs and find a useful next step.</p></div>
        <ul className="about-purpose-list">{purposePoints.map(([text, Icon], index) => <li key={text}>
          <span className={'about-purpose-icon purpose-tone-' + index}><Icon size={22} aria-hidden="true" /></span><span>{text}</span>
        </li>)}</ul>
        <div className="about-purpose-art"><MissionArtwork /></div>
      </div>
    </section></Reveal>

    <Reveal scroll><section className="about-beliefs" aria-label="Proposed vision and mission">
      <div className="wrap">
        <div className="about-section-intro"><p className="eyebrow">A direction for the experience</p><p>Proposed vision and mission</p></div>
        <div className="about-belief-grid">
          <article className="about-belief-card about-vision">
            <div><p className="eyebrow">Vision</p><h2>Make paint discovery feel clear, convenient and inspiring.</h2>
              <p>To make paint selection and colour discovery accessible, convenient and inspiring for customers.</p></div>
            <VisionArtwork /><span className="about-belief-label">A clear starting point</span>
          </article>
          <article className="about-belief-card about-mission">
            <div><p className="eyebrow">Mission</p><h2>Help every project find its next step.</h2>
              <p>To help customers explore paint products, understand painting requirements and connect with suitable painting solutions through a convenient digital experience.</p></div>
            <MissionArtwork /><span className="about-belief-label">Useful information, in one place</span>
          </article>
        </div>
      </div>
    </section></Reveal>

    <Reveal scroll><section className="about-expertise" aria-labelledby="about-expertise-title">
      <div className="wrap">
        <div className="about-section-intro about-expertise-intro"><div><p className="eyebrow">Explore by surface and task</p><SectionHeading id="about-expertise-title">Paint expertise for every corner of the project.</SectionHeading></div>
          <p>Start with a category to explore its current page and published product information.</p></div>
        <div className="about-category-grid">{categories.map((category, index) => <Link key={category.slug}
          className="about-category-card" style={{ '--about-category': categoryColours[index] }} to={'/categories/' + category.slug}>
          <span className="about-category-number">0{index + 1}</span><span className="about-category-art"><CategoryArt slug={category.slug} /></span>
          <span className="about-category-copy"><strong>{category.name}</strong><small>{categoryDescriptions[category.slug]}</small></span>
          <ArrowUpRight className="about-category-arrow" size={18} aria-hidden="true" />
        </Link>)}</div>
      </div>
    </section></Reveal>

    <Reveal scroll><section className="about-brands" aria-labelledby="about-brands-title">
      <div className="wrap">
        <div className="about-brands-heading"><div><p className="eyebrow">Names customers may recognize</p><SectionHeading id="about-brands-title">A range of brands to explore.</SectionHeading></div>
          <p>Brand names are shown for product discovery. Availability may vary.</p></div>
        <ul className="about-brand-grid">{brands.map((name, index) => <li key={name}>
          <Link id={brandAnchor(name)} className={'about-brand-link brand-mark-' + index} to={'/products?brand=' + encodeURIComponent(name)} aria-label={'Explore ' + name + ' products'}>
            <strong>{name}</strong><ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </li>)}</ul>
      </div>
    </section></Reveal>

    <Reveal scroll><section className="about-journey" aria-labelledby="about-journey-title">
      <div className="wrap">
        <div className="about-journey-heading"><p className="eyebrow">A simple path through the site</p><SectionHeading id="about-journey-title">From Colour Inspiration to Your Next Project.</SectionHeading></div>
        <ol className="about-journey-list">{journey.map(({ title, detail, to, icon: Icon }, index) => <li key={title}>
          <Link to={to} className="about-journey-card"><span className={'about-journey-icon journey-tone-' + index}><Icon size={23} aria-hidden="true" /></span>
            <span className="about-journey-step">Step 0{index + 1}</span><strong>{title}</strong><small>{detail}</small><span className="about-journey-link">Explore <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
        </li>)}</ol>
      </div>
    </section></Reveal>

    <Reveal scroll><section className="about-values" aria-labelledby="about-values-title">
      <div className="wrap">
        <div className="about-values-heading"><div><p className="eyebrow">Principles for the experience</p><SectionHeading id="about-values-title">The details that make a project easier.</SectionHeading></div>
          <p>These proposed principles shape how information and next steps are presented.</p></div>
        <ul className="about-value-grid">{values.map(([title, detail, Icon], index) => <li key={title} className={'about-value-card value-tone-' + index}>
          <span><Icon size={23} aria-hidden="true" /></span><h3>{title}</h3><p>{detail}</p>
        </li>)}</ul>
      </div>
    </section></Reveal>

    <Reveal scroll><AboutColourExperience /></Reveal>

    <Reveal scroll><section className="about-solutions" aria-labelledby="about-solutions-title">
      <div className="wrap">
        <div className="about-solutions-heading"><div><p className="eyebrow">Painting solutions</p><SectionHeading id="about-solutions-title">Explore products for the work ahead.</SectionHeading></div>
          <p>Browse a relevant category, plan project quantities or find the contact options currently available.</p></div>
        <div className="about-solution-grid">{solutionLinks.map(({ title, detail, to, slug, secondary }, index) => <article key={title} className={'about-solution-card solution-tone-' + index}>
          <Link to={to} className="about-solution-main"><span className="about-solution-art"><CategoryArt slug={slug} /></span>
            <span><strong>{title}</strong><small>{detail}</small></span><ArrowUpRight size={17} aria-hidden="true" /></Link>
          {secondary && <Link className="about-solution-secondary" to={secondary[0]}>{secondary[1]} <ArrowRight size={15} aria-hidden="true" /></Link>}
        </article>)}</div>
        <BusinessContactActions />
      </div>
    </section></Reveal>

    <Reveal scroll><BusinessInformation /></Reveal>

    <section className="about-final" aria-labelledby="about-final-title">
      <div className="about-final-wave" aria-hidden="true"><ColourRibbon /></div>
      <div className="wrap about-final-panel">
        <div className="about-final-copy"><p className="eyebrow">G.K Traders Paints</p><SectionHeading id="about-final-title">Let’s Bring Your Next Project to Life.</SectionHeading>
          <p>Explore colours, discover paint products and connect with G.K Traders Paints for your painting enquiries.</p>
          <div className="about-final-actions"><PrimaryButton to="/products">Explore Products <ArrowRight size={18} /></PrimaryButton>
            <OutlineButton to="/contact">Contact Us <ArrowUpRight size={17} /></OutlineButton></div>
          <BusinessWhatsAppAction />
        </div>
        <div className="about-final-art-wrap"><FinalPaintArtwork /></div>
      </div>
    </section>
  </div>
}

function BusinessWhatsAppAction() {
  const { business } = useBusiness()
  return business.whatsappEnabled !== false && business.whatsapp ? <WhatsApp number={business.whatsapp} message={business.whatsappGeneralMessage} className="about-final-whatsapp" /> : null
}
