# Marea Foods — Database Architecture

This document describes the persistence layer of the Marea Foods storefront and dashboard: schema, relationships, migrations, connection management, caching, object storage, and operational behavior.

## 1. Design principles

| Principle | Implementation |
| --- | --- |
| **One authoritative store** | When `DATABASE_URL` (or `POSTGRES_URL`) is set, Neon Postgres is the sole source of product and collection data. Bundled JSON is used only in unconfigured demo installs. A configured database outage returns a retryable `503`; it never revives deleted or inactive products. |
| **Idempotent, additive migrations** | One migration function (`lib/catalog-migration.mjs`) creates tables, adds new columns, and builds indexes safely on repeated runs. Seeding happens only when a table is first created, so admin edits and intentional deletions survive redeploys. |
| **Parameterized SQL everywhere** | All queries use `$1, $2, …` placeholders. Identifiers are fixed in source; user input is always passed as values and validated before use. |
| **Short, bounded connections** | Serverless traffic uses a pooled `pg.Pool`; migrations use a direct `pg.Client`. Every query has statement and query timeouts. |
| **Fresh reads after writes** | Catalogue APIs are dynamic with `Cache-Control: no-store`. Admin mutations invalidate Next's page cache and notify open tabs so public views and the dashboard stay in sync. |
| **Quote-based ordering** | There is no cart checkout or payment transaction. Customer enquiries are persisted with a stable `request_id` before the optional WhatsApp handoff. |

## 2. Entity relationship model

```mermaid
erDiagram
    COLLECTIONS ||--o{ PRODUCTS : "category → id (logical)"
    PRODUCTS ||--o{ INQUIRY_ITEMS : "referenced in items JSONB"
    INQUIRIES ||--|{ INQUIRY_ITEMS : "items jsonb snapshot"

    COLLECTIONS {
        text id PK "slug, e.g. shrimp, marine"
        text name "display title"
        text tagline "short card line"
        text description
        int image_index "sprite/sheet position"
        int sort_order "display order, +100 steps"
        timestamptz created_at
        timestamptz updated_at
    }
    PRODUCTS {
        text id PK "slug + random suffix"
        text name
        text category "FK-like reference to collections.id"
        text category_name "denormalised label, synced on collection rename"
        int image_index
        text supply_type "frozen | fresh"
        text description
        text format
        text badge "nullable"
        numeric price "starting price, >= 0"
        boolean active "soft visibility"
        text image_url "null | /api/media/..."
        text image_key "nullable object-storage key"
        int sort_order
        timestamptz created_at
        timestamptz updated_at "optimistic concurrency token"
    }
    INQUIRIES {
        text request_id PK "client-generated UUID, retry-stable"
        text name
        text business "nullable"
        text phone
        text email "nullable"
        text message "nullable"
        jsonb items "array of validated line items"
        text request_type "frozen | fresh | any"
        text request_text "free-text seafood enquiry"
        text channel "whatsapp | web"
        text status "pending | reviewed"
        timestamptz created_at
    }
```

`INQUIRY_ITEMS` is not a separate table: `inquiries.items` stores a JSONB array of `{ id, name, quantity, unit, supplyType }`. The server re-reads active `products` rows by ID on insert and overwrites client-supplied names and supply classifications, so enquiries cannot persist fabricated product labels.

### Referential integrity notes

- `products.category` references `collections.id` logically, not via a database-level foreign key. This lets the admin delete an unused collection cleanly and keeps migrations simple on existing installs. Application guards enforce the relationship:
  - `upsertProduct` validates `category` against `collections` before writing.
  - `updateCollection` synchronizes `products.category_name` with the new collection name.
  - `removeCollection` returns HTTP `409` if any product still uses that category.
- `inquiries` has no foreign key to `products` because an enquiry is a historical record; deleting a product must not delete customer enquiries.

## 3. Table specifications

### `collections`

Curated product families shown on the homepage category grid, in shop filters, and in admin forms.

- `id` (PK): slug, 2–60 URL-safe characters (`PRODUCT_ID_PATTERN`). Created from the collection name plus a short random suffix on collision.
- `name` (2–60 chars), `tagline` (≤140 chars), `description` (≤500 chars).
- `image_index`: index into the bundled seafood collage for card imagery.
- `sort_order`: display order; new collections get `max(sort_order) + 100`.
- `created_at`, `updated_at`: `timestamptz default now()`.

