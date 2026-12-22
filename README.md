# Marea Foods — premium seafood storefront

Next.js App Router, React, TypeScript, Three.js / WebGL, Lenis and MongoDB. Original Marea logo, supplied PDF and generated editorial seafood imagery. No external image requests are needed. Photography is illustrative rather than a verified photograph of each SKU.

## Run
```bash
npm install
npm run dev
```
Open http://localhost:3000. `npm run build` then `npm start` for production, `npm run test` for input/catalog checks, `npm run check` for types.

## MongoDB
Copy .env.example to .env.local and provide a dedicated MongoDB URI/database. Run `npm run seed` to add 30 catalog products and unique indexes; existing edits are preserved. Product listing reads active database products; before configuration or during a database outage, the supplied catalog provides a browse-only fallback. The inquiry API refuses to claim persistence when the database isn't configured or accessible. Requests store contact data, quantities and product names in the inquiries collection. For production, set rate limiting at the reverse proxy, restrict Mongo user permissions, use HTTPS and configure retention/privacy notices. Do not expose Mongo credentials.

## Storefront
Search, category filters, sort, detail pages, localStorage quote basket, units/quantity, WhatsApp inquiry and online inquiry POST. Prices, stock, payment gateway, shipment and tax rules were not in the provided catalog; quote-based ordering deliberately avoids fake prices/checkout. Merchant can add verified live commerce integrations later.

## Design & motion
Marea navy, sea-glass teal, antique gold and ivory. Based on the supplied mood/reference, not copied from it. Three.js draws an original scroll-responsive water/caustic shader, with pointer interaction; Lenis synchronises smooth wheel scrolling. Reduced-motion and WebGL fallback, adaptive pixel ratio and visibility-aware rendering. Libraries: https://github.com/mrdoob/three.js and https://github.com/darkroomengineering/lenis (MIT licenses); dependencies installed from npm, not cloned as an entire template.

## Local MongoDB without Docker
On this development machine, run `npm run db:local` in a separate terminal. It starts a dedicated local MongoDB server on 127.0.0.1:27028 with persistent project data in .local-db/ and a cached MongoDB 8 binary. No external access. Then run `npm run seed` and `npm run dev`. The Docker Compose option uses the same port; **choose one**, not both. This local unauthenticated DB is for development only. Use an authenticated MongoDB deployment and HTTPS in production.

## Verification
`npm run test:browser` expects a running server at TEST_BASE_URL (default http://127.0.0.1:3010). Install Chromium first using `npx playwright install chromium --only-shell`. `npm run test:mongo` needs a production build and starts an isolated disposable MongoDB instance; it asserts live catalog edits and inquiry persistence without touching the local/production data. If needed, set MONGOMS_DISTRO=ubuntu-24.04 on an unsupported Linux distribution.

## Astro landing + Next.js commerce

The homepage is statically compiled by Astro from `landing/src/pages/index.astro` into `public/landing/index.html`, served at / by a Next.js beforeFiles rewrite. Next handles /shop, product details, MongoDB, inquiries and the quote basket. Run `npm run dev` or `npm run build` to compile Astro before Next. Run `npm run build:landing` after landing edits. Run `npm run test:landing` against a running preview (set TEST_BASE_URL).

The two-chapter landing lazily imports Three.js; a five-mode bounded cross-section solver represents the free surface, transfers the liquid horizontally from scroll acceleration, and feeds a single full-screen optical shader. Texture refraction, absorption and surface reflections are approximated in real time, not full Navier–Stokes fluid dynamics. The renderer uses a pixel budget, adaptive resolution and native scrolling; it is destroyed outside the two chapters and on background tabs. Reduced-motion and WebGL-disabled users get two static chapters unless they tap the motion pill.

Research references: Astro islands architecture (https://docs.astro.build/en/concepts/islands/); Evan Wallace style height-field Three.js water (https://jeantimex.github.io/threejs-water/); Three.js water-level shader example (https://github.com/michua3cm/water-level-wave-shader). The tank solver and shader are original, reusing existing Marea image assets, no third-party shader code copied.

### Pointer repulsion

The two chapters also use a bounded, damped two-dimensional wave field (R/G/B texture = elevation and slopes). Cursor motion applies volume-compensated local pressure impulses along the actual pointer path, while touch presses queue an impulse even if the finger is released before the next frame. The projected free surface dips and the photo refracts through the resulting normals. The wave field is destroyed with the Three.js canvas at the collection. Run `npm run test:cursor` with TEST_BASE_URL pointing at the preview to verify desktop hover, decay, touch and commerce isolation.

Reference: Evan Wallace's WebGL Water heightfield demonstration, used as conceptual inspiration (https://github.com/evanw/webgl-water); the source implementation here is original.

## Sea-market shop redesign + deep-sea bubble chapters

**Landing (`landing/src/pages/index.astro`).** Two deep chapters sit between the collections and the story: "Fresh from the water" (art from the supplied *part bubble* poster) and "So fresh, it tastes like the open sea" (art from the supplied *bubble 2* poster). The art is feathered with CSS masks, bled to the screen edge and revealed on scroll, so it blends into the section instead of sitting in a card frame. The pictures are live: `lib/live-art.js` runs a WebGL shader that ripples the water, adds light rays, caustics, rising bubbles and pointer ripples inside the art. `landing/src/scripts/bubbles.js` adds glassy bubbles with a WebGL thin-film shader (Canvas2D fallback). The hero and second scene get only a few small, slow bubbles and no fish; the deep chapters get a few more bubbles plus two small, calm fish. Bubbles drift up slowly and swirl gently around the cursor. The layer is lazy-loaded, mounts near the viewport, pauses offscreen and on hidden tabs, caps pixel ratio, uses fewer bubbles on mobile, and stays off for `prefers-reduced-motion` (a pill turns motion on for the session). `npm run test:bubbles` checks frames, motion, pause, mobile and reduced motion.

**Shop (`/shop`).** Redesigned as a deep-blue sea market: a promo hero with a live water picture (`components/WaterArt.tsx` uses the same `lib/live-art.js` shader, feathered into the hero instead of a framed photo), floating seafood medallions, a knife, lemon, herbs, swimming fish and rising bubbles behind the catalogue. Three curated rows (Today's sea market deals, New in the cold room, Popular right now) show all 30 products in wrapping grids — no sideways scrolling, no product-row scrollbar. The page scrollbar is hidden while wheel, touch and keyboard scroll still work. The sticky filter bar holds search, collection, format, sort, grid/list view and saved items; the wishlist is stored in `localStorage`. Clicking any product opens an in-place `<dialog>` with its photo, product copy (`lib/product-copy.ts`), format, storage, save and WhatsApp/basket actions — no route change. The `/shop/[id]` route stays for direct links. The quote basket and inquiry API are unchanged.

References used for ideas (original code written here, nothing copied): threex.bubble (https://jeromeetienne.github.io/threex.bubble/), DavidHDev/react-bits (https://github.com/DavidHDev/react-bits) for bubble/background motion patterns, and the supplied sea-market layout image for the shop. The quote-basket + inquiry flow is kept from the existing storefront; no fake prices or checkout were added because the catalogue has no verified prices.
