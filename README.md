# Marea Foods — premium seafood storefront

Next.js App Router, React, TypeScript, Three.js / WebGL, Lenis, Neon Postgres and Neon Object Storage. Original Marea logo, supplied PDF and generated editorial seafood imagery. No external image requests are needed. Photography is illustrative rather than a verified photograph of each SKU.

## Run
```bash
npm install
npm run dev
```
Open http://localhost:3000. `npm run build` then `npm start` for production, `npm run test` for input/catalog checks, `npm run check` for types.

## Neon Postgres + Object Storage
`neon.ts` declares the `uploads` bucket. Run `neon deploy` to apply it and pull `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and the `AWS_*` storage variables into `.env.local`, then run `npm run db:migrate` to create the `products` and `inquiries` tables and seed the 30 catalogue products. Existing product edits are preserved. Product pages read active rows from Neon Postgres; before configuration or during an outage, the bundled catalogue is the fallback. Uploaded product images live in the `uploads` bucket and are served through `/api/media/...`. The inquiry API stores contact data, quantities and product names in `inquiries`; it returns 503 when the database is not configured. Use pooled `DATABASE_URL` for app traffic and direct `DATABASE_URL_UNPOOLED` for migrations. For production, use HTTPS, restrict access at the proxy and keep credentials out of commits.

## Storefront
Search, category filters, sort, detail pages, localStorage quote basket, units/quantity, WhatsApp inquiry and online inquiry POST. Prices, stock, payment gateway, shipment and tax rules were not in the provided catalog; quote-based ordering deliberately avoids fake prices/checkout. Merchant can add verified live commerce integrations later.

## Design & motion
Marea navy, sea-glass teal, antique gold and ivory. Based on the supplied mood/reference, not copied from it. Three.js draws an original scroll-responsive water/caustic shader, with pointer interaction; Lenis synchronises smooth wheel scrolling. Reduced-motion and WebGL fallback, adaptive pixel ratio and visibility-aware rendering. Libraries: https://github.com/mrdoob/three.js and https://github.com/darkroomengineering/lenis (MIT licenses); dependencies installed from npm, not cloned as an entire template.

## Local database (legacy)
The old MongoDB scripts (`npm run db:local`, `npm run seed`) are kept for reference only. The app now uses Neon Postgres: set `DATABASE_URL` in `.env.local` and run `npm run db:migrate`.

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

## Typography, navbar, shop sides, scroll reveal and water loader

**Typography.** The site now self-hosts Fraunces (display serif, roman + italic) and Manrope (sans) from `public/fonts/`, preloaded in `app/layout.tsx` and `landing/src/pages/index.astro`. Headlines use optical sizing and the WONK/SOFT axes; italic accents use the italic cut. Small labels (`.kicker`, `.eyebrow`, `.market-kicker`) are tracked uppercase with thin rules above and below, following the supplied poster reference.

**Navbar.** Both headers are taller and roomier: larger link text, wider gaps, bigger basket button. All five links stay visible on desktop and tablet; the menu collapses only below the existing mobile breakpoints (760px on the shop, 670px on the landing).

**Shop sides + motion.** `ShopGrid.tsx` now renders 26 rising bubbles, four drifting fish and two round side photos (`public/images/seafood-1.jpg` lobster, `seafood-2.jpg` crab) that drift gently at the page gutters on screens wider than 600px. The catalogue wrap is 1280px wide so the side photos sit in the outer gutters and do not sit under the cards. Row corner medallions use the same photos.

**Scroll reveal.** `ShopGrid.tsx` adds a `reveal-ready` class after mount and uses an IntersectionObserver to reveal the catalogue heading, collection cards (staggered), the results heading, each product row, the promo strip and filtered grids. Without JavaScript, or with reduced motion on, content is visible at once.

**Water splash loader.** `public/water-boot.js` + `public/water-loader.js` + `public/vendor/gsap.min.js`:
- Clicking any shop link on the landing page shows the overlay at once, then navigates. A `sessionStorage` flag lets the shop page continue the same splash.
- A direct first visit to `/shop` shows the loader before the page is revealed. Repeat navigation in the same session skips it.
- Rendering is a real-time WebGL2 full-screen fragment shader: a turbulent left-to-right water band with refracting streaks, bubbles, foam crests, trailing foam and spray droplets. Moving or tapping disturbs the surface with a damped ripple.
- A GSAP timeline drives the 2.35s reveal and the title/UI fade. The overlay can be skipped with the Skip button or Escape.
- Fallback: a CSS wave animation shows while scripts load and if WebGL2 is unavailable. A 6.5s safety timer always removes the overlay. With `prefers-reduced-motion` (and no motion opt-in) the loader is not shown and content is visible immediately.
- No pre-baked Blender Mantaflow clip is used in the loader. The scripts in `scripts/blender/` were a prototype and did not produce a splash good enough to ship, so the loader is fully procedural. `npm run test:loader` checks desktop, mobile, repeat navigation and reduced motion.

`npm run test:loader` (set `TEST_BASE_URL` to the running server).

## Store dashboard, starting prices, Neon wiring and fixes

**Dashboard (`/admin`).** A single-owner dashboard protected by `ADMIN_PASSWORD` and a signed, HttpOnly session cookie (`ADMIN_SESSION_SECRET`). Sign in at `/admin` with the password stored in `.env.local`. The form creates or edits a product: upload an image (JPG, PNG, WebP or AVIF, up to 5 MB), set the name, collection, starting price, description, format, badge and visibility. Changes save to Neon Postgres, the image saves to the Neon `uploads` bucket, and the shop, home and product pages refresh at once. Delete removes the row and its uploaded image. The list has search, edit, show/hide and delete controls.

**Starting prices.** Product cards show `From ₹…`, the product dialog and detail page show `Starting from ₹…`, and the shop sort menu has `Price: starting low` and `Price: high to low`. Default seed prices live in `lib/prices.json`; the dashboard overrides them in Postgres.

**Loader + landing fixes.** The splash now continues from the landing page into `/shop` instead of starting again: it resumes at the current progress and only finishes the run. The old top-level CSS view transitions were removed from both the shop and landing styles so only one animation plays and the landing no longer blinks. The landing no longer restarts the hero title animation when the water renderer starts, visible reveal blocks are kept visible, and a back/forward-cache handler removes any leftover splash when returning from `/shop`.

**Secrets.** `.env.local` is gitignored and mode `600`. `npm run secrets:seal` encrypts it with AES-256-GCM into `.secrets/env.enc`; the key is in `.secrets/master.key` (mode `600`, gitignored). `npm run secrets:unseal` restores `.env.local`. Do not commit `.env.local`, `.secrets/` or `.env.example` values.

**Checks.** `npm run build` passes. `TEST_BASE_URL=http://127.0.0.1:3010 npm run test:neon` proves admin login, upload to object storage, price/description writes to Postgres, shop updates, media serving, inquiry storage and delete. `npm run test:loader`, `npm run test:market`, `npm run test:water-fallback`, `npm run test:landing` and `node --test tests/*.test.mjs` also pass.