### `products`

The sellable catalogue, split into two supply collections by `supply_type`.

- `id` (PK): slug + 4-hex-character suffix for uniqueness.
- `category`, `category_name`: collection reference and denormalised display name.
- `supply_type`: `frozen` or `fresh` (default `frozen`), enforced by `CHECK`. Two separate shop tabs show only active rows of the chosen type.
- `name`, `description` (≤700 chars), `format` (≤140 chars), `badge` (≤40 chars, nullable).
- `price`: `numeric(10,2) default 0 check (price >= 0)` — starting price only, never a charged price.
- `active`: soft-delete / visibility flag; public reads filter `active = true`.
- `image_url`: public proxy path `/api/media/<key>`, nullable.
- `image_key`: object-storage key, nullable; used for cleanup on replacement or delete.
- `sort_order`: stable ordering within a collection.
- `updated_at`: compared in the admin `UPDATE ... WHERE id = $1 AND updated_at = $14::timestamptz` to detect concurrent edits (HTTP `409`).

Indexes: `products_category_idx (category)`, `products_active_idx (active)`.

### `inquiries`

Structured quote requests, both basket-based and free-text, with retry-safe idempotency.

- `request_id` (PK): client-generated identifier reused across a failed save and retry; public responses return only the first 8 characters uppercased as a reference.
- `name`, `phone` (required); `business`, `email`, `message` (nullable).
- `items`: `jsonb not null`, validated line items (empty array for direct enquiries).
- `request_type`: `frozen | fresh | any`; `request_text`: free-text request.
- `channel`: `whatsapp | web`; `status`: `pending | reviewed` (legacy `new` is read as `pending`).
- `created_at`: `timestamptz default now()`.

Indexes: `inquiries_created_idx (created_at desc, request_id desc)`, `inquiries_status_idx (status)`.

## 4. Migrations and seeding

`npm run db:migrate` runs `scripts/neon-migrate.mjs` against `DATABASE_URL_UNPOOLED` (falling back to `DATABASE_URL`) and calls `migrateCatalogTables` in `lib/catalog-migration.mjs`:

1. Starts a transaction and takes `pg_advisory_xact_lock(18511102)` to serialize concurrent first-time deployments.
2. Checks `to_regclass('products')` and `to_regclass('collections')` **before** creating tables, so an intentionally emptied catalogue is recognized as initialized and never re-seeded.
3. Creates `products`, `collections`, and `inquiries` with `if not exists`.
4. Applies additive upgrades with `alter table … add column if not exists` for `supply_type`, `request_type`, `request_text`, `channel`, and normalizes legacy enquiry statuses.
5. Creates indexes with `if not exists`.
6. Seeds the six default collections only when `collections` was just created; seeds the 31 bundled products only when `products` was just created (`on conflict (id) do nothing`).
7. Commits, or rolls back everything on error.

When a configured database lacks an expected column or table (PostgreSQL `42703` / `42P01`), `needsDatabaseMigration()` in `lib/db.ts` detects it and API responses explain that `npm run db:migrate` is required rather than leaking driver errors or silently falling back to bundled data.

## 5. Connection management

`lib/db.ts` keeps one `pg.Pool` per server process on `globalThis` (survives Next.js hot reloads in development):

| Setting | Value |
| --- | --- |
| `max` | 6 connections |
| `idleTimeoutMillis` | 20,000 |
| `connectionTimeoutMillis` | 4,000 |
| `statement_timeout` | 7,000 |
| `query_timeout` | 9,000 |
| `ssl` | Disabled for `localhost` / `127.0.0.1`; TLS with `rejectUnauthorized: false` for remote Neon |

Use **pooled** `DATABASE_URL` for application traffic and **direct** `DATABASE_URL_UNPOOLED` for migrations (DDL and advisory locks should not be routed through a transaction pooler).

## 6. Read paths, freshness and caching

