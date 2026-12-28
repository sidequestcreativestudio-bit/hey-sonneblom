# Hey Sonneblom 🌻 Thrifting Clothes

**Build checkpoint: 28 December 2026 | Infrastructure 0B.1: main-store health monitoring**

- Live shop: https://sidequestcreativestudio-bit.github.io/hey-sonneblom/
- Seller dashboard: https://sidequestcreativestudio-bit.github.io/hey-sonneblom/admin.html
- Repository: https://github.com/sidequestcreativestudio-bit/hey-sonneblom
- Current baseline: user-supplied `Website(1).zip`, including the earlier diagnostic update.
- Previous audit baseline: `Website (2).zip` (22 November 2026 source files).
- Stack: HTML, CSS, JavaScript, GitHub Pages, two Supabase projects.
- Preserve the agreed sunflower boutique theme and approved invoice design.

## 0. Current checkpoint and recovery record

**Current task: infrastructure health monitoring, first main-store check.** Both projects have been resumed. Do not repeat the working login or catalogue recovery steps unless a new failure occurs.

### Confirmed recovery and live evidence (28 December 2026)

- [x] Main store project paused; user confirmed in Supabase Dashboard.
- [x] Main store resumed, existing products and photographs visible again, confirmed by user.
- [x] Admin sign-in and dashboard navigation verified by screenshot.
- [x] Original test order survives and appears in admin Orders: HSO-D06A39E7, 21 November 2026, pending, local collection, HS-00086 pants, R20.00 subtotal, R0.00 delivery, R20.00 total.
- [x] Customer project was also paused; after resuming, user confirmed existing customer account access returned.
- [ ] Verify admin stock counts: dashboard showed available/reserved/sold = 0, pending orders = 1. Public catalogue was restored; admin product list and count discrepancy still need investigation. Do not assume inventory was lost.
- [ ] Password reset: earlier request failed during customer database pause. Recovery link returned to homepage. End-to-end post-resume reset not verified; existing recovery callback does not explicitly open the account dialog. Retest with fresh link before changing code. Never share reset URLs/tokens.
- [ ] Verify full stock/image inventory and backups; user confirmation of visible products is not an exhaustive storage audit.

**Root cause:** both Free-plan Supabase projects paused. Recovery was achieved by resuming projects, rather than changing keys, permissions or stock records. Earlier browser symptoms were catalogue loading failure and “Failed to fetch” for authentication. No new account creation was needed.

### Earlier frontend diagnostic patch

The latest supplied source includes the previous catalogue diagnostic update. Its code distinguishes missing SDK/config, client initialization failure, and catalogue failure (HS-SDK, HS-CONFIG, HS-CLIENT, HS-CATALOGUE); uses consistent cache version 20261228-1 for app/config; shows a clear unavailable or empty state; and isolates synchronous customer-auth startup errors. Eight offline regression scenarios passed. The exact deployed source identity remains unverified; preserve the user's latest backup. No new frontend edits in this checkpoint.

### Infrastructure 0B.1: main-store health workflow (prepared; not deployed)

New files only:
- `.github/workflows/database-health.yml`
- `scripts/check_catalogue_health.py`
- `tests/test_catalogue_health.py`

This workflow checks the **main shop** public products API using the same public configuration used by the storefront. It issues a read-only request for at most one available product and its image relation, checking HTTP status and response structure. It never prints credentials, row contents or image URLs and does not write database records. An empty successful response is reported as reachable with a warning, not proof that stock is present. It does not verify every photograph, customer sign-in or private database permissions.

The workflow uses GitHub-hosted Ubuntu runners, read-only repository permission, official checkout action with credential persistence disabled, and the Python standard library. It runs six offline tests before each live request. The current build passed all six tests locally. No dependency installation, secrets, new SQL functions, database permission changes, frontend changes or production requests were made for this patch.

Scheduled times: 06:17, 14:17 and 22:17 SAST (04:17, 12:17 and 20:17 UTC). The 17-minute offset avoids peak top-of-hour scheduling load. These are target times, not guaranteed exact execution times.

