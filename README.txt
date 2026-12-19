VYRO LIVE 14.0 — Cloudflare Realtime TURN relay
19 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

PHASE 13 COMPLETE: Existing paid Render service and 1 GB /data disk.
Keep the disk attached at /data. Do not change VYRO_DB or delete the disk.
Current database ID was verified across a restart. Retain prior ZIP.
End all test broadcasts before deploying. Never upload keys, passwords,
database files or real customer information to the public GitHub repository.

DEPLOY V14
1. Extract ZIP to a fresh folder, select all 11 files inside the folder.
   GitHub vyrolivemu-cell/vyro-live > Add file > Upload files.
   Commit directly to main: VYRO LIVE Version 14.0 upgrade.
2. Wait for green Live in Render. Existing database and schema are unchanged.
   Refresh VYRO (Ctrl+F5) and verify version 14.0 and existing product.
3. Cloudflare dashboard > Realtime > TURN Server > Create key (VYRO LIVE).
   Save the key ID and secret privately. Never paste them in ChatGPT or GitHub.
4. Render > vyro-live > Environment > Add variables:
   VYRO_CF_TURN_KEY_ID = Cloudflare TURN key ID
   VYRO_CF_TURN_SECRET = Cloudflare TURN key secret (full value)
   Save both together; leave preview and owner passwords, VYRO_DB and disk unchanged.
   The older VYRO_TURN_URLS / VYRO_TURN_SECRET must be absent when using Cloudflare.
   STUN-only configurations may be retained. Do not share screenshots of values.
5. Wait for Live; refresh owner dashboard. Infrastructure indicates Cloudflare
   configured, unverified. This confirms settings only, not connectivity.
6. Laptop: sign in seller, Studio > broadcast title, select product, Go live.
   Phone: Wi-Fi off, 5G on, sign in as buyer, Live > Watch live. Unmute if desired.
   Check real moving video/audio. Stop both sessions when finished.
   If relay settings are incomplete or API request fails a clear error is shown.
   Verify same database ID and product after deploy.

The backend requests expiring credentials from Cloudflare after app sign-in.
Key material remains on Render. Credentials last 2 hours; cached for 1 hour
per signed-in account. The preview allows at most 200 cached users and four
viewers per broadcast. Not a production-scale media architecture or billing cap.
Standard WebRTC ICE selects a direct path when possible, relay when necessary.
Cloudflare includes 1,000 GB/month across Realtime services, then usage charges.
Monitor provider analytics and stop test broadcasts after use.
Docs: https://developers.cloudflare.com/realtime/turn/generate-credentials/
Pricing: https://developers.cloudflare.com/realtime/sfu/platform/pricing/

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
Paid hosting and the disk are managed in Render, not by this package.
No separate database backup/restore or real payment provider is provided.
Do not invite real customers until production security, privacy, data retention,
backups, payment approval/integration, tax, refunds, deliveries and support have
been evaluated. Preview uses 5% commission, free registration, no subscriptions.
Live video remains limited to four viewers in the single-instance WebRTC test.
Cross-network TURN support requires a valid provisioned key and real browser verification.

VALIDATION
The existing marketplace, checkout and owner tests are run against this
release. Mocked Cloudflare API tests check secure credential retrieval, caching,
invalid settings, provider failure and auth. Only a real laptop/phone test
can verify Cloudflare network connectivity. No live Cloudflare API or actual
media connection was tested locally; no real payment integration.
