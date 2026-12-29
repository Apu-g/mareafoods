# Marea Foods — premium seafood storefront

Next.js App Router, React, TypeScript, Three.js / WebGL, Lenis, Neon Postgres and Neon Object Storage. Original Marea logo, supplied PDF and generated editorial seafood imagery. No external image requests are needed. Photography is illustrative rather than a verified photograph of each SKU.

## Run
```bash
npm install
npm run dev
```
Open http://localhost:3000. `npm run build` then `npm start` for production, `npm run test` for input/catalog checks, `npm run check` for types.

## Current architecture (start here)

- **Persistent public shell.** `app/layout.tsx` loads the Astro-compiled homepage bundle (`lib/landing-markup.ts`) inside `components/PublicExperience.tsx`. Both `/` and `/shop` are real Next.js App Router routes; the shell keeps the homepage's WebGL canvases, listeners and animation frames alive while switching the visible view by pathname. `/landing` redirects to `/`, `/shop/:id` redirects to `/shop?product=:id`, and `/shop` is a real route (no hard reload).
- **Optimized liquid-drag navigation.** Crossing between `/` and `/shop` sweeps a single transparent WebGL2 water band (`components/liquid-drag.ts`) across the viewport in ~720–820 ms: smoothstep-eased entry, a calm full-screen hold while the real App Router route commits beneath it, then an eased exit. Pointer movement ripples the water; a CSS gradient band covers WebGL2-less browsers. There is no dark bubble curtain, no opaque page tint, no DOM cloning and no hard reload. Native `<ViewTransition>` (`transitionTypes` `marea-to-shop` / `marea-to-home`) handles history and same-view navigation and keeps the header anchored; reduced-motion users get an instant cut.
- **Layered styling.** Shop CSS (`app/globals.css`, `app/market.css`) lives in `@layer marea-shop` declared before Astro's layers, so Astro's editorial palette and responsive rules always win on the homepage, while the shop and admin retain their own styles. Unlayered `app/route-transitions.css` and `app/text-effects.css` layer on top.
- **Database architecture.** See [`docs/database-architecture.md`](docs/database-architecture.md) for the full schema, ER diagram, migration/locking strategy, pooling, caching, enquiry idempotency, object storage and runbook.
- **Separate admin host.** The dashboard in `admin/` is an independent Next.js app for Vercel; set `NEXT_PUBLIC_API_BASE` to the main site origin. It includes "Add new collection" as well as product and enquiry management.