#### Step 0B.1 next live test

1. Back up the repository first. Extract the ZIP.
2. Copy the three new files above and the updated README into the **existing repository root** (where index.html already lives). Keep the folder paths exactly as shown, especially the hidden .github folder. Do not upload a nested Website folder. No need to replace the existing runtime files or config.
3. Commit and push to the default branch. Existing GitHub Pages hosting settings and other workflows must remain unchanged.
4. Open https://github.com/sidequestcreativestudio-bit/hey-sonneblom/actions and select **Hey Sonneblom database health**.
5. Choose **Run workflow**, choose the default branch, and run it once.
6. Open the job **Main store catalogue (read-only)** and the step **Check live store catalogue**. Expected: a green check and PASS. A warning for zero available products is not a normal stock-verification result if stock is listed publicly. Report the result; do not change RLS/keys if it fails.
7. Confirm one scheduled run later and configure GitHub Actions failure notifications (GitHub notification settings, Actions, email or web, only notify for failed workflows). Notification delivery depends on account settings. No notification setup has been performed yet.

Supabase Free projects may pause after insufficient database activity over seven days. Genuine catalogue requests can reduce this risk, not guarantee uptime. GitHub schedules can be delayed and public-repository schedules can be disabled after 60 days of repository inactivity. Review Actions regularly. Do not add fake commits or artificial records. Paid Supabase projects are the guaranteed alternative to inactivity pausing, but the agreed development preference is Free for now.

Official references:
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://supabase.com/docs/guides/api/creating-routes
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule
- https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications

### Infrastructure 0B.2: customer database monitoring (next, not yet implemented)

After the main-store live check is confirmed, inspect the customer project for a safe non-sensitive database health endpoint. If needed, create a dedicated read-only no-data health RPC as one separately reviewed migration, grant only the intended execution permissions, and test it before extending the workflow. Do not grant anonymous access to customer_profiles, expose authentication data, create fake sign-ins, or place service-role keys/passwords in browser files. A service health URL alone does not prove database activity. Monitor both independently and retain a separate backup/recovery plan.

### Future troubleshooting: read-only stock and storage inventory

If catalogue visibility or stock counts fail again, first check project status, then use this diagnostic in the main project SQL Editor only if appropriate:

```sql
select
  (select count(*) from public.products) as products,
  (select count(*) from public.products where status = 'available') as available_products,
  (select count(*) from public.product_images) as image_links,
  (select count(*) from public.products p where p.status = 'available'
    and exists (select 1 from public.product_images pi where pi.product_id = p.id))
    as available_with_image_links,
  (select count(*) from storage.objects where bucket_id = 'product-images') as stored_objects;
```

Storage metadata counts are not proof that every file can be opened. Do not delete, re-upload, change RLS, rotate keys or restore data unnecessarily. This read-only SQL is archived for troubleshooting; it is not the next test.

## 1. Build status and evidence

Status terms:
- **Previously confirmed**: working in earlier recorded project tests, not a claim that it still works live today.
- **Implemented, retest**: source present, but complete current integration test not established.
- **Backend reported**: user previously supplied SQL output or deployment evidence; backend code/data is not included in this ZIP and needs verification.
- **Design approved**: visual/behaviour decision made, not implemented functionality.
- **Planned**: no implementation in this source.

