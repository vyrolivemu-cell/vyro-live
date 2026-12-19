VYRO LIVE 12.0 — product categories, shopping cart & demo checkout
19 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

BEFORE UPGRADING
Free Render hosting can discard demo data after deployments and restarts.
If you want to keep a transaction report, export the Version 11 Owner Dashboard
CSV before upgrading. It is not a complete database backup. Keep your prior ZIP.
Do not upload databases, passwords, real credentials or customer data to GitHub.

DEPLOY V12 (no Python installation on laptop)
1. End any live test broadcasts. Extract this ZIP to a new folder.
2. Existing vyro-live GitHub repository > Add file > Upload files.
   Select all 11 extracted files (not ZIP and not enclosing folder).
   Upload them directly into the existing main branch root, one commit.
   Commit message: VYRO LIVE Version 12.0 upgrade
3. Wait for Render green Live deployment. Keep environment variables unchanged,
   including VYRO_TEST_PASSWORD, VYRO_OWNER_PASSWORD, VYRO_DB and relay settings.
4. Open https://vyro-live-2lvj.onrender.com/ and press Ctrl+F5. Check version 12.0.
   If previous demo data disappeared, register test seller/buyer accounts again.
5. Owner dashboard remains at https://vyro-live-2lvj.onrender.com/owner.

FEATURES
- Seller Studio product categories: Electronics, Fashion, Beauty, Home & Living,
  Sports & Outdoors, Food & Grocery, Kids & Baby, Other. Existing products are
  assigned Other until edited. Description up to 1000 characters.
- Edit listing supports category, description, price, stock, keep/remove/replace
  one product photo. Uploaded images are compressed into JPEG by the browser.
  A paused product's current image may not preview until its listing is resumed.
- Explore filters by category, search, liked/following, and View details opens
  the product photo, description, price and stock. Product photos remain optional.
- Add to cart works both on product cards and for a featured live product.
  A signed-in buyer adds products, then increases/decreases quantity in Cart.
  Limits: 25 different products, 99 units per line, and available stock.
  Cart is stored for that signed-in browser tab; logout clears it. The cart does
  not reserve stock. The preview fetches up to 100 latest visible listings.
- Checkout validates every line atomically, prevents purchases of hidden/paused
  or own products, verifies expected prices and stock. If a line fails, no
  purchase or inventory change is committed. Refresh cart and review changes.
  If connection fails during checkout, use Retry same demo checkout. The server
  records request keys in the database to prevent duplicate orders on retries.
- Each purchased product creates its own demo order line, even if multiple
  products share the same checkout. This allows each seller to manage its own
  order tracking. Commission is 5% rounded to the nearest cent per order line.
  The owner dashboard counts these lines as orders and reports totals.
- Checkout uses a fictional recipient, fictional address, and fictional town.
  The form is prefilled with example details; only use fake test information.
  Buyer and corresponding seller can see fictional delivery details in Orders;
  other ordinary users cannot. The owner ledger/CSV does not include addresses.
  No card numbers, real addresses, phone numbers, or payment credentials.
  Checkout is simulated, shipping fees not calculated, no money collected.
- Existing order tracking remains: placed, confirmed, packed, dispatched,
  delivered. Seller updates are demonstrations, not courier confirmation.
  Buyer refreshes Orders to see the status/history. Historic demo orders migrate
  as quantity 1 using their original total as unit price.
- Owner dashboard retains independent password and moderation. Ledger shows
  quantity, and transaction CSV includes quantity, unit price, checkout reference,
  delivery status. Existing database ID tracker remains.

SUGGESTED FIRST TEST
A) Register seller@example.test using a private test password. Studio > shop
   profile, list Wireless Headphones Rs 2,500, stock 20, Electronics, description,
   optional product image.
B) Phone register buyer@example.test with a separate test password. Explore >
   Electronics > View details > Add to cart. Change quantity to 2.
C) Cart should show Rs 5,000. Confirm the fictional details, tick the checkbox,
   click Place demo order. Orders should show quantity 2 and Rs 250 commission.
D) Seller refresh Studio: stock 18. Seller Orders should show Rs 4,750 share,
   status placed. Mark confirmed and check phone. Owner dashboard refresh:
   one line, gross Rs 5,000, commission Rs 250, seller share Rs 4,750.
   If old test orders survived deployment, totals include those purchases too.

STORAGE / REAL LAUNCH
SQLite default /data/vyro.db, with schema migration when the same file is reused.
Durable storage on Render requires a paid instance and writable persistent disk
mounted at /data or migration to a suitable external durable database.
https://render.com/docs/disks
No paid plan, disk, backups or payment provider configured by this package.
Do not invite real customers until production security, privacy, data retention,
backups, payment approval/integration, tax, refunds, deliveries and support have
been evaluated. Preview uses 5% commission, free registration, no subscriptions.
Live video remains limited to four viewers in the single-instance WebRTC test.
Cross-network TURN relay requires provision and browser verification.

VALIDATION
Local automated HTTP/API tests passed for Version 8/9 schema migration, seller,
buyer, photos, product edit, owner authentication/moderation, test broadcasting
signaling, inventory, order tracking and CSV. New tests passed for categories,
photo replacement/removal, checkout atomicity, stale prices, insufficient stock,
multi-seller purchases, repeat/concurrent idempotent checkout, delivery details
visibility, and repeat checkout after restart with the same database. JavaScript
syntax and HTML element references checked. The local browser executable was
unavailable, so actual Version 12 UI must be verified on the laptop and phone.
This is a private preview only; not a commercial security audit.
