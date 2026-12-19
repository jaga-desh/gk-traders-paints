import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { PublicLayout, AdminLayout } from '../components/layout/Layouts'
import Home from '../pages/Home'
import Login from '../pages/Admin/Login'
import Admin from '../pages/Admin'
import NotFound from '../pages/NotFound'
import Products from '../pages/Products'
import ProductDetails from '../pages/ProductDetails'
import ProductsCategory from '../pages/Products/Category'
import ColourGallery from '../pages/ColourGallery'
import PaintCalculator from '../pages/PaintCalculator'
import Offers from '../pages/Offers'
import OfferDetails from '../pages/Offers/Details'
import Contact from '../pages/Contact/ContactPage'
import Visualizer from '../pages/Visualizer'
import Booking from '../pages/Booking'
import Loyalty from '../pages/Loyalty'
import Blog from '../pages/Blog'
import BlogDetails from '../pages/Blog/Details'
import Catalogue from '../pages/Catalogue'
import Privacy from '../pages/Privacy'
import Terms from '../pages/Terms'

const Studio = import.meta.env.DEV ? lazy(() => import('../components/three/showcase/Showcase')) : null
const About = lazy(() => import('../pages/About'))

export default function SiteRoutes({ session, onSession }) {
  return (
    <Routes>
      {import.meta.env.DEV && <Route path="/dev/3d" element={<Suspense fallback={<p role="status">Loading studio…</p>}><Studio /></Suspense>} />}
      <Route element={<PublicLayout />}>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<Suspense fallback={<p role="status">Loading About Us page…</p>}><About /></Suspense>} />
      <Route path="/products" element={<Products />} />
      <Route path="/products/:slug" element={<ProductDetails />} />
      <Route path="/categories/:slug" element={<ProductsCategory />} />
      <Route path="/colours" element={<ColourGallery />} />
      <Route path="/calculator" element={<PaintCalculator />} />
      <Route path="/offers" element={<Offers />} />
      <Route path="/offers/:slug" element={<OfferDetails />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/visualizer" element={<Visualizer />} />
      <Route path="/booking" element={<Booking />} />
      <Route path="/loyalty" element={<Loyalty />} />
      <Route path="/blog" element={<Blog />} />
      <Route path="/blog/:slug" element={<BlogDetails />} />
      <Route path="/catalogue" element={<Catalogue />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="*" element={<NotFound />} />
      </Route>
      <Route element={<AdminLayout />}>
        <Route path="/admin/login" element={<Login onSession={onSession} />} />
        <Route path="/admin/*" element={<Admin session={session} onSession={onSession} />} />
      </Route>
    </Routes>
  )
}