| Phase | Status | Evidence / gate |
|---|---|---|
| 0B. Infrastructure | Main workflow prepared; customer monitoring pending | Both paused projects restored; first live workflow run outstanding. |
| 1. Foundation | Previously confirmed; catalogue restored | Live layout and static GitHub Pages load, four collection links. |
| 2. Database, stock and seller login | Login restored; stock counters need verification | Product CRUD and images previously tested; admin dashboard shows zero stock. |
| 3. Collections | Catalogue restored; all collections retest pending | Four collection pages, available-status filtering, category slugs, product-image joins. |
| 4. Product Quick-View | Previously confirmed; retest | Modal with first image, price, size, brand, reference, description, bag action and close controls. |
| 5. Customer accounts | Sign-in restored; unfinished recovery/security tests | Separate customer authentication, profile save/reload, registration, login/logout, password reset code. |
| 6. Bag | Implemented, partially tested | Homepage overlay, count, add/remove, local storage, one item per product ID. Category flow incomplete. |
| 7A. Courier checkout | Previously confirmed screens; retest and gaps | Collection/PUDO/PAXI, parcel guidance, active tariffs and buffer, review page. Express absent. |
| 7B. Order submission and reservation | Original test order confirmed in admin; expiry/security retests pending | Existing order HSO-D06A39E7 is visible with correct R20 total; backend source not included. |
| 8A. Admin dashboard | Sign-in/navigation and test order confirmed; stock counts unresolved | Tabs, stock and order overview; reports placeholder. |
| 8B. Invoice/payment | Design approved only | Approved A4 PDF reference in Invoice folder; no generated order-specific invoices, payment state workflow or emails. |
| 8C. Fulfilment and order history | Planned | Order display can show stored tracking; no tracking update or ready-to-collect actions. |
| 9. Analytics, polish and launch | Planned | Reports placeholder, final UX/security/functional tests and production readiness pending. |

## 2. Detailed audit and remaining work

### Phase 1–4: foundation, catalogue, stock and quick view

Previously established:
- Site structure, sunflower styling, desktop/mobile layouts, product search prompt.
- Main project config, seller authentication/role check, product creation and auto reference, brand/size/price/category/description, featured flag, draft/available/reserved/sold status.
- Product images upload to `product-images` (JPG/PNG/WEBP, 5 MB limit each); URL links inserted in product_images. Public catalogue sorts image links by display order.
- Four categories: Tops & Shirts, Dresses, Bottoms, Other Finds.
- Quick-view modal with first image, keyboard opening and Escape/backdrop/close.

Outstanding:
- [x] Restore public catalogue and previously uploaded photographs (user confirmed).
- [ ] Verify full admin stock list and photo inventory; restore only if necessary and from verified sources.
- [ ] Test all four collections and Quick-View after recovery. Check an item with and without a photo.
- [ ] Fix stock edit data-loss risk: admin product query omits `description`, but edit form writes description. Saving an existing description could overwrite it with null.
- [ ] Improve product edit/photo controls (show existing photos, choose primary photo, preserve links, handle partial upload failure and duplicates). Current upload is not atomic with product save; adding photos restarts display_order at zero; a failed insert can leave orphaned storage files. No cleanup until backed up.
- [ ] Verify category required where appropriate; add Shoes and Kids' Clothing as requested by Rachel in a later isolated phase. Database category entries/slugs and frontend links/pages must agree.
- [ ] Resolve stock visibility requirement: current code filters only `available`; agree and test reserved items remaining visible with a SOLD/reserved non-purchasable label until payment, then hiding sold items. Do not make reserved items purchasable.
- [ ] Stock filters/search, safer deletion/archiving and image backups. Product deletion can cascade to image links; storage cleanup needs a separate verified design.
- [ ] Search UX and accessibility improvements; current search only filters loaded cards. Wishlist is a future idea, not implemented.

### Phase 5: accounts and profiles

Previously confirmed: customer registration and email confirmation, sign-in/out, account icon and approved welcome, profile fields load/save/reload. Customer account access restored after resuming the separate project (28 December). Password recovery UI, reset-email request and update-password handlers exist; fresh reset test remains pending.
- [ ] Verify customer profile RLS for SELECT/INSERT/UPDATE and test isolation using two customer accounts; verify role grants without broad public access.
- [ ] Test editing profile after initial save, input validation, reset flow including link and modal, branded confirmation email, automatic session timeout, and desktop/mobile.
- [ ] Verify account handling on every category page. Current category pages lack account overlay/icon; `initCustomerAuth()` exits when the homepage-only element is absent.
- [ ] Verify account/profile auth callback timing, error handling and separation from admin.
- [ ] Decide whether multiple saved addresses or delivery instructions are needed.
- [ ] Never use customer UID as a bearer token or put service-role credentials in browser files.

### Phase 6: shopping bag

