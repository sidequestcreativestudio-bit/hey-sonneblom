# Hey Sonneblom 🌻 Thrifting Clothes

**Build audit and recovery checkpoint: 28 December 2026**

- Live shop: https://sidequestcreativestudio-bit.github.io/hey-sonneblom/
- Seller dashboard: https://sidequestcreativestudio-bit.github.io/hey-sonneblom/admin.html
- Repository: https://github.com/sidequestcreativestudio-bit/hey-sonneblom
- Baseline audited: `Website (2).zip` (source file timestamps 22 November 2026).
- Stack: HTML, CSS, JavaScript, GitHub Pages, two Supabase projects.
- Preserve the agreed sunflower boutique theme and approved invoice design.

## 0. Current incident and release gate

**STOP: catalogue recovery is the active task.** Do not add features or change database policies until Rachel's stock is visible again.

Evidence:
- The supplied homepage is stuck on “Loading catalogue…”. The supplied category screenshot displays “Supabase client configuration is missing. Check supabase-config.js and the Supabase library.”
- That exact error is thrown before fetching catalogue rows if the SDK or required shop config globals are missing.
- Both expected project URLs and publishable-key-shaped values are present in the supplied config file. Their validity in production is not verified. No secret/service role keys were found in that file.
- All six pages previously used inconsistent cache versions for the same app script; config was unversioned. All referenced the external Supabase v2 SDK.
- Independent read-only live check: the homepage and Tops & Shirts loaded their layout on 28 December, but both ultimately displayed “We could not load the shop catalogue. Please try again shortly.” That indicates the catalogue query path was reached and caught an error in that browser. The original console error was rendered as an object, so its exact message was not available.
- The source still queries products and nested `product_images` and renders `image_url`. The symptom is missing catalogue rows, not simply missing image thumbnails. There is no evidence in this ZIP that uploaded images were deleted.
- Uploaded product images live in Supabase Storage, not the GitHub Pages source ZIP. Neither their current existence nor the live database row counts can be verified from the ZIP.

### Step 0A: one read-only check, before any deployment

Open the **main shop** project (`ggirkzulerniqvsrtvxe`), not the customer project. If the dashboard says the project is paused, report that status before doing anything else. Otherwise use SQL Editor to run:

```sql
select
  (select count(*) from public.products) as products,
  (select count(*) from public.products
    where status = 'available') as available_products,
  (select count(*) from public.product_images) as image_links,
  (select count(*) from public.products p
    where p.status = 'available'
      and exists (select 1 from public.product_images pi
                  where pi.product_id = p.id)) as available_with_image_links,
  (select count(*) from storage.objects
    where bucket_id = 'product-images') as stored_objects;
```

Send the counts or any SQL error. Do not modify, delete, re-upload, restore, change RLS, or rotate keys while diagnosing. A positive storage metadata count suggests files are recorded; it does not prove each image file can be opened or each link matches a file. If all counts look healthy, the next test is the anonymous catalogue request / access to a representative image, then investigate the precise failure. If counts are missing, examine provenance and backups before deciding on recovery. No production data access or mutation was performed during this audit.

### Prepared frontend diagnostic update (not yet deployed)

The accompanying archive is a candidate diagnostic patch, not a confirmed restoration:
- All six HTML entry points now reference the same versioned app and config scripts (`20261228-1`).
- The grid and badge show an explicit unavailable state instead of remaining indefinitely on a false loading state when initialization/query fails.
- HS-SDK: Supabase browser library missing.
- HS-CONFIG: required shop config values absent.
- HS-CLIENT: other page initialization failure.
- HS-CATALOGUE: catalogue query or rendering failed. Developer Console logs a structured stage/code/message for investigation.
- Empty successful results explicitly show 0 available items.
- A synchronous customer-auth startup failure no longer blocks public product loading.
- Admin startup connection failure shows the login panel and error instead of hiding both panels. This does not bypass admin authorization.

