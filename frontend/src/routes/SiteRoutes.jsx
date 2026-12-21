import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { PublicLayout, AdminLayout } from '../components/layout/Layouts'
import Home from '../pages/Home'

const Login = lazy(() => import('../pages/Admin/Login'))
const Admin = lazy(() => import('../pages/Admin'))
const NotFound = lazy(() => import('../pages/NotFound'))
const Products = lazy(() => import('../pages/Products'))
const ProductDetails = lazy(() => import('../pages/ProductDetails'))
const ProductsCategory = lazy(() => import('../pages/Products/Category'))
const ColourGallery = lazy(() => import('../pages/ColourGallery'))
const PaintCalculator = lazy(() => import('../pages/PaintCalculator'))
const Offers = lazy(() => import('../pages/Offers'))
const OfferDetails = lazy(() => import('../pages/Offers/Details'))
const Contact = lazy(() => import('../pages/Contact/ContactPage'))
const Booking = lazy(() => import('../pages/Booking'))
const Loyalty = lazy(() => import('../pages/Loyalty'))
const Blog = lazy(() => import('../pages/Blog'))
const BlogDetails = lazy(() => import('../pages/Blog/Details'))
const Catalogue = lazy(() => import('../pages/Catalogue'))
const Privacy = lazy(() => import('../pages/Privacy'))
const Terms = lazy(() => import('../pages/Terms'))
const About = lazy(() => import('../pages/About'))
const Visualizer = lazy(() => import('../pages/Visualizer'))
const Studio = import.meta.env.DEV ? lazy(() => import('../components/three/showcase/Showcase')) : null

function page(component) {
  return <Suspense fallback={<div className="route-loading wrap" role="status">Loading page…</div>}>{component}</Suspense>
}

export default function SiteRoutes({ session, onSession }) {
  return <Routes>
    {import.meta.env.DEV && <Route path="/dev/3d" element={page(<Studio />)} />}
    <Route element={<PublicLayout />}>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={page(<About />)} />
      <Route path="/products" element={page(<Products />)} />
      <Route path="/products/:slug" element={page(<ProductDetails />)} />
      <Route path="/categories/:slug" element={page(<ProductsCategory />)} />
      <Route path="/colours" element={page(<ColourGallery />)} />
      <Route path="/calculator" element={page(<PaintCalculator />)} />
      <Route path="/offers" element={page(<Offers />)} />
      <Route path="/offers/:slug" element={page(<OfferDetails />)} />
      <Route path="/contact" element={page(<Contact />)} />
      <Route path="/visualizer" element={page(<Visualizer />)} />
      <Route path="/booking" element={page(<Booking />)} />
      <Route path="/loyalty" element={page(<Loyalty />)} />
      <Route path="/blog" element={page(<Blog />)} />
      <Route path="/blog/:slug" element={page(<BlogDetails />)} />
      <Route path="/catalogue" element={page(<Catalogue />)} />
      <Route path="/privacy" element={page(<Privacy />)} />
      <Route path="/terms" element={page(<Terms />)} />
      <Route path="*" element={page(<NotFound />)} />
    </Route>
    <Route element={<AdminLayout />}>
      <Route path="/admin/login" element={page(<Login onSession={onSession} />)} />
      <Route path="/admin/*" element={page(<Admin session={session} onSession={onSession} />)} />
    </Route>
  </Routes>
}