Implemented: add only when signed in, prevent duplicate ID, quantity fixed to one for unique items, count, remove, subtotal, persistent local storage, clear on sign-out.
- [ ] Fix category pages: bag button and product add controls exist, but category HTML has no account, bag or checkout overlays; category pages do not restore the customer session.
- [ ] Verify add/remove/refresh, sign-in/out, account isolation, empty bag and stale/unavailable items.
- [ ] Ensure bag storage is scoped to the signed-in account and cannot transfer a previous customer's selections.
- [ ] Replace cart's unsanitized `innerHTML` interpolation with safe DOM text nodes. Product names and cached bag values must not be able to inject markup.
- [ ] Ensure each product can be reserved only once server-side. Do not trust local storage, price, or quantities from the browser.

### Phase 7A: shipping and checkout

Previously confirmed on screenshots: details, continue to summary, Place order button, PUDO/PAXI UI. Current code:
- Local collection fee R0; PUDO locker/door/kiosk combinations; PAXI store-to-store (7–9, 3–5 business days), store-to-home (3–5 business days). Express excluded per decision.
- Courier rates selected from main `courier_rates`; handling buffer from `courier_settings` (previously R15 in schema). Live values must be verified, not hard-coded.
- PUDO guidance small for up to five items, medium for shoes or six or more items; guidance also recommends medium or larger above ten. PAXI standard/large guidance and capacity notes.

Remaining:
- [ ] Test each delivery option individually using live enabled rates and handling buffer; verify server totals exactly match review and invoice.
- [ ] Honour settings flags (PUDO, PAXI, collection, express); frontend presently reads buffer but does not enforce courier-enable switches. Verify effective tariff logic server-side.
- [ ] Improve recommendation: current code shows guidance but does not select recommended size automatically; shoes detection relies largely on product name because homepage query doesn't return category/type. Use real category and allow customer override; confirm all five parcel dimensions (L/XL blank).
- [ ] Destination wording should distinguish home delivery address versus locker/store pickup. Verify 77 Algoa Rd, De Mist, Kariega, 6229 for local collection display.
- [ ] Contact fields are editable in checkout but the POST payload does not include them; the Edge function previously looked up the stored profile. Decide and align editable vs authoritative profile details, avoiding a misleading confirmation screen.
- [ ] Add a review of recipient/contact/destination, validation, loading/failure states, verify summary navigation.

### Phase 7B: orders and 48-hour reservations

Previously reported backend setup in conversation:
- Main project `orders`, `order_items`, `products`, courier tables; user inspected schema, RLS and RPC permissions.
- `create_customer_order` SECURITY DEFINER RPC, callable only by service_role in reported checks; reservation_expires_at column and 48-hour logic, PAXI validation, order destination saving. Customer identity originates in separate auth project. Prior debugging included service-role grants on customer_profiles and customer FK conflict.
- Edge function `create-customer-order` in MAIN project was deployed and used customer access tokens; profile permission error was resolved enough to reach later order validation. Source for the deployed function, final SQL migrations, schedules and actual order receipts are **not** supplied in this ZIP.
- Frontend submits fulfilment, destination, notes, service code, parcel size and item IDs/quantities with customer JWT; reads success/order ref, clears bag; reports 48-hour reservation.

Remaining:
- [ ] Verify deployed Edge and SQL definitions against current schema/permissions, JWT verification on the correct customer project, no anonymous or cross-customer order access. Do not change existing security blindly.
- [ ] Confirm the cross-project customer_id relationship fix actually exists; do not assume old README's same-project auth FK applies.
- [x] Original controlled order survived the pause and is confirmed in admin: HSO-D06A39E7, pending, local collection, R20 total, HS-00086 pants.
- [ ] Verify exact underlying orders + order_items rows and reservation expiry; reuse the existing test order for upcoming invoice testing if appropriate and do not place a new order until approved.
- [ ] Verify RPC is atomic, locks/checks stock, recalculates prices and valid rates, rejects duplicate/unavailable products, prevents over-reservation, and supports safe idempotent retries.
- [ ] Verify expiry release job actually runs; 48-hour message/database expiry alone does not release stock. Confirm one expiry test, cancellation and failure rollback.
- [ ] Reset order-success summary state for subsequent checkout. Current success handler hides Place order and back actions; reopening checkout does not reset them. Refresh catalogue after accepted order and use authoritative order response.
- [ ] Verify direct browser insert privileges/policies do not allow bypassing Edge validation. Keep RLS enabled; do not loosen to make a test pass.