- `lib/products-server.ts`: `getProducts()` reads active rows from `products` when configured; otherwise returns the bundled demo catalogue.
- `lib/collections-server.ts`: `getCollections()` joins each collection with a count of its active products, ordered by `sort_order`.
- `/api/products` and `/api/collections`: `runtime = 'nodejs'`, `dynamic = 'force-dynamic'`, `Cache-Control: no-store`. Both are fetched in parallel by the public shell.
- Admin mutations (`lib/admin-products.ts`, `lib/collections-server.ts`) call `revalidatePath('/')`, `revalidatePath('/shop')` (and `/shop/<id>` for product changes) and broadcast the `marea-catalog-updated` event over `BroadcastChannel` + `localStorage` so already-open public tabs re-fetch without a reload.

## 7. Enquiry lifecycle

1. `POST /api/inquiries` enforces same-origin, JSON content type, a 25 KB body limit, and Zod validation (`lib/inquiry.mjs`): nonblank name with a letter, valid-format contact number, and at least one product line or enquiry text.
2. `saveInquiry` (`lib/inquiry-service.mjs`) checks `request_id` for an existing row:
   - Identical payload → returns the same short reference (`200`), making retries idempotent.
   - Different payload with the same ID → `409` conflict.
3. For basket items, it loads active `products` by ID and derives `name` and `supply_type` server-side; unavailable items return `422`.
4. `INSERT ... ON CONFLICT (request_id) DO NOTHING` handles concurrent retries; a successful insert (`201`) is required before the UI offers the WhatsApp handoff. A saved record means the enquiry was stored, not that a WhatsApp message was sent.
5. Admin endpoints (`/api/admin/inquiries`, `/api/admin/inquiries/dates`, `/api/admin/inquiries/[requestId]`) provide paginated filtering by status and `Asia/Kolkata` date, a per-month count calendar, and status transitions, all protected by the admin session.

## 8. Object storage

Product images live in a private Neon Object Storage bucket declared in `neon.ts` (`uploads`, `access: "private"`), accessed via the S3-compatible SDK in `lib/storage.ts`.

- Key format: `products/<product-id>-<timestamp>-<random-hex>.<jpg|png|webp|avif>`.
- Upload constraints: JPG, PNG, WebP or AVIF, ≤5 MB, validated before any write.
- Serving: `/api/media/[...key]` only permits keys under `products/`, rejects `..` and backslashes, streams bytes with `Content-Type` and `Cache-Control: public, max-age=31536000, immutable` (keys are unique per upload).
- Replacing or deleting a product removes the previous object after the database write succeeds; a failed database write deletes the newly uploaded orphan object.

## 9. Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Postgres connection for app reads/writes |
| `DATABASE_URL_UNPOOLED` | Direct connection for `npm run db:migrate` |
| `AWS_ENDPOINT_URL_S3` (or `AWS_ENDPOINT_URL`) | Neon Object Storage S3 endpoint |
| `AWS_REGION` | Storage region (default `ap-southeast-1`) |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Storage credentials |
| `MAREA_BUCKET` | Bucket name (default `uploads`) |
| `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` | Dashboard authentication |
| `SITE_URL` | Metadata base URL (production canonical origin) |

`.env.local` is gitignored (mode `600`). `npm run secrets:seal` / `secrets:unseal` encrypt and restore it via AES-256-GCM. On Vercel, set these in Project Settings → Environment Variables for the main site and, if hosting `admin/` separately, for the admin project (`NEXT_PUBLIC_API_BASE` points at the main site's API origin).

## 10. Operations runbook

```bash
neon deploy                 # apply buckets and pull env vars into .env.local
npm run db:migrate          # idempotent schema creation and additive upgrades
npm run check               # TypeScript check
npm test                    # input/catalog unit tests
npm run build               # Astro landing compile + Next production build
```

Outage behavior: with a configured database, `/api/products` and `/api/collections` respond `503` and the public shell shows a retryable availability state rather than bundled data. Enquiry writes also fail closed with `503`, so customers are never told a request was saved when it was not.

Future hardening options: a database-level `CHECK`/trigger or foreign key for `products.category` once migrations enforce collection existence everywhere, `updated_at` triggers for write paths outside the app, and partitioning `inquiries` by `created_at` if enquiry volume grows significantly.