The two project configurations, SDK source URL, product query, cart and checkout rules, admin order/query/write logic, CSS, original PDF, and database are untouched. No SQL migrations, permission changes, secret changes, email sends or test orders have been performed.

Only deploy after reviewing the Step 0A result and deciding this diagnostic patch is the appropriate one next. Preserve the current live source backup. If deploying, replace the seven changed website runtime files (`app.js` plus six HTML files) and this README; do not overwrite production configuration if it differs from the ZIP. Keep the existing stylesheet and invoice PDF. The package includes the unchanged source files for a complete backup copy. Commit to the configured publishing branch, wait for GitHub Pages deployment, then hard refresh the homepage once. If it still fails, report the badge and the Developer Console line beginning `[Hey Sonneblom]` (do not share tokens or keys). No additional changes until this test is reviewed.

## 1. Build status and evidence

Status terms:
- **Previously confirmed**: working in earlier recorded project tests, not a claim that it still works live today.
- **Implemented, retest**: source present, but complete current integration test not established.
- **Backend reported**: user previously supplied SQL output or deployment evidence; backend code/data is not included in this ZIP and needs verification.
- **Design approved**: visual/behaviour decision made, not implemented functionality.
- **Planned**: no implementation in this source.

| Phase | Status | Evidence / gate |
|---|---|---|
| 1. Foundation | Previously confirmed; current catalogue blocked | Live layout and static GitHub Pages load, four collection links. |
| 2. Database, stock and seller login | Previously confirmed; retest | Product CRUD, image upload, category/status/featured controls, role check. Storage/data recovery first. |
| 3. Collections | Previously confirmed; current catalogue blocked | Four collection pages, available-status filtering, category slugs, product-image joins. |
| 4. Product Quick-View | Previously confirmed; retest | Modal with first image, price, size, brand, reference, description, bag action and close controls. |
| 5. Customer accounts | Core previously confirmed; unfinished security/tests | Separate customer authentication, profile save/reload, registration, login/logout, password reset code. |
| 6. Bag | Implemented, partially tested | Homepage overlay, count, add/remove, local storage, one item per product ID. Category flow incomplete. |
| 7A. Courier checkout | Previously confirmed screens; retest and gaps | Collection/PUDO/PAXI, parcel guidance, active tariffs and buffer, review page. Express absent. |
| 7B. Order submission and reservation | Frontend implemented; backend reported; end-to-end revalidation | Edge function call, customer JWT, order item IDs, 48-hour message, success/error states. No backend source in archive. |
| 8A. Admin dashboard | Implemented, previously reviewed visually | Tabs, counts, stock and order overview; reports placeholder. |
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
- [ ] Recover catalogue and verify that previously uploaded images display, including in admin. Restore only if necessary and from verified sources.
- [ ] Test all four collections and Quick-View after recovery. Check an item with and without a photo.
- [ ] Fix stock edit data-loss risk: admin product query omits `description`, but edit form writes description. Saving an existing description could overwrite it with null.
- [ ] Improve product edit/photo controls (show existing photos, choose primary photo, preserve links, handle partial upload failure and duplicates). Current upload is not atomic with product save; adding photos restarts display_order at zero; a failed insert can leave orphaned storage files. No cleanup until backed up.
- [ ] Verify category required where appropriate; add Shoes and Kids' Clothing as requested by Rachel in a later isolated phase. Database category entries/slugs and frontend links/pages must agree.
- [ ] Resolve stock visibility requirement: current code filters only `available`; agree and test reserved items remaining visible with a SOLD/reserved non-purchasable label until payment, then hiding sold items. Do not make reserved items purchasable.
- [ ] Stock filters/search, safer deletion/archiving and image backups. Product deletion can cascade to image links; storage cleanup needs a separate verified design.
- [ ] Search UX and accessibility improvements; current search only filters loaded cards. Wishlist is a future idea, not implemented.

### Phase 5: accounts and profiles