### Phase 8A: seller workspace

Source contains Dashboard, Orders, Stock management and Reports tabs. Dashboard shows available/reserved/sold and pending order counts. Quick actions and tab switches exist. Orders are **read-only** and display details, totals, notes, optional tracking.
- [x] Seller sign-in, tab navigation and existing test order confirmed after recovery.
- [ ] Verify dashboard stock counts against the admin product list; sign-out retest and confirm admin role/RLS enforced server-side on both orders and stock, not just UI.
- [ ] Fix admin error visibility after successful login: admin-message is in the hidden login panel; product-message exists but is not used by product save. Remove unnecessary user/profile console logs.
- [ ] Add separate Add Stock and Manage Stock screens if desired, filters, stock search and order search/status filters.
- [ ] Add admin session timeout, discreet footer entry, stock status restrictions for items reserved by an order.
- [ ] Sales/history statistics only on verified paid orders, not guessed figures; website traffic needs analytics setup and privacy review.

### Phase 8B: invoices and payments (approved, not built)

Approved reference: `Invoice/Hey_Sonneblom_Invoice_Design_v3.pdf`, one A4 page. Keep sunflower/cream/yellow style, item thumbnails, exact approved brand layout, title “Invoice” (not “Tax Invoice”), order email heysonneblomthrift@gmail.com, Rachel's WhatsApp 069 991 7794, collection address above.
- [ ] Verify approved bank details from the user's existing authoritative record (not in source code); do not invent, expose in repository unnecessarily or alter.
- [ ] Implement secure order-specific invoice snapshot, invoice reference/date, item photos/references, customer/contact/delivery, subtotal/fees/total, payment details and status; preview, print/PDF, email and WhatsApp delivery as agreed.
- [ ] Include payment details on invoice and in agreed payment communication. Customer receives order confirmation email when Rachel manually selects Paid, after payment verified by Rachel.
- [ ] Payment Pending / Paid state, admin-only confirmation, audit timestamp, stock transition to sold, robust transaction, email duplicate protection. Never infer paid from redirect or receipt text alone.
- [ ] Handle cancelled/expired orders and invoice status. Confirm exact invoice and order lifecycle state transitions before data migration.
- [ ] Configure approved email sender/service and verify delivery, no secret keys in frontend. WhatsApp support via explicit share/link or approved service; no auto-send without established channel.

### Phase 8C: fulfilment and customer order history

- [ ] Admin controls for paid courier orders: PUDO/PAXI tracking number, update/shipped/delivered states, validated and saved.
- [ ] Admin controls for paid local collection: Ready to collect, Collected; no courier tracking field.
- [ ] Customer notifications for paid, courier tracking/despatch, or collection-ready. Verify one notification per actual transition.
- [ ] Secure customer order history across the two projects; customers must see only their own orders/invoices.

### Phase 9: launch and reports

- [ ] Real sales history and revenue reports based on verified payments (not current stock price guesses), useful filters/date ranges.
- [ ] Website traffic analytics, privacy and retention decisions; no fake traffic stats.
- [ ] Final CSS polish of category icons, headers and responsive UI with agreed sunflower branding. Keep current workflow before cosmetic refresh.
- [ ] Confirm policies/terms/contact/collection info provided by shop, privacy and appropriate handling of customer data.
- [ ] Full live desktop/mobile regression: both auth flows, profiles, all categories, quick-view, bag, one-of-one checkout, payment, invoice, fulfilment, customer history, admin.
- [ ] Verify database and storage backups (separately), restoration plan, secure key handling, RLS, production deployment discipline.

## 3. Current prioritized order of work