## Neon Postgres + Object Storage
`neon.ts` declares the `uploads` bucket. Run `neon deploy` to apply it and pull `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and the `AWS_*` storage variables into `.env.local`, then run `npm run db:migrate` to create the `products`, `collections` and `inquiries` tables and seed the 31 catalogue products only when the products table is first created. Subsequent migrations preserve edits, deletions and intentionally empty catalogues. Product pages read active rows from Neon Postgres. The bundled catalogue is used only before database configuration; a configured database outage displays a retryable unavailable state instead of reviving deleted or inactive products. Uploaded product images live in the `uploads` bucket and are served through `/api/media/...`. The inquiry API stores contact data, quantities and product names in `inquiries`; it returns 503 when the database is not configured. Use pooled `DATABASE_URL` for app traffic and direct `DATABASE_URL_UNPOOLED` for migrations. For production, use HTTPS, restrict access at the proxy and keep credentials out of commits.

## Storefront
Search, collection/format/supply filters, sort, in-place product dialogs, localStorage quote basket, units/quantity, WhatsApp inquiry and online inquiry POST. Prices, stock, payment gateway, shipment and tax rules were not in the provided catalog; quote-based ordering deliberately avoids fake prices/checkout. Merchant can add verified live commerce integrations later.

## Design & motion
Marea navy, sea-glass teal, antique gold and ivory. Based on the supplied mood/reference, not copied from it. Three.js draws an original scroll-responsive water/caustic shader, with pointer interaction; Lenis synchronises smooth wheel scrolling. Reduced-motion and WebGL fallback, adaptive pixel ratio and visibility-aware rendering. Libraries: https://github.com/mrdoob/three.js and https://github.com/darkroomengineering/lenis (MIT licenses); dependencies installed from npm, not cloned as an entire template.

## Local database (legacy)
The old MongoDB scripts (`npm run db:local`, `npm run seed`) are kept for reference only. The app now uses Neon Postgres: set `DATABASE_URL` in `.env.local` and run `npm run db:migrate`.

## Verification
`npm run test:loader` expects a running production preview at TEST_BASE_URL (default http://127.0.0.1:3010). Install Chromium first using `npx playwright install chromium --only-shell`. Older Playwright scripts (`test:landing`, `test:cursor`, `test:market`, `test:water-fallback`, `test:browser`, `test:mongo`) target legacy pre-shell builds and are kept for reference only.

## Astro landing + Next.js commerce

The homepage is statically compiled by Astro from `landing/src/pages/index.astro` into `public/landing/index.html`; `lib/landing-markup.ts` injects its body and hashed assets into the persistent Next.js shell at `/`. Next handles `/shop`, Neon Postgres, inquiries and the quote basket. Run `npm run dev` or `npm run build` to compile Astro before Next. Run `npm run build:landing` after landing edits. `npm run test:loader` covers the integrated shell against a running preview (set TEST_BASE_URL).

The two-chapter landing lazily imports Three.js; a five-mode bounded cross-section solver represents the free surface, transfers the liquid horizontally from scroll acceleration, and feeds a single full-screen optical shader. Texture refraction, absorption and surface reflections are approximated in real time, not full Navier–Stokes fluid dynamics. The renderer uses a pixel budget, adaptive resolution and native scrolling; it is destroyed outside the two chapters and on background tabs. Reduced-motion and WebGL-disabled users get two static chapters unless they tap the motion pill.

Research references: Astro islands architecture (https://docs.astro.build/en/concepts/islands/); Evan Wallace style height-field Three.js water (https://jeantimex.github.io/threejs-water/); Three.js water-level shader example (https://github.com/michua3cm/water-level-wave-shader). The tank solver and shader are original, reusing existing Marea image assets, no third-party shader code copied.

### Pointer repulsion

The two chapters also use a bounded, damped two-dimensional wave field (R/G/B texture = elevation and slopes). Cursor motion applies volume-compensated local pressure impulses along the actual pointer path, while touch presses queue an impulse even if the finger is released before the next frame. The projected free surface dips and the photo refracts through the resulting normals. The wave field is destroyed with the Three.js canvas at the collection. Run `npm run test:cursor` with TEST_BASE_URL pointing at the preview to verify desktop hover, decay, touch and commerce isolation.

Reference: Evan Wallace's WebGL Water heightfield demonstration, used as conceptual inspiration (https://github.com/evanw/webgl-water); the source implementation here is original.

## Sea-market shop redesign + deep-sea bubble chapters

**Landing (`landing/src/pages/index.astro`).** Two deep chapters sit between the collections and the story: "Fresh from the water" (art from the supplied *part bubble* poster) and "So fresh, it tastes like the open sea" (art from the supplied *bubble 2* poster). The art is feathered with CSS masks, bled to the screen edge and revealed on scroll, so it blends into the section instead of sitting in a card frame. The pictures are live: `lib/live-art.js` runs a WebGL shader that ripples the water, adds light rays, caustics, rising bubbles and pointer ripples inside the art. `landing/src/scripts/bubbles.js` adds glassy bubbles with a WebGL thin-film shader (Canvas2D fallback). The hero and second scene get only a few small, slow bubbles and no fish; the deep chapters get a few more bubbles plus two small, calm fish. Bubbles drift up slowly and swirl gently around the cursor. The layer is lazy-loaded, mounts near the viewport, releases inactive renderers, pauses on hidden tabs, caps pixel ratio and frame rate, uses fewer bubbles on mobile, and stays off for `prefers-reduced-motion` (a pill turns motion on for the session). `npm run test:bubbles` checks frames, motion, pause, mobile and reduced motion.

**Shop (`/shop`).** Redesigned as a deep-blue sea market: a promo hero with a live water picture (`components/WaterArt.tsx` uses the same `lib/live-art.js` shader, feathered into the hero instead of a framed photo), floating seafood medallions, a knife, lemon, herbs, swimming fish and rising bubbles behind the catalogue. Three curated rows (Today's sea market deals, New in the cold room, Popular right now) show the active catalogue in wrapping grids (30 products in unconfigured demo mode) — no sideways scrolling, no product-row scrollbar. The page scrollbar is hidden while wheel, touch and keyboard scroll still work. The sticky filter bar holds search, collection, format, sort, grid/list view and saved items; the wishlist is stored in `localStorage`. Clicking any product opens an in-place `<dialog>` with its photo, product copy (`lib/product-copy.ts`), format, storage, save and WhatsApp/basket actions — no route change. Direct `/shop/[id]` links redirect to `/shop?product=:id` and open the product dialog. The quote basket preserves the RFQ workflow, validates quantities and retries safely, and supports admin-created product IDs.

References used for ideas (original code written here, nothing copied): threex.bubble (https://jeromeetienne.github.io/threex.bubble/), DavidHDev/react-bits (https://github.com/DavidHDev/react-bits) for bubble/background motion patterns, and the supplied sea-market layout image for the shop. The quote-basket + inquiry flow is kept from the existing storefront; no fake prices or checkout were added because the catalogue has no verified prices.

## Typography, navbar, shop sides and scroll reveal

**Typography.** The site now self-hosts Fraunces (display serif, roman + italic) and Manrope (sans) from `public/fonts/`, preloaded in `app/layout.tsx` and `landing/src/pages/index.astro`. Headlines use optical sizing and the WONK/SOFT axes; italic accents use the italic cut. Small labels (`.kicker`, `.eyebrow`, `.market-kicker`) are tracked uppercase with thin rules above and below, following the supplied poster reference.

**Navbar.** Both headers are taller and roomier: larger link text, wider gaps, bigger basket button. Desktop navigation has improved spacing, and compact screens use accessible mobile menus rather than crowded links.

**Shop sides + motion.** `ShopGrid.tsx` now renders 26 rising bubbles, four drifting fish and two round side photos (`public/images/seafood-1.jpg` lobster, `seafood-2.jpg` crab) that drift gently at the page gutters on screens wider than 600px. The catalogue wrap is 1280px wide so the side photos sit in the outer gutters and do not sit under the cards. Row corner medallions use the same photos.

**Scroll reveal.** `ShopGrid.tsx` adds a `reveal-ready` class after mount and uses an IntersectionObserver to reveal the catalogue heading, collection cards (staggered), the results heading, each product row, the promo strip and filtered grids. Without JavaScript, or with reduced motion on, content is visible at once.

**Home ↔ Sea Shop liquid drag.** `components/liquid-drag.ts` renders one transparent WebGL2 water band in a single full-screen pass: flat sea water with a slow internal drift, a soft refractive leading crest, sparse glass bubbles and pointer ripples. It enters left→right on desktop and bottom→top on mobile (reversed on the way back), holds full coverage while `PublicExperience.tsx` commits `router.push` at 44 % of the sweep, and leaves through the far edge — ~820 ms desktop / ~720 ms mobile instead of the old 3.1 s bubble curtain. `app/route-transitions.css` suppresses root snapshot animation during the hold so the live water never freezes; the sticky header remains anchored via `view-transition-name: marea-topbar`. History traversal and same-view links use the ~320 ms native directional View Transition. Reduced motion skips the water band entirely. The Frozen / Fresh tabs switch directly in a React transition with no overlay.

`npm run test:loader` verifies the WebGL liquid drag in both directions (including route commit under the band), native View Transitions, collection/format/sort/search/saved filters, browser history, deep links, responsive DOM bounds (360–1920px), reduced motion and zero page errors.

## Store dashboard, starting prices, Neon wiring and fixes

**Dashboard (`/admin`).** A single-owner dashboard protected by `ADMIN_PASSWORD` and a signed, HttpOnly session cookie (`ADMIN_SESSION_SECRET`). Sign in at `/admin` with the password stored in `.env.local`, or on Vercel in Project Settings → Environment Variables (add both `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` for Production, then redeploy); `.env.local` is gitignored and never reaches Vercel. The form creates or edits a product: upload an image (JPG, PNG, WebP or AVIF, up to 5 MB), set the name, collection, starting price, description, format, badge and visibility. Changes save to Neon Postgres, the image saves to the Neon `uploads` bucket, and the shop, home and product pages refresh at once. Delete removes the row and its uploaded image. The list has search, edit, show/hide and delete controls.

**Starting prices.** Product cards show `From ₹…`, the product dialog and detail page show `Starting from ₹…`, and the shop sort menu has `Price: starting low` and `Price: high to low`. Default seed prices live in `lib/prices.json`; the dashboard overrides them in Postgres.

**Integrated catalogue and responsive UI.** The configured database is authoritative; an intentionally empty catalogue stays empty, and a database outage is shown as unavailable rather than replaced by bundled products. The dashboard serializes mutations, uses a dedicated visibility-only PATCH and signals open shop tabs to refresh. The Sea Shop combines filters and search, reconciles live catalogue changes, keeps the compact controls available on scroll, and keeps quote-only prices out of misleading numeric sorts. The landing page uses responsive spacing, layered non-overlapping absolute ocean scenes with sequential eased chapter fades, a slightly lower footer, bounded water/bubble rendering and renderer cleanup when content is inactive.

**Secrets.** `.env.local` is gitignored and mode `600`. `npm run secrets:seal` encrypts it with AES-256-GCM into `.secrets/env.enc`; the key is in `.secrets/master.key` (mode `600`, gitignored). `npm run secrets:unseal` restores `.env.local`. Do not commit `.env.local`, `.secrets/` or `.env.example` values.

**Checks.** `npm run check`, `npm test` and `npm run build` pass. `npm run test:loader` covers the persistent shell's liquid-drag and native View Transitions, filters, history, deep links, responsive bounds and reduced motion. `TEST_BASE_URL=http://127.0.0.1:3010 npm run test:neon` proves admin login, upload to object storage, price/description writes to Postgres, shop updates, media serving, inquiry storage and delete.