Previously confirmed: customer registration and email confirmation, sign-in/out, account icon and approved welcome, profile fields load/save/reload. Password recovery UI, reset-email request and update-password handlers exist.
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
- [ ] Verify one real controlled test order (after approval), inspect orders + order_items, exact products/totals/status/reservation expiry. Record successful reference and result, not simply a button or success toast.
- [ ] Verify RPC is atomic, locks/checks stock, recalculates prices and valid rates, rejects duplicate/unavailable products, prevents over-reservation, and supports safe idempotent retries.
- [ ] Verify expiry release job actually runs; 48-hour message/database expiry alone does not release stock. Confirm one expiry test, cancellation and failure rollback.
- [ ] Reset order-success summary state for subsequent checkout. Current success handler hides Place order and back actions; reopening checkout does not reset them. Refresh catalogue after accepted order and use authoritative order response.
- [ ] Verify direct browser insert privileges/policies do not allow bypassing Edge validation. Keep RLS enabled; do not loosen to make a test pass.

### Phase 8A: seller workspace

Source contains Dashboard, Orders, Stock management and Reports tabs. Dashboard shows available/reserved/sold and pending order counts. Quick actions and tab switches exist. Orders are **read-only** and display details, totals, notes, optional tracking.
- [ ] Verify login, sign-out, tab buttons, current counts and order list with actual order. Confirm admin role/RLS enforced server-side on both orders and stock, not just UI.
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

## 3. Order of work (locked until recovery)

1. Recovery: read-only inventory check, then one targeted repair and one live test.
2. Small regression fixes, one at a time: product edit preservation; category auth/bag; account and cart safety; checkout consistency.
3. Verify existing backend before one controlled real order test and reservation lifecycle tests.
4. Admin order workflow: invoice/Pending, Paid, email confirmation, courier or collection fulfilment, tracking and customer history. Complete each stage and test before starting the next.
5. Add Shoes and Kids' Clothing categories in an isolated schema/UI task; can move earlier with agreement once recovery is confirmed.
6. Admin reporting, analytics, final visual polish and launch checklist.

## 4. Architecture, security and deployment

Main shop/seller project: `ggirkzulerniqvsrtvxe`; tables categories, products, product_images, profiles, orders, order_items, courier_rates, courier_settings; storage bucket product-images; main Edge function create-customer-order. Customer project: `njseqvvpefhhwgjecqed`; customer auth and customer_profiles. Keep projects and sessions distinct.

The current ZIP includes only static website files and the design PDF, not authoritative deployed Edge source, DB schema, storage backups, secrets or scheduled jobs. Keep those backend artifacts in a separate controlled repository/backup to permit future audits. Frontend must contain only public/publishable keys. Never disable RLS or grant broad access to fix a connection problem. Do not share passwords, bearer tokens, or secrets in screenshots.

Main files:
- `index.html`: homepage, account, bag and checkout.
- `tops-and-shirts.html`, `dresses.html`, `bottoms.html`, `other-finds.html`: category pages.
- `admin.html`: seller dashboard.
- `app.js`: shared behaviour; `styles.css`: theme.
- `supabase-config.js`: public configuration for both projects, unchanged.
- `Invoice/`: approved visual reference.
- `tests/catalogue-recovery.test.cjs`: offline diagnostic checks, no production calls.

### Validation recorded on 28 December 2026

- Original and revised app.js and config syntax checked with Node.
- All 8 offline diagnostic regression scenarios pass (missing SDK, config absence, query error, empty results, image selection/order, admin startup failure, auth-startup isolation, log redaction). DOM and Supabase mocked; no private data or live integration involved.
- HTML scripts aligned across all 6 entry points; original CSS/config/invoice bytes preserved.
- Live failure reproduced; live recovery not verified.
- No database writes, order creation, secret rotation, production deployment or image deletion.

Before each release: back up files and stock, verify diff, run syntax and relevant regression checks, deploy only intended changes, test one change at a time and update this document with user-confirmed results. Keep an explicit rollback copy.

**Every piece deserves another story. 🌻**