- [x] Resume both Supabase projects, recover visible catalogue, verify seller/customer login and existing test order.
- [ ] **NOW: Infrastructure 0B.1** deploy and manually verify main-store health workflow, then check scheduled run and failure notification settings.
- [ ] **NEXT: Infrastructure 0B.2** design and test a safe customer DB health endpoint without exposing profiles, then extend the workflow.
- [ ] Retest password reset; fix account dialog recovery if needed. Verify zero admin stock counters; preserve product descriptions on edit.
- [ ] Review backup and recovery for database plus storage files separately.
- [ ] Small regression fixes one at a time: category account/bag, account/cart safety, checkout detail consistency, stock status handling.
- [ ] Verify backend order integrity and reservation expiry, cancellation, concurrency and retry safety. Existing test order documented; do not repeat proven work unnecessarily.
- [ ] Set up email notification infrastructure (agreed sender and safe server-side email service), test one message; implement approved branded invoice generation and pending-payment process.
- [ ] Admin payment confirmation (manual verification by Rachel) and customer confirmation email.
- [ ] Courier tracking or Ready to Collect, completion notifications, customer order history.
- [ ] Shoes and Kids' Clothing categories in isolated schema/UI task; reorder earlier only by agreement.
- [ ] Admin reports, analytics, final visual polish and launch checklist.

Always document changed files, offline results, live results, blockers and the next single test in this README. Keep proven functionality stable; do not mark an implementation complete simply because it appears in source. User requests are the source of truth for requirements and phase changes.

## 4. Architecture, security and deployment

Main shop/seller project: `ggirkzulerniqvsrtvxe`; tables categories, products, product_images, profiles, orders, order_items, courier_rates, courier_settings; storage bucket product-images; main Edge function create-customer-order. Customer project: `njseqvvpefhhwgjecqed`; customer auth and customer_profiles. Keep projects and sessions distinct.

The current ZIP includes static website files, the design PDF, and proposed GitHub monitoring scripts, not authoritative deployed Edge source, DB schema, storage backups, secrets or existing database schedules. Keep those backend artifacts in a separate controlled repository/backup to permit future audits. Frontend must contain only public/publishable keys. Never disable RLS or grant broad access to fix a connection problem. Do not share passwords, bearer tokens, or secrets in screenshots.

Main files:
- `index.html`: homepage, account, bag and checkout.
- `tops-and-shirts.html`, `dresses.html`, `bottoms.html`, `other-finds.html`: category pages.
- `admin.html`: seller dashboard.
- `app.js`: shared behaviour; `styles.css`: theme.
- `supabase-config.js`: public configuration for both projects, unchanged.
- `Invoice/`: approved visual reference.
- `tests/catalogue-recovery.test.cjs`: offline diagnostic checks, no production calls.
- `.github/workflows/database-health.yml`: proposed scheduled main-store check, manual trigger included.
- `scripts/check_catalogue_health.py`: read-only main-store API check.
- `tests/test_catalogue_health.py`: six offline health-check regression tests.

### Validation recorded on 28 December 2026

- Original and revised app.js and config syntax checked with Node.
- All 8 offline diagnostic regression scenarios pass (missing SDK, config absence, query error, empty results, image selection/order, admin startup failure, auth-startup isolation, log redaction). DOM and Supabase mocked; no private data or live integration involved.
- HTML scripts aligned across all 6 entry points; original CSS/config/invoice bytes preserved.
- Live outage reproduced earlier; user later confirmed public stock/photos, admin login, test order, customer login restored.
- Six offline health-check test cases passed; existing eight diagnostic scenarios also passed again on latest upload.
- Existing frontend, config, stylesheet and PDF bytes preserved in the monitoring update.
- Main-store workflow manual and scheduled live runs not yet verified; customer monitor not implemented.
- No database writes, order creation, secret rotation, production deployment or image deletion performed in this patch.

Before each release: back up files and stock, verify diff, run syntax and relevant regression checks, deploy only intended changes, test one change at a time and update this document with user-confirmed results. Keep an explicit rollback copy.

**Every piece deserves another story. 🌻**