## Fresh Catch / Frozen Seafood client update

- Sea Shop provides distinct Frozen Seafood and Fresh Catch Seafood catalogues, with the existing catalogue classified as frozen by default. Administrators can change the supply type when creating or editing a product; only active items in that type appear in the corresponding list.
- The landing quality section uses generic sourcing, packing, cold storage and delivery copy pending the client's confirmed supplier, packaging and cold-chain details. The customer-facing site requests orders one day in advance. Use the direct availability enquiry for seafood that is not listed; no unverified stock or pricing is implied.
- The basket and direct enquiry share one contact form. A nonblank name with a letter and valid-format mobile number are required. A successful database response is required before navigation to WhatsApp, and the same request ID is reused on a failed save/retry. This validates number format, not ownership. The dashboard's Customer enquiries tab displays the saved name, phone, request, items, reference and timestamp. A record indicates an enquiry was saved, not that a WhatsApp message was sent.
- The WhatsApp click-to-chat URL includes the drafted request, basket and eligible public HTTPS photo links. Click-to-chat cannot attach binary media; on supported secure browsers the optional native photo-share flow lets the customer choose the receiving app. Local/private/non-HTTPS image links are omitted from the draft.
- Before deploying this version against an existing Neon database, verify the configured database target and run `npm run db:migrate`. This additive migration introduces product supply type and structured enquiry metadata while retaining existing rows. The application must not report enquiries as saved if the database is unavailable or the required migration is missing.
- Verification: `npm run check`, `npm test`, `npm run build`, `TEST_BASE_URL=http://127.0.0.1:3002 npm run test:client-enquiries`, `npm run test:loader`, and `npm run test:admin-ui` with a preview URL. The client and admin browser suites mock write operations; use an isolated test database for real persistence acceptance.
