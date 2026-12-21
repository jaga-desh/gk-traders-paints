import { lazy, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Brush, Calculator, BookOpen, CalendarDays, Palette, ShieldCheck, Sparkles, SwatchBook, Wrench } from 'lucide-react'
import PaintScene from '../../components/three/PaintScene'
import SceneContainer from '../../components/three/SceneContainer'
import SceneFallback from '../../components/three/fallbacks/SceneFallback'
import StudioControls from '../../components/three/core/StudioControls'
import Feed from './Feed'
import { collections, categoryCopy, features } from './data'
import Reveal from '../../components/animations/Reveal'
import { BrushStroke, Rays } from '../../components/paint/Patterns'
import { PrimaryButton, OutlineButton, SectionHeading, CategoryArt } from '../../components/ui'
import { brands, categories } from '../../utils/catalogue'
import { brandAnchor } from '../../utils/navigation'
import { colours } from '../../components/three/utils/options'
import { useBusiness } from '../../context/Business'
import { WhatsApp } from '../../components/layout/Contacts'
import HomeBanners from './Banners'

const ColourStudio = lazy(() => import('../../components/three/scenes/ColourStudioScene'))
const OfferScene = lazy(() => import('../../components/three/scenes/OfferScene'))
const CalculatorScene = lazy(() => import('../../components/three/scenes/CalculatorScene'))
const icons = [Sparkles,ShieldCheck,Brush,Wrench,SwatchBook,BookOpen,Calculator,CalendarDays]
const tone = ['peach','sky','aqua','amber','lavender','vanilla','mint','sunshine']

