VYRO LIVE 15.0 — Live commerce controls
20 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V15
1. End your test broadcast on the laptop and leave it on the phone.
2. Extract the ZIP to a fresh folder. Upload all 11 files inside it to
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit directly to main: VYRO LIVE Version 15.0 upgrade.
3. Wait for green Live in Render, then refresh the site (Ctrl+F5 on laptop):
   https://vyro-live-2lvj.onrender.com/
   Check that version 15.0 appears and existing products/accounts remain.
4. Keep all four configured environment variables, preview and owner passwords,
   Cloudflare TURN key ID and secret, and the 1 GB /data disk unchanged.
   Do not delete the disk, change VYRO_DB or upload any secrets or database files.
5. Verify the owner dashboard database ID still matches the existing installation.
   Retain the previous working ZIP in case the upgrade needs to be rolled back.

PHASE 15 — TEST ON LAPTOP AND PHONE
- Seller Studio: publish a second demo product, then start one live broadcast.
- On the phone, join using the separate buyer account. Tap Unmute sound.
- On the laptop, select a different available listing in Switch featured product
  and click Feature selected product. The phone should show the new item,
  price, photo and stock without restarting video.
- The buyer can add the currently displayed item to the cart without leaving
  the broadcast. Switch to another product and add it as well. View cart
  and complete a simulated checkout with fictional details if desired.
- Seller controls: Mute microphone / Unmute microphone and Turn camera off /
  Turn camera on. The seller's local preview stays muted to avoid feedback.
  Camera mute disables the outgoing video track while maintaining the connection;
  End live releases the camera and microphone. On the phone, use Mute sound.
- Live chat: seller can remove individual messages, pause all viewer comments
  and resume comments. Seller announcements are still allowed during a pause.
  Removed messages disappear from connected clients on the next poll.
- Product selection is limited to the latest 100 available seller listings.
  Hidden, paused, out-of-stock or another seller's listings cannot be featured.
  A sold-out featured product is shown as sold out and cannot be added to cart.
- Continue using a maximum of four viewers per broadcast. These are test rooms;
  chat and broadcast state are temporary and lost on a restart or deploy.
- Keep payments simulated. 5% commission, no seller subscription fee.

CLOUDFLARE
The successful Phase 14 Cloudflare TURN request and credential caching are
intentionally unchanged. Long-lived secrets remain on Render. The startup
version is 15.0; the relay request retains the verified 14.0 User-Agent.
Cross-network video and sound worked in the prior release. Repeat that test
after deployment. Only allow trusted test accounts, monitor relay usage and
stop test broadcasts after use. Relay is not the same as a scalable SFU.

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
All seven local Python suites passed, including previous migration, persistent
database, checkout, owner permissions, mocked Cloudflare credentials, signaling,
new product switching and chat moderation, inventory and viewer limit tests.
JavaScript syntax and static DOM IDs checked. Local browser media verification
could not run because the Chromium executable is missing. Test on your actual
laptop and phone after deploying. Real payments remain unimplemented.
