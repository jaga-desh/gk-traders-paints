# G.K Traders Paints requirements

The store helps customers choose paints and colours, estimate requirements and enquire about products and services. The approved scope is divided into 20 phases. This delivery covers initialization, dependencies, routes, data design, server and security foundations, reusable 3D safeguards, tests and documentation.

## Route contract

| Path | Screen |
| --- | --- |
| / | Home, including a category rail and text-only brand showcase |
| /about | About Us |
| /products | Products |
| /products/:slug | Product Details |
| /categories/:slug | Product Category |
| /colours | Colour Gallery |
| /calculator | Paint Calculator |
| /offers | Offers |
| /contact | Contact Us |
| /visualizer | AI Room Colour Visualizer |
| /booking | Painter Booking |
| /loyalty | Loyalty Rewards |
| /blog | Blog |
| /blog/:slug | Blog Details |
| /catalogue | Digital Catalogue |
| /privacy | Privacy Policy |
| /terms | Terms and Conditions |
| /admin/login | Administrator sign-in |
| /admin | Protected dashboard shell |
| * | Page not found with home link |

All 16 public feature routes in the middle of the table use explicit development placeholders. The dashboard has no management actions yet. The root always renders Home, regardless of sign-in state.

## Client constraints

- Provide responsive, keyboard-accessible controls. Respect reduced motion and WebGL limitations.
- Use Colour Carnival styling and original paint-led imagery. Exclude decorative room, furniture and bedroom photography. Room imagery belongs only in the visualizer with user permission or a suitable licence.
- Keep the eight requested categories and six showcase brands. No implied dealer status, partner marks, inventory, price, coverage figure or offer without approval.
- Use an isolated restricted database account, incremental migrations, validation and administrative authorization. Protect customer records, credentials and uploads.
- Future work includes search and filters, category management, colour inspiration, estimation, enquiry validation, WhatsApp and Maps, AI recommendations, room visualisation with before/after control, appointments, loyalty, editorial content and a QR catalogue.
- Keep business details, model configuration and credentials out of client bundles until verified. Only explicitly public business data may be exposed.