export default function Home() {
  const { business } = useBusiness()
  const [sample,setSample] = useState(colours[0])
  const [finish,setFinish] = useState('satin')
  const [collection,setCollection] = useState('Sunshine')
  const [levels] = useState([63])
  const items = collections[collection].map(([name,hex])=>[name,hex])
  const selected = items.find(value=>value[1]===sample[1]) || items[0]
  return <>
    <section className="hero">
      <div className="wrap hero-inner">
        <Reveal className="hero-copy">
          <p className="hero-brand"><span className="brand-dot"/> G.K TRADERS PAINTS</p>
          <h1 className="display-heading"><span className="first-line">Bring Every<Rays className="rays" /></span>{' '}
            <span className="second-line"><span className="painted">Colour<BrushStroke className="swash" /></span> to Life.</span>
          </h1>
          <p>Premium Paints. Beautiful Colours. <span>Endless Possibilities.</span></p>
          <p className="hero-description">Discover vibrant colours, quality paint products and reliable painting solutions for every surface.</p>
          <div className="actions">
            <PrimaryButton to="/products">Explore Paints <ArrowRight size={20} /></PrimaryButton>
            <OutlineButton to="/colours"><Palette size={20} /> Discover Colours</OutlineButton>
          </div>
          <Link className="hero-calculator" to="/calculator"><Calculator size={17}/> Calculate Paint <ArrowUpRight size={15}/></Link>
        </Reveal>
        <PaintScene />
      </div>
      <span className="hero-drip drip-one" aria-hidden="true"/><span className="hero-drip drip-two" aria-hidden="true"/>
    </section>
    <HomeBanners />
    <Reveal scroll><section className="home-section category-section wrap" aria-labelledby="category-title">
      <div className="section-intro"><div><p className="eyebrow">Find your starting point</p><SectionHeading id="category-title">Made for every surface.</SectionHeading></div><p>Explore paints, preparation and tools for projects inside and out.</p></div>
      <div className="category-grid">{categories.map(({name,slug},i)=>{const Icon=icons[i];return <Link key={slug} to={'/categories/'+slug} className={'category-tile '+tone[i]}>
        <span className="category-count">0{i+1}</span><CategoryArt slug={slug}/><Icon className="category-mark" size={21}/><span className="category-copy"><strong>{name}</strong><small>{categoryCopy[i]}</small></span><ArrowUpRight className="category-arrow" size={19}/>
      </Link>})}</div>
    </section></Reveal>

    <Reveal scroll><section className="brand-band" aria-labelledby="brand-title"><div className="wrap"><div className="section-intro"><div><p className="eyebrow">Explore familiar names</p><SectionHeading id="brand-title">Brands for your next project.</SectionHeading></div><Link className="text-link" to="/products">Explore products <ArrowRight size={17}/></Link></div><ul className="brand-grid">{brands.map(name=><li key={name}><Link id={brandAnchor(name)} className="brand-link" to={'/products?brand='+encodeURIComponent(name)} aria-label={'Explore '+name+' products'}><span className="brand-card">{name}</span><ArrowUpRight size={16}/></Link></li>)}</ul><p className="brand-note">Brand names shown for product discovery. Stock and brand availability may vary.</p></div></section></Reveal>

    <Reveal scroll><section className="home-section spectrum-section" aria-labelledby="spectrum-title"><div className="wrap spectrum-wrap"><div><p className="eyebrow">A little colour goes a long way</p><SectionHeading id="spectrum-title">Find a shade that feels like you.</SectionHeading><p>Explore an illustrative palette, then continue to the Colour Gallery.</p><Link className="pill primary-btn" to="/colours">Discover more colours <ArrowRight size={17}/></Link></div><div className="spectrum-art" aria-hidden="true"><span/><span/><span/><span/><span/><span/><span/></div></div><div className="spectrum-swatches" aria-label="Choose an illustrative colour">{colours.map(([name,hex])=><button key={name} type="button" aria-label={'Choose '+name+' '+hex} aria-pressed={sample[1]===hex} onClick={()=>setSample([name,hex])} style={{'--swatch':hex}}><span/>{name}</button>)}</div></section></Reveal>

    <Reveal scroll><section className="home-section colour-section" aria-labelledby="colour-title"><div className="wrap colour-layout"><div className="colour-copy"><p className="eyebrow">Colour studio · Illustrative samples</p><SectionHeading id="colour-title">Your colour, your canvas.</SectionHeading><p>Explore one of our curated colour collections. Try glossy or matte finishes and see the sample change.</p><label className="collection-select">Collection<select value={collection} onChange={e=>{setCollection(e.target.value);setSample(collections[e.target.value][0])}}>{Object.keys(collections).map(name=><option key={name}>{name}</option>)}</select></label><StudioControls selected={selected} onSelect={setSample} finish={finish} onFinish={setFinish} items={items}/><Link className="pill primary-btn" to="/colours">Discover more colours <ArrowRight size={17}/></Link><Link className="text-link" to={'/colours?hex='+encodeURIComponent(selected[1])}>Open selected shade in studio</Link></div><div className="colour-stage"><SceneContainer scene={ColourStudio} studio="pastel" size={[5.5,5.5]} label={selected[0]+' '+finish+' illustrative paint sample'} sceneProps={{colour:selected[1],finish,onSelect:setSample,items}} fallback={<SceneFallback subject="sphere" colour={selected[1]}/>}/><p className="preview-disclaimer">Illustrative colour preview. Check a physical sample for the actual colour and finish.</p></div></div></section></Reveal>

    <Reveal scroll><section className="home-section product-section" aria-labelledby="product-title"><div className="wrap"><div className="section-intro"><div><p className="eyebrow">Product discovery</p><SectionHeading id="product-title">Featured from the range.</SectionHeading></div><Link className="text-link" to="/products">Explore products <ArrowRight size={17}/></Link></div><Feed resource="products"/></div></section></Reveal>

    <Reveal scroll><section className="home-section calculator-home" aria-labelledby="calc-title"><div className="wrap calc-layout"><div><p className="eyebrow">Plan before you paint</p><SectionHeading id="calc-title">Get a clearer idea of what you need.</SectionHeading><p>The full paint estimate will use room dimensions, surface area, number of coats and verified paint coverage.</p><p className="preview-disclaimer">Illustration only. This preview does not estimate your paint quantity.</p><Link className="pill primary-btn" to="/calculator">Calculate your paint <ArrowRight size={17}/></Link></div><SceneContainer scene={CalculatorScene} animate={false} studio="warm" size={[4.8,4.8]} label="Illustrative paint bucket fill" sceneProps={{levels,colour:'#FF781F'}} fallback={<SceneFallback levels={levels} colour="#FF781F"/>}/></div></section></Reveal>

    <Reveal scroll><section className="home-section offer-section" aria-labelledby="offer-title"><div className="wrap offer-layout"><div><p className="eyebrow">From our offers</p><SectionHeading id="offer-title">Good things are worth discovering.</SectionHeading><Feed resource="offers"/><Link className="pill dark-btn" to="/offers">Explore offers <ArrowRight size={17}/></Link></div><SceneContainer scene={OfferScene} studio="glossy" label="Illustrative paint bucket and ribbons" sceneProps={{colour:'#FF781F'}} fallback={<SceneFallback subject="can"/>}/></div></section></Reveal>

    <Reveal scroll><section className="home-section feature-section" aria-labelledby="feature-title"><div className="wrap"><div className="section-intro"><div><p className="eyebrow">More ways to get started</p><SectionHeading id="feature-title">A helpful next step.</SectionHeading></div><p>Explore available tools and see the current status of each service.</p></div><div className="feature-grid">{features.map(([title,description,to,subject],i)=>{const featureImage=title==='AI Room Colour Visualizer'?'/images/features/feature-visualizer-brush.webp':title==='Colour Harmonies'?'/images/features/feature-colour-wheel.webp':title==='Digital Catalogue'?'/images/features/feature-digital-catalogue.webp':title==='Painter Booking'?'/images/features/feature-painter-booking-roller.webp':null;const status=to==='/visualizer'?'Room studio':to==='/colours'?'Colour gallery':to==='/booking'?'Appointment requests':to==='/loyalty'?'Membership registration':to==='/catalogue'?'Catalogue':'Room studio';return <Link key={title} to={to} className={'feature-card '+tone[i%tone.length]+(featureImage?' feature-card-illustrated':'')}>
        {featureImage?<img className="feature-illustration" src={featureImage} alt="" aria-hidden="true" loading="lazy" decoding="async"/>:<CategoryArt slug={subject}/>}
        <span className="eyebrow">{status}</span><h3>{title}</h3><p>{description}</p><span className="text-link">Explore <ArrowUpRight size={16}/></span></Link>})}</div></div></section></Reveal>

    <Reveal scroll><section className="home-section service-section"><div className="wrap"><p className="eyebrow">Here to help with the next step</p><SectionHeading>Paint, colour and project support.</SectionHeading><div className="service-grid"><article><SwatchBook/><h3>Explore product variety</h3><p>Browse paint categories and available products.</p></article><article><Palette/><h3>Discover colours</h3><p>Choose an illustrative starting point for your project.</p></article><article><Calculator/><h3>Plan your estimate</h3><p>Use the paint calculator when project details are ready.</p></article><article><Wrench/><h3>Ask about your project</h3><p>Get in touch to discuss the surface and tools you need.</p></article></div></div></section></Reveal>

    <Reveal scroll><section className="home-section consult-section"><div className="wrap consult-panel"><div><p className="eyebrow">Friendly project guidance</p><SectionHeading>Find the Right Paint for Your Project.</SectionHeading><p>Tell us what you’re working on and ask about the next step.</p><div className="actions"><PrimaryButton to="/booking">Book an Appointment <ArrowRight size={18}/></PrimaryButton><OutlineButton to="/contact">Contact Us</OutlineButton></div></div><div className="consult-art"><img className="consult-roller" src="/images/features/feature-painter-booking-roller.webp" alt="" aria-hidden="true" loading="lazy" decoding="async"/></div></div></section></Reveal>

    <Reveal scroll><section className="home-section blog-section" aria-labelledby="blog-title"><div className="wrap"><div className="section-intro"><div><p className="eyebrow">Ideas for your project</p><SectionHeading id="blog-title">From the painting guide.</SectionHeading></div><Link className="text-link" to="/blog">Explore the blog <ArrowRight size={17}/></Link></div><Feed resource="blog"/></div></section></Reveal>

    <Reveal scroll><section className="home-section catalogue-section"><div className="wrap catalogue-layout"><div><p className="eyebrow">A range to explore</p><SectionHeading>Take the colour conversation with you.</SectionHeading><p>Browse the digital catalogue by paint category and available store brands.</p><Link className="pill primary-btn" to="/catalogue">Explore digital catalogue <ArrowRight size={17}/></Link></div><div className="catalogue-art" aria-hidden="true">{['#FF781F','#FFD43B','#FF7295','#A78BFA','#62C9F5','#78DFC0'].map(color=><span key={color} style={{'--swatch':color}}/>)}</div></div></section></Reveal>

    <section className="home-final"><div className="wrap final-panel"><div><p className="eyebrow">G.K Traders Paints</p><h2>Your Next Colour Starts Here.</h2><p>Explore the range or get in touch about your project.</p></div><div className="actions"><PrimaryButton to="/contact">Contact Us <ArrowRight size={18}/></PrimaryButton><OutlineButton to="/products">Explore Products</OutlineButton>{business.whatsappEnabled !== false && <WhatsApp number={business.whatsapp} message={business.whatsappGeneralMessage} />}</div></div></section>
  </>
}
